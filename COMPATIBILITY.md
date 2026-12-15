# XCUITest compatibility baseline

The reference is [Appium XCUITest 13.9.3][release] at commit
`827b353ab884172e6a29f02116d51427c992ddcd` with Appium 4.0.2. The target under
test is `Apm2xsm` with Appium 4.0.2, WebdriverIO 10.2.0, x86sim 0.12.8 and iOS
27.2 (`24B8117`) on Linux/WSL2. The pinned upstream [capabilities][caps],
[command routes][routes], [mobile commands][mobile], [selectors][locators] and
[context implementation][contexts] are the reference, not claims about what
apm2xsm implements.

**Live** means verified through WebdriverIO -> Appium -> x86sim for the stated
case, not feature-wide compatibility. **Unit** means covered locally with a
mocked backend. **Partial** means the available behavior is narrower than
XCUITest's. **Unsupported** means no implementation or no supported semantics;
a capability being accepted by Appium does not mean the driver honors it.
No stock macOS/XCUITest comparison has run yet.

| Surface | Status | What apm2xsm supports or lacks |
|---|---|---|
| W3C session creation/deletion | Live, partial | Appium selects `Apm2xsm`, not `XCUITest`. `platformName: iOS` and an `appium:deviceName` naming an already running x86sim device were used by the smoke tests. |
| `appium:bundleId` at startup | Live, partial | Launches a fresh process for an installed bundle without erasing app data. UIKitCatalog was launched this way. |
| Install and reset capabilities | Unsupported | `appium:app`, `appium:noReset: true`, and `appium:fullReset: true` are rejected. Install the sample app out of band. Omitted or false reset flags do not provide XCUITest reset semantics: app data is not cleared. |
| Device selection and provisioning | Partial | `appium:deviceName` is the x86sim device name; no XCUITest UDID, simulator boot/provisioning, real-device or WDA setup. `appium:x86simExecutable` and `appium:x86simTimeoutMs` are local extension capabilities. |
| Session/device isolation | Live, partial | Same-user Appium processes use a canonical snapshot phone name and advisory `flock` ownership; same-device name/alias contention and reacquisition after deletion were exercised across two servers. Direct x86sim clients, older drivers and other users do not participate. Separate-device sessions were checked with one and two processes using distinct app-installation states; concurrent input and other alias forms remain unverified. |
| Accessibility ID | Live, partial | Exact match of a snapshot ID or label, not XCTest's native query behavior. Both app and Safari scenarios use it. |
| Class name | Live, partial | `XCUIElementTypeTextField` maps to snapshot `textfield`; `XCUIElementTypeButton` maps to snapshot `button`. Both were exercised in UIKitCatalog. These are role approximations, not XCTest native class queries. |
| Other and scoped selectors | Partial | CSS is supported only in an attached Safari web context as described below; no XPath, iOS predicate or class chain, separate `id`/`name` strategies, or searches under an element. |
| Element click, text, `value`, displayed state and rect | Live, partial | Snapshot-backed; the UIKitCatalog text field's WebDriver rect matched its x86sim frame. Displayed state checks frame and screen intersection, not full visibility or hit-testing. Other attributes and enabled/selected state are not implemented. |
| Stale element reference, clear | Live, partial | Replaced handles are detected in unit tests. Clear focuses the element and sends select-all/delete; it cleared the UIKitCatalog alert text field live, but behavior across other controls is unverified. |
| Text input and W3C actions | Live, partial | UIKitCatalog text entry, single-source key down/up for `42`, paired Backspace, and Safari Return were exercised. One immediate viewport-coordinate touch move/down/up tap was exercised against the UIKitCatalog button. Coordinates scale snapshot screen points to screenshot pixels; this is not a general XCTest coordinate guarantee. Other pointer sequences, unmatched key events and held keys are rejected before input. Key down/up must be paired in one request; multi-touch is unsupported. |
| Screenshot | Live, partial | The UIKitCatalog demo exercised the screenshot endpoint in all eight steps. Element screenshots, recording and streaming are not implemented. |
| App lifecycle commands | Live, partial | `isAppInstalled` checks x86sim's installed flag. `terminateApp` returns true for a running installed app, false when stopped, and errors when absent; `activateApp` relaunches it. `queryAppState` reported foreground (4), stopped (1), and an error for an absent app with UIKitCatalog. Background, suspended, ambiguous, unsupported or multiple process states error rather than guessing. Install/remove and `mobile:` equivalents remain unsupported; offloaded-app semantics and termination races are unverified. |
| Context routes | Live, partial | By default only `NATIVE_APP` is listed. With `appium:x86simWebInspector: true`, Safari contexts use opaque names bound to the backend page ID and listed URL. With the server-side loopback bridge configured, switching attaches to the exact page; without it switching only changes bookkeeping. There is no `fullContextList`, `mobile: getContexts` or BiDi support. |
| Safari URL commands | Live, partial | HTTP(S) navigation and reading a URL from a Safari accessibility snapshot; M1 verifies `q=42`. These commands do not attach a Safari web context. |
| Web/hybrid automation | Live, partial | Read-only main-document source, CSS lookup and element text in an attached HTTP(S) Safari page. Text is WebKit `innerText`, not the complete WebDriver rendered-text algorithm. No arbitrary client JavaScript, web navigation or input, `appium:autoWebview`, or app WKWebView support. |
| Native page source, gestures, and additional XCUITest extensions | Unsupported | No native XML page source, alert endpoints, `mobile:` gestures, WDA settings, or other unlisted XCUITest-specific extensions. M2 interacts with the modal via element commands, not alert endpoints. |

## Web Inspector feasibility

[x86sim 0.12.8's documentation][inspector] describes `x86sim inspect
<phone> --list` for discovering inspectable pages, an Apple Remote Web
Inspector socket, and MCP tools including `web_targets`, `web_eval`, and
`web_dom`. It states that Safari pages are inspectable and that an app's
WKWebView must set `isInspectable = true`. These are documented backend
facilities. The optional driver path starts x86sim's MCP stdio process just
for target discovery. It does not use `web_dom` or `web_eval`, because
[`rwi::page_of` uses `rwi::pick`][rwi] and can select a different page by
substring when an exact ID is absent. A post-read check cannot prevent
that fallback.

On the baseline device, a WebdriverIO session navigated Safari to a
loopback-only HTML fixture. Appium discovered and selected its Safari page,
read the rendered value `Inspector fixture 42` using WebDriver page source
and CSS lookup / element text, checked missing matches, and switched back
to native. After the fixture navigated to a different document, its old
element handle, source and old context were rejected. A same-URL reload
also invalidated a previously obtained element handle in the live fixture.
A default session still listed only `NATIVE_APP`.

The [share-server `/inspect-ws/<phone>/<app>/<page>` bridge][inspector-bridge]
passes exact IDs to `rwi::Session::open`. A direct probe with an absent page ID
closed without a page target while the real fixture remained available.
The driver binds one non-provisional WebKit page target per attachment and
checks the main frame's URL before making any DOM request, then checks the
document URL before querying CSS via `DOM.querySelectorAll` with a structured
selector, or requesting outer HTML by node ID. For element text it resolves
the specific node and uses a fixed driver-owned `isConnected` / `innerText`
function; selector text is never interpolated into JavaScript. It does not
expose arbitrary client JavaScript. Only the tested
`PID:<process>/<page>` identity form is accepted for attachment. Target swaps,
document invalidation and transport errors invalidate the attachment. It
does not retry or follow another target. The same-URL reload case was tested,
but rapid navigation races are not comprehensively verified. No user-provided
expression is evaluated.

The driver requires x86sim 0.12.8 and validates MCP discovery protocol
`2025-03-26` / structured schema 1. Configure the same-user loopback share
port as described in the [README](README.md#experimental-safari-inspector-context).
No share port means discovery-only; there is no fallback to another transport.

Run `X86SIM_PHONE=apm2xsm-m2 npm run test:e2e:inspector` with Appium and the
dedicated simulator running. The test starts and stops its own loopback
fixture server and x86sim MCP process; it requires `x86sim` on `PATH` or
`X86SIM_EXECUTABLE` pointing to it. `APPIUM_PORT` selects the server port.

## Reproduce the baseline

Set up the driver and public UIKitCatalog app as described in the
[README](README.md). With Appium on loopback and an interactable dedicated
device, run:

```sh
npm run test:unit
X86SIM_PHONE=apm2xsm-m2 npm run test:e2e:context
X86SIM_PHONE=apm2xsm-m2 npm run test:e2e:inspector
X86SIM_PHONE=apm2xsm-m2 npm run test:e2e:session
X86SIM_PHONE=apm2xsm-m2 npm run test:e2e:lifecycle
X86SIM_PHONE=apm2xsm-m2 npm run test:e2e:catalog
X86SIM_PHONE=apm2xsm-m2 npm run test:e2e
```

Set `APPIUM_PORT` for a non-default server port. The context probe checks the
list, the current context, an idempotent native switch, and rejection of an
absent web context. The session probe intentionally attempts unsupported capabilities, a nonexistent
executable, and a conflicting session; their expected errors appear in WDIO's
output. The catalog and Safari tests also have deliberate failure controls
documented in the README. Run these sequentially on any one device.
Set `X86SIM_PHONE_ALIAS=device-a64-apm2xsm-m2` for the session probe to
check the device-folder alias as well.

To check cross-process contention and reacquisition, start two loopback Appium
servers with this driver under the same Linux user, then run
`APPIUM_PORT=4723 APPIUM_SECOND_PORT=4724 X86SIM_PHONE=apm2xsm-m2 npm run test:e2e:cross-process`.
The probe requires the second server to reject an owned device, checks a real
screenshot on the owner, deletes the session and reacquires through the second
server. Set `X86SIM_PHONE_ALIAS` to check a folder alias too. A missing-app
startup failure followed by a fresh session is checked by `test:e2e:session`.
Connection and other infrastructure errors are not evidence of isolation.

The Linux guard uses util-linux `flock --close`: only the supervisor retains
the lock FD, while a Node worker executes bounded CLI requests. Parent EOF
does not release ownership until in-flight work finishes or times out.
Persistent lock files live in the current user's private
`~/.cache/apm2xsm/device-guards-v1`; do not remove them while any driver is
running. A read-only snapshot resolves device identity before locking. This
does not isolate direct x86sim clients, old driver versions, other users or
arbitrary external process termination.

After building, `npm run test:guard` uses controlled subprocess fixtures to
check contention, descriptor exclusion, owner exit during work, command
timeout and reacquisition. These are not real-simulator evidence. For an
additional real-path probe, run
`APPIUM_CRASH_PORT=4725 APPIUM_SECOND_PORT=4724 X86SIM_PHONE=apm2xsm-m2 npm run test:e2e:crash-isolation`
with the dedicated Appium home exported. It starts its own third Appium,
takes a screenshot, exits that owner without session deletion and checks
reacquisition. This is a controlled abrupt idle-owner exit, not SIGKILL,
an in-flight simulator crash or a general crash-recovery guarantee.
The controlled owner-exit probe and the two-server contention/alias,
startup-failure cleanup and separate-device probes passed on the baseline
WSL2/x86sim environment. No macOS/XCUITest isolation comparison has run.

For the separate-device probe, boot two dedicated devices, install
UIKitCatalog on the first but not the second, and run
`X86SIM_PHONE=apm2xsm-m2 X86SIM_SECOND_PHONE=apm2xsm-m3-isolation npm run test:e2e:multi-device`.
Set `APPIUM_SECOND_PORT` to a second Appium server's port to test across
processes, or omit it to use one server. The probe checks the two differing
installation states and that the second session survives deletion of the
first; it does not exercise simultaneous input.

For a future reference comparison, use a supported macOS/Xcode host, install
`xcuitest@13.9.3` into a separate Appium home with Appium 4.0.2, boot a matching
iOS Simulator runtime, and install the same public fixture. Run equivalent
WebDriver assertions with `XCUITest` and the simulator's UDID instead of
`Apm2xsm` and the x86sim device name. Record versions, request results, errors,
and any behavior differences per command. Leave comparisons unverified where
the reference environment or matching fixture is unavailable.

[release]: https://github.com/appium/appium-xcuitest-driver/releases/tag/v13.9.3
[caps]: https://github.com/appium/appium-xcuitest-driver/blob/827b353ab884172e6a29f02116d51427c992ddcd/docs/reference/capabilities.md
[routes]: https://github.com/appium/appium-xcuitest-driver/blob/827b353ab884172e6a29f02116d51427c992ddcd/docs/reference/commands.md
[mobile]: https://github.com/appium/appium-xcuitest-driver/blob/827b353ab884172e6a29f02116d51427c992ddcd/docs/reference/execute-methods.md
[locators]: https://github.com/appium/appium-xcuitest-driver/blob/827b353ab884172e6a29f02116d51427c992ddcd/docs/reference/locator-strategies.md
[contexts]: https://github.com/appium/appium-xcuitest-driver/blob/827b353ab884172e6a29f02116d51427c992ddcd/lib/commands/context.ts
[inspector]: https://github.com/x86sim/x86sim/blob/v0.12.8/docs/DEBUGGING.md#web-inspector
[rwi]: https://github.com/x86sim/x86sim/blob/v0.12.8/tools/launcher/core/src/rwi.rs
[inspector-bridge]: https://github.com/x86sim/x86sim/blob/v0.12.8/tools/launcher/core/src/share/inspect.rs
