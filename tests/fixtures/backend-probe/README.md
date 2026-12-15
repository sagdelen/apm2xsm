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
