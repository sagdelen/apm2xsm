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
| Session/device isolation | Live, partial | One Appium process rejects a second session when x86sim resolves both names to the same snapshot phone; device name and folder alias were tested. Two separate processes both acquired the same device name: cross-process isolation is absent. Separate-device sessions were checked with one and two processes using distinct app-installation states; concurrent input and other alias forms remain unverified. |
| Accessibility ID | Live, partial | Exact match of a snapshot ID or label, not XCTest's native query behavior. Both app and Safari scenarios use it. |
| Class name | Live, partial | `XCUIElementTypeTextField` maps to snapshot `textfield`; `XCUIElementTypeButton` maps to snapshot `button`. Both were exercised in UIKitCatalog. These are role approximations, not XCTest native class queries. |
| Other and scoped selectors | Unsupported | No XPath, iOS predicate or class chain, separate `id`/`name` strategies, CSS/DOM selectors, or searches under an element. |
| Element click, text, `value`, displayed state and rect | Live, partial | Snapshot-backed; the UIKitCatalog text field's WebDriver rect matched its x86sim frame. Displayed state checks frame and screen intersection, not full visibility or hit-testing. Other attributes and enabled/selected state are not implemented. |
| Stale element reference, clear | Live, partial | Replaced handles are detected in unit tests. Clear focuses the element and sends select-all/delete; it cleared the UIKitCatalog alert text field live, but behavior across other controls is unverified. |
| Text input and W3C actions | Live, partial | UIKitCatalog text entry, single-source key down/up for `42`, and Safari Return were exercised. Pointer sources, unmatched key events and held keys are rejected before input. Key down/up must be paired in one request; multi-touch is unsupported. |
| Screenshot | Live, partial | The UIKitCatalog demo exercised the screenshot endpoint in all six steps. Element screenshots, recording and streaming are not implemented. |
| App lifecycle commands | Live, partial | `isAppInstalled` checks x86sim's installed flag. `terminateApp` returns true for a running installed app, false when stopped, and errors when absent; `activateApp` relaunches it. These cases were exercised with UIKitCatalog. App state, install/remove and `mobile:` equivalents remain unsupported. Offloaded-app semantics and termination races are unverified. |
| Native context routes | Live, partial | List and current context return only `NATIVE_APP`. Switching to it is idempotent; another context fails. There is no `fullContextList`, `mobile: getContexts` or BiDi context support. |
| Safari URL commands | Live, partial | HTTP(S) navigation and reading a URL from a Safari accessibility snapshot; M1 verifies `q=42`. These commands do not attach a Safari web context. |
| Web/hybrid automation | Unsupported | No Web Inspector attachment, DOM JavaScript, `WEBVIEW` discovery/switching, or `appium:autoWebview`. |
| Page source, gestures, and additional XCUITest extensions | Unsupported | No XML page source, alert endpoints, `mobile:` gestures, WDA settings, or other unlisted XCUITest-specific extensions. M2 interacts with the modal via element commands, not alert endpoints. |

## Web Inspector feasibility

[x86sim 0.12.8's documentation][inspector] describes `x86sim inspect
<phone> --list` for discovering inspectable pages, an Apple Remote Web
Inspector socket, and MCP tools including `web_targets`, `web_eval`, and
`web_dom`. It states that Safari pages are inspectable and that an app's
WKWebView must set `isInspectable = true`. These are documented backend
facilities, not implemented Appium context or DOM commands; MCP is not a
driver dependency.

On the baseline device, a WebdriverIO session navigated Safari to a
loopback-only HTML fixture. `x86sim inspect <phone> --list` discovered its
title and URL, and a separate `x86sim mcp` `web_eval` call returned the
fixture element's text from the DOM. In the same session Appium exposed
only `NATIVE_APP`. This demonstrates backend feasibility, not WebDriver
web-context support, and does not verify app WKWebViews.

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

Do not run concurrent tests on the same device through separate Appium
processes: they can interfere. To reproduce this known isolation failure
without sending device input, start a second loopback Appium server with the
same driver on another port, then run
`APPIUM_PORT=4723 APPIUM_SECOND_PORT=4724 X86SIM_PHONE=apm2xsm-m2 npm run test:e2e:cross-process`.
The probe exits nonzero with `Cross-process isolation failed` when both
servers acquire the device. Connection and other infrastructure errors are
not evidence of isolation.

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
