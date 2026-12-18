# Backend feasibility fixture

This fixture is for #34. It is not part of the driver. Build the public
source on an ARM64 Mac with Xcode's iOS Simulator SDK using the commands in
`.github/workflows/backend-probe.yml`. The build verifies `arm64` and
`IOSSIMULATOR`; do not use a device build or commit the resulting bundle.

On Linux/WSL, download the build artifact for the intended commit and verify
its checksum. Use the pinned test runtime and a newly provisioned, booted
`apm2xsm-probe-*` device. The device must be reserved for this probe; do not
run against an existing personal or test device. Run from this directory
with Node 22+, Python 3, `unzip`, `curl`, `ss`, and x86sim on `PATH`:

```sh
bash run-probe.sh apm2xsm-probe-NEW /path/to/BackendProbe.zip /path/to/new-evidence 17491
node check-native-trace.mjs /path/to/new-evidence
```

Use an unused port. Stop only the disposable device you booted after the
probe. Keep logs local and review them before sharing.

The web probe requires two distinct PID/page identities with the same
bundled HTML URL. It uses exact loopback attachments and distinct markers.
Reloading one view must invalidate its old DOM node without invalidating the
sibling's node. There is no reconnect or URL fallback.

On x86sim 0.12.8 the fixture's Inspector reported `process-BackendProbe`
instead of the installed bundle ID. To reproduce that case, set
`PROBE_INSPECTOR_BUNDLE=process-BackendProbe` for the runner. The probe still
requires the independently verified foreground PID and both pages' exact
installed fixture path. This is a fixture-specific observation, not an
automatic alias rule for the driver. To repeat only the web probe on the same
owned device after the app was installed, add `--web-only` after the port and
provide a new evidence directory.

The native probe logs UIKit touch callbacks, touch IDs, timestamps, and
coordinates in the app's data container. Sequential swipes are the
non-overlapping control. The pinch must move with two active touches. The
checker requires complete lifecycles and start-to-end durations of
800-1,200 ms for each requested 1,000 ms primitive. It does not test
arbitrary W3C ticks, cancellations, Inspector navigation races, or stock
XCUITest parity.

The hosted stock-reference workflow also selects the fixture's Native Touch
surface at launch, exposes its UIKit callback trace through the accessibility
value, and sends W3C Actions through pinned Appium/XCUITest. It records
single-pointer movement and symmetric two-pointer tap controls, followed by
staggered-onset and simultaneous-onset/moving-contact controls, overlapping
pointers with unequal lifetimes and a survivor move, then a separate
`pointerCancel` sequence. The report preserves the exact actions,
accepted/error responses, UIKit phases, contact identities, timestamps and
active-contact sets. A completed command is not assumed to produce the
requested UIKit lifecycle; interpret the trace as the result. The hosted
workflow uses iOS 26.5/Xcode 26.6, not the x86sim iOS 27.2 runtime, and this
reference evidence does not establish parity by itself.

## Mixed contact lifetimes (experimental engine)

`mixed-contacts.patch` targets x86sim 0.12.8 at commit
`2ad007a4725d0546967d1ac12408da8d345d6d0f`. It is not a product protocol.
Apply it to a disposable engine checkout and build only the iOS simulator
helper with `X86SIM_MIXED_TOUCH_PROBE` defined. For the upstream Linux
cross-build, prepare the local SDKs as described in x86sim's
`docs/DEVELOPMENT.md`, then from the engine checkout:

```bash
sed 's/\r$//' /path/to/mixed-contacts.patch | git apply -
X=$PWD
X86SIM_ROOT=$PWD
source build/linux-env.sh
h=host/indigohid
xcrun -sdk iphonesimulator clang -target arm64-apple-ios17.0-simulator \
  -O1 -Wall -DX86SIM_MIXED_TOUCH_PROBE -framework CoreFoundation \
  -Wl,-sectcreate,__TEXT,__entitlements,"$h/indigohid.entitlements" \
  -o indigohid-probe "$h/indigohid.c"
```

Stage that helper at `app/0.12.8/host/indigohid/arm64/indigohid` in a
**separate** `X86SIM_DATA` tree with its own `X86SIM_CACHE`. Copy the
installed `app/0.12.8` and `devicemodels` into that tree before staging the
helper. Use the existing authorized Apple components via `X86SIM_APPLESIM`
and link the existing iOS 27.2 runtime under the isolated `runtimes`
directory. Do not replace the installed helper or reuse an existing device.
Boot a disposable iPhone 18 Pro on build `24B8117` using only the isolated
tree. Verify the device's `LaunchDaemons/com.x86sim.indigohid.plist` points
to the patched binary, then install the verified fixture. The observed run
used `BackendProbe.zip` from [run 49528690281](https://github.com/sagdelen/apm2xsm/actions/runs/49528690281)
with SHA-256 `04858647b7b1b0d95f33e0854c2c3e32ebcd10acfc6c2e70c9bfb39154fcdffa`.
Launch `org.apm2xsm.backend-probe` and wait for `app-state` to report it in the
foreground before selecting Native Touch. Confirm the empty trace and
portrait surface `[12,117,378,711]` on a 402-by-874-point screen. Pass only
that device's socket and the fixture's trace file:

```bash
python3 check-mixed-contacts.py /path/to/data/simhid.sock \
  /path/to/fixture/Documents/touch-events.jsonl /path/to/new-evidence
```

The checker first exercises the legacy paired-contact control, then tests
both orders: A-down, B-down, B-up while A stays active, A-move with the same
UIKit identity, A-up; and a fresh A-down/B-down, A-up while B stays active,
B-move with the same UIKit identity, B-up. In each sequence it requires one
begin and end per identity, no duplicate ends or cancellations, contiguous
callbacks, and no contacts left active. An `ok queued` socket reply does not
count as a UIKit callback. Stop the disposable device even if the check
fails. This probe does not test cancellation, more than two touches, or W3C
tick timing.

The live run on WSL2 produced 16 consecutive UIKit callbacks, including the
legacy control. The legacy single-up left both control contacts active;
paired-up ended both. In the B-first sequence, B (ID 3) ended with only A
(ID 2) active; A then moved to `(205, 355)` in view coordinates under the
same ID and ended. In the mirrored sequence, A (ID 4) ended with only B
(ID 5) active; B moved to `(205, 355)` under the same ID and ended. Neither
sequence produced cancellations or left contacts active. The opt-in
experimental encoder change preserves the legacy control; this demonstrates
both independent-lift orders with the patched helper, not stock x86sim or
general W3C/Appium/XCUITest compatibility.
