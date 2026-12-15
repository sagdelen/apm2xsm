#!/usr/bin/env bash
set -euo pipefail

phone=${1:?Pass the name of a disposable simulator booted for this probe}
archive=${2:?Pass the verified BackendProbe.zip}
evidence=${3:?Pass a new evidence directory}
port=${4:?Pass an unused loopback Inspector port}
mode=${5:-}
[[ $phone =~ ^apm2xsm-probe-[a-zA-Z0-9-]+$ && $port =~ ^[0-9]+$ ]]
[[ -z $mode || $mode == --web-only ]]
mkdir -- "$evidence"

bundle=org.apm2xsm.backend-probe
scratch=$(mktemp -d)
share_pid=
cleanup() {
  if [[ -n $share_pid ]]; then
    kill "$share_pid" 2>/dev/null || true
    wait "$share_pid" 2>/dev/null || true
  fi
}
trap cleanup EXIT

device() { x86sim --phone "$phone" "$@"; }
if [[ $mode == --web-only ]]; then
  device tap "Web Views"
else
  unzip -q "$archive" -d "$scratch"
  install_status=0
  timeout 150 x86sim --phone "$phone" install "$scratch/BackendProbe.app" || install_status=$?
  if ((install_status != 0)); then
    printf 'Install returned %s; launch must independently establish fixture availability\n' "$install_status" >&2
  fi
  device launch --terminate-running-process "$bundle"
fi
fixture_pid=
for _ in {1..15}; do
  device app-state "$bundle" >"$evidence/app-state.txt"
  fixture_pid=$(sed -nE 's/.*pid ([0-9]+) foreground.*/\1/p' "$evidence/app-state.txt")
  [[ -n $fixture_pid ]] && break
  sleep 1
done
cat "$evidence/app-state.txt"
[[ -n $fixture_pid ]]
app_path=$(device get_app_container "$bundle" app)

[[ -z $(ss -Hltn "sport = :$port") ]]
(
  export XDG_RUNTIME_DIR="$scratch/runtime"
  export XDG_CONFIG_HOME="$scratch/config"
  export XDG_STATE_HOME="$scratch/state"
  mkdir -m 700 "$XDG_RUNTIME_DIR" "$XDG_CONFIG_HOME" "$XDG_STATE_HOME"
  exec x86sim serve run --listen "127.0.0.1:$port" --ttl 5m
) >"$evidence/share.log" 2>&1 &
share_pid=$!
for _ in {1..80}; do
  kill -0 "$share_pid"
  if curl --silent --fail --max-time 1 "http://127.0.0.1:$port/api/me" >/dev/null; then
    break
  fi
  sleep .25
done
python3 - "$scratch/runtime/x86sim-serve.json" "$port" <<'PY'
import json
import sys

with open(sys.argv[1]) as f:
    service = json.load(f)
assert service["listen"] == "127.0.0.1:" + sys.argv[2] and not service["tunnels"]
PY
web_status=0
timeout 115 node "$(dirname "$0")/two-view-probe.mjs" "$phone" "$port" "$fixture_pid" "$app_path" \
  ${PROBE_INSPECTOR_BUNDLE:+"$PROBE_INSPECTOR_BUNDLE"} \
  2>&1 | tee "$evidence/two-view.txt" || web_status=$?
printf 'Two-view probe exit status: %s\n' "$web_status" | tee -a "$evidence/two-view.txt"
cleanup
share_pid=
if [[ $mode == --web-only ]]; then
  exit "$web_status"
fi

device tap "Native Touch"
device snapshot --compact >"$evidence/native-snapshot.txt"
grep -Fq 'Native touch surface' "$evidence/native-snapshot.txt"
container=$(device get_app_container "$bundle" data)
trace="$container/Documents/touch-events.jsonl"
[[ -f $trace ]]
cp "$trace" "$evidence/native-before.jsonl"
device swipe 400 1100 700 1100 1000
device swipe 450 1400 750 1400 1000
sleep 1
cp "$trace" "$evidence/native-swipes.jsonl"
device pinch 600 1200 100 280 1000
sleep 1
cp "$trace" "$evidence/native-swipes-and-pinch.jsonl"

exit "$web_status"
