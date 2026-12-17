import argparse
import json
import pathlib
import socket
import time


def require(condition, message):
    if not condition:
        raise RuntimeError(message)


def run(connection, trace, commands):
    def send(command, expected=None):
        connection.sendall(f"{command}\n".encode("ascii"))
        actual = None
        if expected is not None:
            actual = bytearray()
            while not actual.endswith(b"\n") and len(actual) < 128:
                byte = connection.recv(1)
                require(byte, "SIMHID closed the connection before replying")
                actual.extend(byte)
            actual = actual.decode("ascii").strip()
        commands.write(json.dumps({"command": command, "reply": actual}) + "\n")
        commands.flush()
        require(actual == expected, f"{command}: expected {expected!r}, got {actual!r}")

    def events():
        return [json.loads(line) for line in trace.read_bytes().split(b"\n")[:-1]]

    def wait_for(phase, start, matches=lambda _record: True):
        until = time.monotonic() + 8
        while time.monotonic() < until:
            records = events()
            for index in range(start, len(records)):
                if records[index]["phase"] == phase and matches(records[index]):
                    return index + 1, records[index]
            time.sleep(0.05)
        raise RuntimeError(f"No {phase} callback after record {start}: {events()[start:]}")

    def changed(record):
        return {sample["id"] for sample in record["changed"]}

    require(not events(), "Fixture trace must start empty")
    send("ping", "pong hid=1")
    send("probe-touch2 lift 0.30 0.43", "error contact-state")
    send("probe-touch2 up-primary 0.30 0.43 0.68 0.57", "error contact-state")
    send("touch2 down 0.30 0.43 0.68 0.57")
    before, initial = wait_for("begin", 0)
    control_ids = set(initial["active"])
    require(len(control_ids) == 2 and changed(initial) == control_ids,
            "Control must begin both contacts together")
    send("touch up 0.30 0.43")
    send("touch2 move 0.36 0.45 0.64 0.60")
    before, moved = wait_for("move", before)
    require(set(moved["active"]) == control_ids and not any(
        event["phase"] in ("end", "cancel") for event in events()[:before]
    ), "Legacy single-up unexpectedly lifted a control contact")
    send("touch2 up 0.36 0.45 0.64 0.60")
    before, ended = wait_for("end", before)
    require(changed(ended) == control_ids and not ended["active"],
            "Control must end both contacts together")

    start = before
    send("touch down 0.30 0.43")
    before, initial = wait_for("begin", before)
    require(len(initial["active"]) == 1 and changed(initial) == set(initial["active"]),
            "A must begin independently")
    a = initial["active"][0]

    def requested_move(record):
        return any(abs(sample["x"] - (0.54 * 402 - 12)) <= 20 and
                   abs(sample["y"] - (0.54 * 874 - 117)) <= 20
                   for sample in record["changed"])

    send("probe-touch2 add 0.36 0.45 0.68 0.57", "ok queued")
    before, added = wait_for("begin", before)
    require(len(added["active"]) == 2 and a in added["active"] and len(changed(added)) == 1,
            "B must begin while A retains its identity")
    b = next(iter(changed(added)))
    require(b != a and b in added["active"], "B must have its own active identity")
    send("probe-touch2 lift 0.42 0.48", "ok queued")
    before, lifted = wait_for("end", before)
    require(changed(lifted) == {b} and lifted["active"] == [a],
            "Only B may end when the second contact lifts")
    send("touch move 0.54 0.54")

    before, survivor = wait_for("move", before, requested_move)
    require(changed(survivor) == {a} and survivor["active"] == [a],
            "A must retain its identity after B ends")
    sample = survivor["changed"][0]
    send("touch up 0.54 0.54")
    before, ended = wait_for("end", before)
    require(changed(ended) == {a} and not ended["active"], "A must end with no contacts left")

    mirror_start = before
    send("touch down 0.30 0.43")
    before, initial = wait_for("begin", before)
    require(len(initial["active"]) == 1 and changed(initial) == set(initial["active"]),
            "Mirrored A must begin independently")
    mirrored_a = initial["active"][0]
    send("probe-touch2 add 0.36 0.45 0.68 0.57", "ok queued")
    before, added = wait_for("begin", before)
    require(len(added["active"]) == 2 and mirrored_a in added["active"] and len(changed(added)) == 1,
            "Mirrored B must begin while A retains its identity")
    mirrored_b = next(iter(changed(added)))
    require(mirrored_b != mirrored_a and mirrored_b in added["active"],
            "Mirrored B must have its own active identity")
    send("probe-touch2 up-primary 0.42 0.48 0.68 0.57", "ok queued")
    before, primary_ended = wait_for("end", before)
    require(changed(primary_ended) == {mirrored_a} and primary_ended["active"] == [mirrored_b],
            "Only A may end while B remains active")
    send("probe-touch2 move-secondary 0.42 0.48 0.54 0.54", "ok queued")
    before, secondary_move = wait_for("move", before, requested_move)
    require(changed(secondary_move) == {mirrored_b} and secondary_move["active"] == [mirrored_b],
            "B must retain its identity and move after A ends")
    send("probe-touch2 up-secondary 0.42 0.48", "ok queued")
    before, secondary_ended = wait_for("end", before)
    require(changed(secondary_ended) == {mirrored_b} and not secondary_ended["active"],
            "B must end with no contacts left")

    time.sleep(0.3)
    records = events()
    require(len(records) == before and [record["sequence"] for record in records] == list(range(before)),
            "Expected a contiguous trace ending at the final contact-up")
    for identity in (a, b):
        phases = [record["phase"] for record in records[start:] if identity in changed(record)]
        require(phases[0] == "begin" and phases[-1] == "end" and
                all(phase == "move" for phase in phases[1:-1]),
                f"Contact {identity} did not have one clean lifetime: {phases}")
    for identity in (mirrored_a, mirrored_b):
        phases = [record["phase"] for record in records[mirror_start:] if identity in changed(record)]
        require(phases[0] == "begin" and phases[-1] == "end" and
                all(phase == "move" for phase in phases[1:-1]),
                f"Mirrored contact {identity} did not have one clean lifetime: {phases}")
    print(json.dumps({
        "callbacks": before,
        "secondLiftsFirst": {"A": a, "B": b, "survivorMove": sample},
        "firstLiftsFirst": {"A": mirrored_a, "B": mirrored_b, "survivorMove": secondary_move["changed"][0]},
    }))


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("socket", type=pathlib.Path)
    parser.add_argument("trace", type=pathlib.Path)
    parser.add_argument("evidence", type=pathlib.Path)
    args = parser.parse_args()
    args.evidence.mkdir(exist_ok=False)
    try:
        with (args.evidence / "commands.jsonl").open("x", encoding="utf-8") as commands, \
                socket.socket(socket.AF_UNIX, socket.SOCK_STREAM) as connection:
            connection.settimeout(4)
            connection.connect(str(args.socket.resolve()))
            run(connection, args.trace, commands)
    finally:
        (args.evidence / "touch-events.jsonl").write_bytes(args.trace.read_bytes())
