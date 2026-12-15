# apm2xsm

An experimental Appium driver project intended to run WebdriverIO and other
Appium tests against [x86sim](https://github.com/x86sim/x86sim) iOS simulators
on Linux.

> **Status: experimental proof of concept.** A Safari search and a native
> UIKitCatalog workflow have been exercised through WebdriverIO, Appium and x86sim. This is not a
> general-purpose XCUITest replacement or a compatibility guarantee.

## Goal

The long-term goal is compatibility with Appium's XCUITest driver so existing
test suites can run against x86sim with as few changes as possible. The project
will document supported commands, selectors, capabilities, and known
differences; compatibility must be established through testing, not assumed.

The intended path is:

1. Prove the WebdriverIO -> Appium -> x86sim path with a Safari search for `42`,
   including a passing assertion and a deliberately failing assertion.
2. Exercise a public sample app with a more involved 5-7 step scenario.
3. Expand and validate compatibility against a documented XCUITest driver
   compatibility matrix.

The first two milestones are proofs of concept, not evidence of full driver
compatibility or production readiness. An MCP server or browser viewer is not
intended to be required to run tests.

See the [M3 compatibility baseline](COMPATIBILITY.md) for the pinned XCUITest
reference, verified behavior, known gaps, and reproduction commands.
The [per-item compatibility inventory](COMPATIBILITY-INVENTORY.md) and
[roadmap](ROADMAP.md) track the broader upstream surface and planned work.

## M1 Safari proof of concept

The test needs Linux x86-64, Node.js and npm matching `package.json`,
Appium 4.0.2, util-linux `flock` (with `--close`), x86sim on `PATH`, and a running, interactable iOS simulator
with Safari and network access. The device must already exist and be booted;
the driver does not create, boot, or install simulator components. On Windows,
run these commands in a compatible WSL2 Linux distribution.

From the repository root, use a separate Appium home to avoid changing other
Appium drivers:

```sh
npm ci
npm run build
export APPIUM_HOME="$HOME/.local/share/apm2xsm"
./node_modules/.bin/appium driver install --source=local "$PWD"
./node_modules/.bin/appium --address 127.0.0.1 --port 4723
```

In another terminal, with the same Node environment and a running device
named `apm2xsm-m1`:

```sh
npm run test:e2e
EXPECTED_QUERY=43 npm run test:e2e  # intentionally exits nonzero
```

Set `X86SIM_PHONE` to use another device name or `APPIUM_PORT` if the server
uses a different port. The test visits Google, searches for `42`, and checks
the result webview URL's query. It denies a Safari location permission prompt
if present. It depends on Google's Turkish UI labels and accessibility tree,
which can change; external network or site changes can cause failures.
No separately configured MCP server or browser viewer is required.

The Safari proof uses:
HTTP(S) navigation, exact accessibility-id lookup, click, text input, return
key actions, element text/value and basic displayed-state checks. It operates
on x86sim accessibility snapshots, not a WebDriver web context. Other locator
strategies, gestures, full app lifecycle, arbitrary browser automation, general
parallel access, and XCUITest compatibility have **not**
been established. Unsupported behavior may return an error.

## Experimental Safari Inspector context

Set `appium:x86simWebInspector: true` to opt in to discovery of inspectable
Safari pages as `WEBVIEW_...` contexts. Without this capability, only
`NATIVE_APP` is exposed. The driver starts x86sim 0.12.8's MCP stdio process
for discovery only; no separately configured MCP server is needed.

To enable read-only DOM page source and CSS lookup, run x86sim's share server on loopback
under the same Linux user as Appium and pass its actual port to Appium
using `APM2XSM_INSPECTOR_PORT`. For example, in separate terminals:

```sh
x86sim serve run --listen 127.0.0.1:7380
APM2XSM_INSPECTOR_PORT=7380 ./node_modules/.bin/appium --address 127.0.0.1 --port 4723
APM2XSM_INSPECTOR_PORT=7380 X86SIM_PHONE=apm2xsm-m2 npm run test:e2e:inspector
```

Use the Appium home from the setup above. Do not expose the share server
via LAN or tunnels for this test. The driver uses x86sim's same-user local
access; it does not read or accept share tokens. Stop the test's share
server after use. With the port unset, context selection is metadata-only
and DOM commands return an explicit unsupported error.

With the bridge configured, a context switch binds an exact Safari page
for the life of that attachment. WebDriver page source reads the main
document through WebKit; CSS selectors are passed as structured protocol
parameters. Element text uses a fixed driver-owned `isConnected` / `innerText`
read, not arbitrary client JavaScript. This is a partial approximation, not
the WebDriver rendered-text algorithm. A stale or changed target fails
rather than reconnecting or following a different page. The live fixture
checks matching, missing selectors, rendered text, native switch-back, and
stale handles after a same-URL reload and different-URL navigation. Scoped searches, arbitrary JavaScript, web
navigation and input, app WKWebViews, and automatic webview switching remain
unsupported.

## M2 native UIKitCatalog scenario

Use the [Appium UIKitCatalog v4.0.5 simulator release](https://github.com/appium/ios-uicatalog/releases/tag/v4.0.5)
(upstream repository license: Apache-2.0). `UIKitCatalog-iphonesimulator.zip` has
SHA-256 `6708c9cbdf28bf69b45b10b2cfd53e98c998ad011315bb21b1815399f6a8387e`
and contains an ARM64 simulator slice. The app is not bundled here.

Verify the archive checksum, extract it, and install the app on a running
test simulator. Start Appium as above, then run:

```sh
x86sim --phone apm2xsm-m2 install /path/to/UIKitCatalog.app
DEMO_SCREENSHOTS_DIR=/path/to/new/evidence-directory npm run test:e2e:catalog
EXPECTED_CATALOG_TITLE=Wrong npm run test:e2e:catalog
```

The second run deliberately exits with an assertion error for the final
catalog title. The workflow is: open the catalog, open Alert Views, open
the empty Text Entry modal, enter and verify text, clear it and enter `42`
using W3C key actions, verify paired Backspace deletes the final character,
restore `42`, confirm dismissal, and return to the catalog. A single
viewport-coordinate touch tap opens Alert Views; more complex pointer actions,
unmatched key events and held keys are rejected. Each key down/up pair must
be in one request. When requested, each verified step writes a PNG via
the WebDriver screenshot route. The same `X86SIM_PHONE` and `APPIUM_PORT`
overrides apply. Verified on x86sim 0.12.8, iOS 27.2 and Appium 4.0.2.

For this native path, `appium:bundleId` starts a fresh process for an app
already installed on the simulator; it does not clear app data.
`activateApp` launches or foregrounds an installed bundle without requesting
a restart. `terminateApp` terminates a running installed bundle, returns
false if it is stopped, and errors if it is missing. `isAppInstalled` checks
x86sim's installed flag. `queryAppState` uses the x86sim process state: the
foreground and stopped cases were exercised live. Background, suspended,
ambiguous or multiple process states are rejected. Termination races and offloaded-app
semantics have not been verified. Class-name lookup maps
`XCUIElementTypeTextField` and `XCUIElementTypeButton` to x86sim's
`textfield` and `button` snapshot roles, respectively, not native XCTest queries.
Element rectangles use x86sim snapshot frames rather than XCTest geometry.
These are limited additions, not a general app lifecycle or locator API.
`appium:app`, `appium:noReset: true`, and `appium:fullReset: true` are rejected;
omitting reset capabilities or setting them to false does not clear app data.
Appium processes running this driver under the same Linux user coordinate
device ownership using a private per-device `flock` guard. Only the guard's
supervisor holds the lock descriptor; backend children do not inherit it.
Session deletion waits for the guard to finish. If Appium exits, the guard
finishes or times out in-flight CLI work before releasing ownership. Direct
x86sim clients, older drivers and other Linux users do not participate in this
advisory lock, so do not use them concurrently on the same device. Lock files
under `~/.cache/apm2xsm/device-guards-v1` are persistent; do not delete them to
bypass contention. An initial read-only snapshot resolves the canonical device
name before acquisition.

For development, run `npm run lint`, `npm run build`, `npm run test:unit`, and
`npm run test:guard`. The last command checks subprocess fixtures without a
simulator; it does not prove simulator behavior. See the compatibility baseline
for real two-Appium and controlled owner-exit probes.

## Project boundaries

This project is independent of Appium and x86sim. It does not contain or
distribute Apple software, simulator runtimes, Xcode, or proprietary application
code. Users are responsible for obtaining third-party components and complying
with their respective licenses and terms. x86sim is the simulator backend;
Simbox is not intended to be required.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[MIT](LICENSE). Third-party software remains subject to its own licenses.
