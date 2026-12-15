# Versioned compatibility inventory

Baseline date: 2026-12-15. Target: repository commit `38c656d3c85b82e3ea6483abada84397affeeb1e`, plus any subsequently changed working tree; verify with `git status --short`. Reference: [XCUITest 13.9.3](https://github.com/appium/appium-xcuitest-driver/blob/827b353ab884172e6a29f02116d51427c992ddcd) commit `827b353ab884172e6a29f02116d51427c992ddcd`; locked [@appium/base-driver 11.0.2](https://github.com/appium/appium/blob/19b5d082d57bad563511d5120ef7fd8da63788b3/packages/base-driver/lib/protocol) package gitHead `19b5d082d57bad563511d5120ef7fd8da63788b3` (see [package-lock](package-lock.json)). Appium 4.0.2 is a development dependency, not a guarantee of other installations.

## Reading the inventory

* **L** = partial implementation with a *reported live* case, not full compatibility. The linked [baseline](COMPATIBILITY.md) reports results on Linux/WSL2, x86sim 0.12.8 and iOS 27.2; individual linked e2e files describe probes, not independent evidence that they ran here. No reference macOS comparison has been run. This inventory does not rerun tests.
* **P** = partial implementation evidenced by source or unit tests, without a specific reported live case here. Unit tests use mocks and do not demonstrate simulator behavior.
* **U** = explicitly rejected/unimplemented for the stated condition; the linked source/baseline is the evidence. It does not assert all possible behavior is absent.
* **?** = unknown/not individually audited; includes inherited generic implementations and mere route/handler registration. No inference of support or lack of support.

Evidence links apply to the particular operation's reported case only. Unit tests such as [driver.test.ts](tests/unit/driver.test.ts), [inspector-page.test.ts](tests/unit/inspector-page.test.ts), and [web-inspector.test.ts](tests/unit/web-inspector.test.ts) mock backends and are not live evidence. The code [driver](src/index.ts) is implementation evidence, not proof of interoperability. Reproduction and specific observed limitations are in [COMPATIBILITY.md](COMPATIBILITY.md).

Scope is the static maps and reference pages linked per section, not all WebDriver standards versions, all Appium plugins/server extensions, dynamic routes, WebKit protocols or WebDriverAgent's separate API. The present execution target is an iOS simulator on x86sim; real-device, tvOS/watchOS and WDA-dependent features remain visible for feasibility assessment, with no decision that they are excluded from the final compatibility goal. Upstream docs and maps can differ; undocumented or dynamically registered entries are not presumed absent. Endpoint paths omit any configured Appium base path.

## Source manifest and extraction boundaries

The generator fetches exactly these nine files from the single pinned XCUITest commit via GitHub's contents API: [method-map.ts](https://github.com/appium/appium-xcuitest-driver/blob/827b353ab884172e6a29f02116d51427c992ddcd/lib/method-map.ts), [execute-method-map.ts](https://github.com/appium/appium-xcuitest-driver/blob/827b353ab884172e6a29f02116d51427c992ddcd/lib/execute-method-map.ts), and reference pages [commands](https://github.com/appium/appium-xcuitest-driver/blob/827b353ab884172e6a29f02116d51427c992ddcd/docs/reference/commands.md), [execute methods](https://github.com/appium/appium-xcuitest-driver/blob/827b353ab884172e6a29f02116d51427c992ddcd/docs/reference/execute-methods.md), [capabilities](https://github.com/appium/appium-xcuitest-driver/blob/827b353ab884172e6a29f02116d51427c992ddcd/docs/reference/capabilities.md), [locators](https://github.com/appium/appium-xcuitest-driver/blob/827b353ab884172e6a29f02116d51427c992ddcd/docs/reference/locator-strategies.md), [settings](https://github.com/appium/appium-xcuitest-driver/blob/827b353ab884172e6a29f02116d51427c992ddcd/docs/reference/settings.md), [attributes](https://github.com/appium/appium-xcuitest-driver/blob/827b353ab884172e6a29f02116d51427c992ddcd/docs/reference/element-attributes.md), and [BiDi](https://github.com/appium/appium-xcuitest-driver/blob/827b353ab884172e6a29f02116d51427c992ddcd/docs/reference/bidi.md). It reads the local locked packages @appium/base-driver, @appium/types, TypeScript and package-lock.json; [base route assembly](https://github.com/appium/appium/blob/19b5d082d57bad563511d5120ef7fd8da63788b3/packages/base-driver/lib/protocol/routes/index.ts), [base BiDi assembly](https://github.com/appium/appium/blob/19b5d082d57bad563511d5120ef7fd8da63788b3/packages/base-driver/lib/protocol/bidi-commands/index.ts), [standard capabilities](https://github.com/appium/appium/blob/19b5d082d57bad563511d5120ef7fd8da63788b3/packages/base-driver/lib/basedriver/capabilities.ts) and [generic constraints](https://github.com/appium/appium/blob/19b5d082d57bad563511d5120ef7fd8da63788b3/packages/types/lib/constraints.ts) identify their upstream sources. Local evidence is [COMPATIBILITY.md](COMPATIBILITY.md), [driver source](src/index.ts), and the specific linked e2e/unit files.

HTTP uses the final assembled BaseDriver map, not all shadowed intermediate definitions. XCUITest map keys and literal handlers are parsed with the TypeScript AST; unsupported map-property syntax causes generation to fail, not disappear silently. Capabilities are first-column backtick identifiers in the reference tables; settings, attributes and native locators are level-two headings; execute documentation uses level-three `mobile:` headings. These are bounded documentation extractions, not guarantees that undocumented, nested or dynamic surfaces have been exhausted. Documentation/map differences are reported below.

## HTTP operations

One row per distinct method/path in the *union* of the locked BaseDriver `METHOD_MAP`, XCUITest's static `newMethodMap` and XCUITest's HTTP documentation. “B” means generic server/base-driver route; “X” means XCUITest-specific static registration; “D” is the documented command name. An overlap is one row; X or D is not proof the target registers it. B includes W3C, JSONWP, MJSONWP, Appium and extension routes, not only routes actually exposed by the target. Sources: [base-driver maps](https://github.com/appium/appium/blob/19b5d082d57bad563511d5120ef7fd8da63788b3/packages/base-driver/lib/protocol/routes/index.ts), [XCUITest method-map](https://github.com/appium/appium-xcuitest-driver/blob/827b353ab884172e6a29f02116d51427c992ddcd/lib/method-map.ts), [XCUITest HTTP documentation](https://github.com/appium/appium-xcuitest-driver/blob/827b353ab884172e6a29f02116d51427c992ddcd/docs/reference/commands.md). Route dispatch, installed plugins, proxying, and handler availability are not determined by the map. Some generic routes are server-level, not driver-specific.

| Identifier | Status | Evidence / qualification |
|---|---|---|
| `DELETE /session/:sessionId` | L | B (W3C): `deleteSession`; session cleanup; [baseline](COMPATIBILITY.md), [session e2e](tests/e2e/session-isolation.mjs#L11-L25) |
| `DELETE /session/:sessionId/actions` | L | B (W3C): `releaseActions`; returns after completed action; no held-input release semantics; [source](src/index.ts#L584-L587); [baseline](COMPATIBILITY.md), [catalog e2e](tests/e2e/uikit-catalog.mjs#L56-L115) |
| `DELETE /session/:sessionId/cookie` | ? | B (W3C): `deleteCookies`; Not audited |
| `DELETE /session/:sessionId/cookie/:name` | ? | B (W3C): `deleteCookie`; Not audited |
| `DELETE /session/:sessionId/deviceposture` | ? | B (spec extensions): `clearDevicePosture`; Not audited |
| `DELETE /session/:sessionId/pressuresource/:pressureSourceType` | ? | B (spec extensions): `deleteVirtualPressureSource`; Not audited |
| `DELETE /session/:sessionId/sensor/:sensorType` | ? | B (spec extensions): `deleteVirtualSensor`; Not audited |
| `DELETE /session/:sessionId/webauthn/authenticator/:authenticatorId` | ? | B (spec extensions): `removeVirtualAuthenticator`; Not audited |
| `DELETE /session/:sessionId/webauthn/authenticator/:authenticatorId/credentials` | ? | B (spec extensions): `removeAllAuthCredentials`; Not audited |
| `DELETE /session/:sessionId/webauthn/authenticator/:authenticatorId/credentials/:credentialId` | ? | B (spec extensions): `removeAuthCredential`; Not audited |
| `DELETE /session/:sessionId/window` | ? | B (W3C): `closeWindow`; Not audited |
| `GET /appium/sessions` | ? | B (Appium): `getAppiumSessions`; Not audited |
| `GET /session/:sessionId/alert/text` | ? | B (W3C): `getAlertText`; Not audited |
| `GET /session/:sessionId/appium/capabilities` | ? | B (Appium): `getAppiumSessionCapabilities`; Not audited |
| `GET /session/:sessionId/appium/commands` | ? | B (Appium): `listCommands`; Not audited |
| `GET /session/:sessionId/appium/context` | ? | B (Appium): `getCurrentContext`; Not audited |
| `GET /session/:sessionId/appium/contexts` | ? | B (Appium): `getContexts`; Not audited |
| `GET /session/:sessionId/appium/device/is_keyboard_shown` | ? | B (Appium device): `isKeyboardShown`; Not audited |
| `GET /session/:sessionId/appium/device/orientation` | ? | B (Appium device): `getOrientation`; Not audited |
| `GET /session/:sessionId/appium/device/rotation` | ? | B (Appium device): `getRotation`; Not audited |
| `GET /session/:sessionId/appium/device/system_time` | ? | B (Appium device): `getDeviceTime`; Not audited |
| `GET /session/:sessionId/appium/extensions` | ? | B (Appium): `listExtensions`; Not audited |
| `GET /session/:sessionId/appium/settings` | ? | B (Appium): `getSettings`; Not audited |
| `GET /session/:sessionId/context` | L | B (MJSONWP): `getCurrentContext`; X: `getCurrentContext`; native and attached Safari context; [baseline](COMPATIBILITY.md), [context e2e](tests/e2e/native-context.mjs#L16-L24), [inspector e2e](tests/e2e/web-inspector.mjs#L120-L124) |
| `GET /session/:sessionId/contexts` | L | B (MJSONWP): `getContexts`; X: `getContexts`; native and discovered Safari contexts; [baseline](COMPATIBILITY.md), [context e2e](tests/e2e/native-context.mjs#L16-L24), [inspector e2e](tests/e2e/web-inspector.mjs#L120-L124) |
| `GET /session/:sessionId/cookie` | ? | B (W3C): `getCookies`; Not audited |
| `GET /session/:sessionId/cookie/:name` | ? | B (W3C): `getCookie`; Not audited |
| `GET /session/:sessionId/element/:elementId/attribute/:name` | L | B (W3C): `getAttribute`; native `value` only; [baseline](COMPATIBILITY.md), [catalog e2e](tests/e2e/uikit-catalog.mjs#L44-L102), [inspector e2e](tests/e2e/web-inspector.mjs#L127-L134) |
| `GET /session/:sessionId/element/:elementId/computedlabel` | ? | B (W3C): `getComputedLabel`; Not audited |
| `GET /session/:sessionId/element/:elementId/computedrole` | ? | B (W3C): `getComputedRole`; Not audited |
| `GET /session/:sessionId/element/:elementId/css/:propertyName` | ? | B (W3C): `getCssProperty`; Not audited |
| `GET /session/:sessionId/element/:elementId/displayed` | L | B (W3C): `elementDisplayed`; native alert button; frame intersection approximation; [baseline](COMPATIBILITY.md), [catalog e2e](tests/e2e/uikit-catalog.mjs#L44-L102), [inspector e2e](tests/e2e/web-inspector.mjs#L127-L134) |
| `GET /session/:sessionId/element/:elementId/enabled` | ? | B (W3C): `elementEnabled`; Not audited |
| `GET /session/:sessionId/element/:elementId/location` | ? | X: `getLocation`; D: `getLocation`; Not audited |
| `GET /session/:sessionId/element/:elementId/location_in_view` | ? | X: `getLocationInView`; D: `getLocationInView`; Not audited |
| `GET /session/:sessionId/element/:elementId/name` | ? | B (W3C): `getName`; Not audited |
| `GET /session/:sessionId/element/:elementId/property/:name` | ? | B (W3C): `getProperty`; Not audited |
| `GET /session/:sessionId/element/:elementId/rect` | L | B (W3C): `getElementRect`; native text field frame; [baseline](COMPATIBILITY.md), [catalog e2e](tests/e2e/uikit-catalog.mjs#L44-L102), [inspector e2e](tests/e2e/web-inspector.mjs#L127-L134) |
| `GET /session/:sessionId/element/:elementId/screenshot` | ? | B (W3C): `getElementScreenshot`; Not audited |
| `GET /session/:sessionId/element/:elementId/selected` | ? | B (W3C): `elementSelected`; Not audited |
| `GET /session/:sessionId/element/:elementId/shadow` | ? | B (W3C): `elementShadowRoot`; Not audited |
| `GET /session/:sessionId/element/:elementId/size` | ? | X: `getSize`; D: `getSize`; Not audited |
| `GET /session/:sessionId/element/:elementId/text` | L | B (W3C): `getText`; native button text; attached Safari innerText; [baseline](COMPATIBILITY.md), [catalog e2e](tests/e2e/uikit-catalog.mjs#L44-L102), [inspector e2e](tests/e2e/web-inspector.mjs#L127-L134) |
| `GET /session/:sessionId/element/active` | ? | B (W3C): `active`; Not audited |
| `GET /session/:sessionId/fedcm/accountlist` | ? | B (spec extensions): `fedCMGetAccounts`; Not audited |
| `GET /session/:sessionId/fedcm/getdialogtype` | ? | B (spec extensions): `fedCMGetDialogType`; Not audited |
| `GET /session/:sessionId/fedcm/gettitle` | ? | B (spec extensions): `fedCMGetTitle`; Not audited |
| `GET /session/:sessionId/location` | ? | X: `getGeoLocation`; D: `getGeoLocation`; Not audited |
| `GET /session/:sessionId/log/types` | ? | X: `getLogTypes`; Not audited |
| `GET /session/:sessionId/orientation` | ? | B (JSONWP): `getOrientation`; Not audited |
| `GET /session/:sessionId/privacy` | ? | B (spec extensions): `getGlobalPrivacyControl`; Not audited |
| `GET /session/:sessionId/rotation` | ? | B (MJSONWP): `getRotation`; X: `getRotation`; Not audited |
| `GET /session/:sessionId/screenshot` | L | B (W3C): `getScreenshot`; PNG signature; [session e2e](tests/e2e/session-isolation.mjs#L45-L46); [baseline](COMPATIBILITY.md), [catalog e2e](tests/e2e/uikit-catalog.mjs#L44-L102), [inspector e2e](tests/e2e/web-inspector.mjs#L127-L134) |
| `GET /session/:sessionId/se/log/types` | ? | B (spec extensions): `getLogTypes`; Not audited |
| `GET /session/:sessionId/sensor/:sensorType` | ? | B (spec extensions): `getVirtualSensorInfo`; Not audited |
| `GET /session/:sessionId/source` | L | B (W3C): `getPageSource`; attached Safari page HTML only; native rejected; [baseline](COMPATIBILITY.md), [inspector e2e](tests/e2e/web-inspector.mjs#L102-L135) |
| `GET /session/:sessionId/timeouts` | ? | B (W3C): `getTimeouts`; Not audited |
| `GET /session/:sessionId/title` | ? | B (W3C): `title`; Not audited |
| `GET /session/:sessionId/url` | L | B (W3C): `getUrl`; Safari URL with search query; [baseline](COMPATIBILITY.md), [Safari e2e](tests/e2e/safari-search.mjs#L16-L48) |
| `GET /session/:sessionId/webauthn/authenticator/:authenticatorId/credentials` | ? | B (spec extensions): `getAuthCredential`; Not audited |
| `GET /session/:sessionId/window` | ? | B (W3C): `getWindowHandle`; Not audited |
| `GET /session/:sessionId/window/:windowhandle/size` | ? | X: `getWindowSize`; D: `getWindowSize`; Not audited |
| `GET /session/:sessionId/window/handles` | ? | B (W3C): `getWindowHandles`; Not audited |
| `GET /session/:sessionId/window/rect` | ? | B (W3C): `getWindowRect`; Not audited |
| `GET /status` | ? | B (W3C): `getStatus`; Not audited |
| `POST /session` | L | B (W3C): `createSession`; successful iOS session; [baseline](COMPATIBILITY.md), [session e2e](tests/e2e/session-isolation.mjs#L11-L25) |
| `POST /session/:sessionId/:vendor/cdp/execute` | ? | B (spec extensions): `executeCdp`; Not audited |
| `POST /session/:sessionId/actions` | L | B (W3C): `performActions`; single viewport tap and paired keys; limited sequences only; [baseline](COMPATIBILITY.md), [catalog e2e](tests/e2e/uikit-catalog.mjs#L56-L115) |
| `POST /session/:sessionId/alert/accept` | ? | B (W3C): `postAcceptAlert`; Not audited |
| `POST /session/:sessionId/alert/dismiss` | ? | B (W3C): `postDismissAlert`; Not audited |
| `POST /session/:sessionId/alert/text` | ? | B (W3C): `setAlertText`; Not audited |
| `POST /session/:sessionId/appium/app/background` | ? | X: `background`; D: `background`; Not audited |
| `POST /session/:sessionId/appium/app/strings` | ? | X: `getStrings`; D: `getStrings`; Not audited |
| `POST /session/:sessionId/appium/context` | ? | B (Appium): `setContext`; Not audited |
| `POST /session/:sessionId/appium/device/activate_app` | L | B (Appium device): `activateApp`; installed UIKitCatalog launch; [baseline](COMPATIBILITY.md), [lifecycle e2e](tests/e2e/app-lifecycle.mjs#L12-L38) |
| `POST /session/:sessionId/appium/device/app_installed` | L | B (Appium device): `isAppInstalled`; installed and absent bundle; [catalog e2e](tests/e2e/uikit-catalog.mjs#L39-L41); [baseline](COMPATIBILITY.md), [lifecycle e2e](tests/e2e/app-lifecycle.mjs#L12-L38) |
| `POST /session/:sessionId/appium/device/app_state` | L | B (Appium device): `queryAppState`; X: `queryAppState`; D: `queryAppState`; foreground and stopped app; [baseline](COMPATIBILITY.md), [lifecycle e2e](tests/e2e/app-lifecycle.mjs#L12-L38) |
| `POST /session/:sessionId/appium/device/get_clipboard` | ? | X: `getClipboard`; D: `getClipboard`; Not audited |
| `POST /session/:sessionId/appium/device/hide_keyboard` | ? | B (Appium device): `hideKeyboard`; X: `hideKeyboard`; Not audited |
| `POST /session/:sessionId/appium/device/install_app` | ? | B (Appium device): `installApp`; Not audited |
| `POST /session/:sessionId/appium/device/is_locked` | ? | X: `isLocked`; D: `isLocked`; Not audited |
| `POST /session/:sessionId/appium/device/lock` | ? | X: `lock`; D: `lock`; Not audited |
| `POST /session/:sessionId/appium/device/orientation` | ? | B (Appium device): `setOrientation`; Not audited |
| `POST /session/:sessionId/appium/device/pull_file` | ? | B (Appium device): `pullFile`; Not audited |
| `POST /session/:sessionId/appium/device/pull_folder` | ? | B (Appium device): `pullFolder`; Not audited |
| `POST /session/:sessionId/appium/device/push_file` | ? | B (Appium device): `pushFile`; Not audited |
| `POST /session/:sessionId/appium/device/remove_app` | ? | B (Appium device): `removeApp`; Not audited |
| `POST /session/:sessionId/appium/device/rotation` | ? | B (Appium device): `setRotation`; Not audited |
| `POST /session/:sessionId/appium/device/set_clipboard` | ? | X: `setClipboard`; D: `setClipboard`; Not audited |
| `POST /session/:sessionId/appium/device/shake` | ? | X: `mobileShake`; D: `mobileShake`; Not audited |
| `POST /session/:sessionId/appium/device/system_time` | ? | B (Appium device): `getDeviceTime`; Not audited |
| `POST /session/:sessionId/appium/device/terminate_app` | L | B (Appium device): `terminateApp`; running and stopped app; [baseline](COMPATIBILITY.md), [lifecycle e2e](tests/e2e/app-lifecycle.mjs#L12-L38) |
| `POST /session/:sessionId/appium/device/unlock` | ? | X: `unlock`; D: `unlock`; Not audited |
| `POST /session/:sessionId/appium/element/:elementId/value` | ? | X: `setValueImmediate`; D: `setValueImmediate`; Not audited |
| `POST /session/:sessionId/appium/events` | ? | B (Appium): `getLogEvents`; Not audited |
| `POST /session/:sessionId/appium/log_event` | ? | B (Appium): `logCustomEvent`; Not audited |
| `POST /session/:sessionId/appium/settings` | ? | B (Appium): `updateSettings`; Not audited |
| `POST /session/:sessionId/appium/simulator/toggle_touch_id_enrollment` | ? | X: `toggleEnrollTouchId`; D: `toggleEnrollTouchId`; Not audited |
| `POST /session/:sessionId/appium/simulator/touch_id` | ? | X: `touchId`; D: `touchId`; Not audited |
| `POST /session/:sessionId/appium/start_recording_screen` | ? | X: `startRecordingScreen`; D: `startRecordingScreen`; Not audited |
| `POST /session/:sessionId/appium/stop_recording_screen` | ? | X: `stopRecordingScreen`; D: `stopRecordingScreen`; Not audited |
| `POST /session/:sessionId/back` | ? | B (W3C): `back`; Not audited |
| `POST /session/:sessionId/context` | L | B (MJSONWP): `setContext`; X: `setContext`; native and attached Safari context switch; [baseline](COMPATIBILITY.md), [context e2e](tests/e2e/native-context.mjs#L16-L24), [inspector e2e](tests/e2e/web-inspector.mjs#L120-L124) |
| `POST /session/:sessionId/cookie` | ? | B (W3C): `setCookie`; Not audited |
| `POST /session/:sessionId/custom-handlers/set-mode` | ? | B (spec extensions): `setRPHRegistrationMode`; Not audited |
| `POST /session/:sessionId/deviceposture` | ? | B (spec extensions): `setDevicePosture`; Not audited |
| `POST /session/:sessionId/element` | L | B (W3C): `findElement`; native lookup; attached Safari CSS; [baseline](COMPATIBILITY.md), [catalog e2e](tests/e2e/uikit-catalog.mjs#L27-L79), [inspector e2e](tests/e2e/web-inspector.mjs#L125-L135) |
| `POST /session/:sessionId/element/:elementId/clear` | L | B (W3C): `clear`; native alert text field; [baseline](COMPATIBILITY.md), [catalog e2e](tests/e2e/uikit-catalog.mjs#L44-L102), [inspector e2e](tests/e2e/web-inspector.mjs#L127-L134) |
| `POST /session/:sessionId/element/:elementId/click` | L | B (W3C): `click`; native UIKitCatalog button; [baseline](COMPATIBILITY.md), [catalog e2e](tests/e2e/uikit-catalog.mjs#L44-L102), [inspector e2e](tests/e2e/web-inspector.mjs#L127-L134) |
| `POST /session/:sessionId/element/:elementId/element` | U | B (W3C): `findElementFromElement`; [scoped-search rejection](src/index.ts#L220-L245), [base dispatch](https://github.com/appium/appium/blob/19b5d082d57bad563511d5120ef7fd8da63788b3/packages/base-driver/lib/basedriver/commands/find.ts) |
| `POST /session/:sessionId/element/:elementId/elements` | U | B (W3C): `findElementsFromElement`; [scoped-search rejection](src/index.ts#L220-L245), [base dispatch](https://github.com/appium/appium/blob/19b5d082d57bad563511d5120ef7fd8da63788b3/packages/base-driver/lib/basedriver/commands/find.ts) |
| `POST /session/:sessionId/element/:elementId/submit` | ? | X: `submit`; D: `submit`; Not audited |
| `POST /session/:sessionId/element/:elementId/value` | L | B (W3C): `setValue`; native alert text field; [baseline](COMPATIBILITY.md), [catalog e2e](tests/e2e/uikit-catalog.mjs#L44-L102), [inspector e2e](tests/e2e/web-inspector.mjs#L127-L134) |
| `POST /session/:sessionId/elements` | L | B (W3C): `findElements`; native class list; attached Safari CSS list; [baseline](COMPATIBILITY.md), [catalog e2e](tests/e2e/uikit-catalog.mjs#L27-L79), [inspector e2e](tests/e2e/web-inspector.mjs#L125-L135) |
| `POST /session/:sessionId/execute/async` | ? | B (W3C): `executeAsync`; Not audited |
| `POST /session/:sessionId/execute/sync` | ? | B (W3C): `execute`; Not audited |
| `POST /session/:sessionId/fedcm/canceldialog` | ? | B (spec extensions): `fedCMCancelDialog`; Not audited |
| `POST /session/:sessionId/fedcm/clickdialogbutton` | ? | B (spec extensions): `fedCMClickDialogButton`; Not audited |
| `POST /session/:sessionId/fedcm/resetcooldown` | ? | B (spec extensions): `fedCMResetCooldown`; Not audited |
| `POST /session/:sessionId/fedcm/selectaccount` | ? | B (spec extensions): `fedCMSelectAccount`; Not audited |
| `POST /session/:sessionId/fedcm/setdelayenabled` | ? | B (spec extensions): `fedCMSetDelayEnabled`; Not audited |
| `POST /session/:sessionId/forward` | ? | B (W3C): `forward`; Not audited |
| `POST /session/:sessionId/frame` | ? | B (W3C): `setFrame`; Not audited |
| `POST /session/:sessionId/frame/parent` | ? | B (W3C): `switchToParentFrame`; Not audited |
| `POST /session/:sessionId/keys` | ? | X: `keys`; D: `keys`; Not audited |
| `POST /session/:sessionId/location` | ? | X: `setGeoLocation`; D: `setGeoLocation`; Not audited |
| `POST /session/:sessionId/log` | ? | X: `getLog`; Not audited |
| `POST /session/:sessionId/orientation` | ? | B (JSONWP): `setOrientation`; Not audited |
| `POST /session/:sessionId/permissions` | ? | B (spec extensions): `setPermissions`; Not audited |
| `POST /session/:sessionId/pressuresource` | ? | B (spec extensions): `createVirtualPressureSource`; Not audited |
| `POST /session/:sessionId/pressuresource/:pressureSourceType` | ? | B (spec extensions): `updateVirtualPressureSource`; Not audited |
| `POST /session/:sessionId/print` | ? | B (W3C): `printPage`; Not audited |
| `POST /session/:sessionId/privacy` | ? | B (spec extensions): `setGlobalPrivacyControl`; Not audited |
| `POST /session/:sessionId/refresh` | ? | B (W3C): `refresh`; Not audited |
| `POST /session/:sessionId/reporting/generate_test_report` | ? | B (spec extensions): `generateTestReport`; Not audited |
| `POST /session/:sessionId/rotation` | ? | B (MJSONWP): `setRotation`; X: `setRotation`; Not audited |
| `POST /session/:sessionId/se/log` | ? | B (spec extensions): `getLog`; Not audited |
| `POST /session/:sessionId/secure-payment-confirmation/set-mode` | ? | B (spec extensions): `setSPCTransactionMode`; Not audited |
| `POST /session/:sessionId/sensor` | ? | B (spec extensions): `createVirtualSensor`; Not audited |
| `POST /session/:sessionId/sensor/:sensorType` | ? | B (spec extensions): `updateVirtualSensorReading`; Not audited |
| `POST /session/:sessionId/shadow/:shadowId/element` | ? | B (W3C): `findElementFromShadowRoot`; Not audited |
| `POST /session/:sessionId/shadow/:shadowId/elements` | ? | B (W3C): `findElementsFromShadowRoot`; Not audited |
| `POST /session/:sessionId/storageaccess` | ? | B (spec extensions): `setStorageAccess`; Not audited |
| `POST /session/:sessionId/timeouts` | ? | B (W3C): `timeouts`; Not audited |
| `POST /session/:sessionId/url` | L | B (W3C): `setUrl`; Safari HTTP(S) URL; [baseline](COMPATIBILITY.md), [Safari e2e](tests/e2e/safari-search.mjs#L16-L48) |
| `POST /session/:sessionId/webauthn/authenticator` | ? | B (spec extensions): `addVirtualAuthenticator`; Not audited |
| `POST /session/:sessionId/webauthn/authenticator/:authenticatorId/credential` | ? | B (spec extensions): `addAuthCredential`; Not audited |
| `POST /session/:sessionId/webauthn/authenticator/:authenticatorId/uv` | ? | B (spec extensions): `setUserAuthVerified`; Not audited |
| `POST /session/:sessionId/window` | ? | B (W3C): `setWindow`; Not audited |
| `POST /session/:sessionId/window/fullscreen` | ? | B (W3C): `fullScreenWindow`; Not audited |
| `POST /session/:sessionId/window/maximize` | ? | B (W3C): `maximizeWindow`; Not audited |
| `POST /session/:sessionId/window/minimize` | ? | B (W3C): `minimizeWindow`; Not audited |
| `POST /session/:sessionId/window/new` | ? | B (W3C): `createNewWindow`; Not audited |
| `POST /session/:sessionId/window/rect` | ? | B (W3C): `setWindowRect`; Not audited |

## XCUITest execute methods

Each static `executeMethodMap` key, with handler from [source](https://github.com/appium/appium-xcuitest-driver/blob/827b353ab884172e6a29f02116d51427c992ddcd/lib/execute-method-map.ts). The [execute documentation](https://github.com/appium/appium-xcuitest-driver/blob/827b353ab884172e6a29f02116d51427c992ddcd/docs/reference/execute-methods.md) is a cross-check; map entries are not HTTP endpoints and require execute dispatch. Even where a similarly named HTTP lifecycle operation is live, its `mobile:` counterpart is not thereby supported. All are unassessed individually.

| Identifier | Status | Evidence / qualification |
|---|---|---|
| `mobile: activateApp` | ? | `mobileActivateApp`; not audited |
| `mobile: activeAppInfo` | ? | `mobileGetActiveAppInfo`; not audited |
| `mobile: alert` | ? | `mobileHandleAlert`; not audited |
| `mobile: backgroundApp` | ? | `background`; not audited |
| `mobile: batteryInfo` | ? | `mobileGetBatteryInfo`; not audited |
| `mobile: calibrateWebToRealCoordinatesTranslation` | ? | `mobileCalibrateWebToRealCoordinatesTranslation`; not audited |
| `mobile: clearApp` | ? | `mobileClearApp`; not audited |
| `mobile: clearKeychains` | ? | `mobileClearKeychains`; not audited |
| `mobile: configureLocalization` | ? | `mobileConfigureLocalization`; not audited |
| `mobile: contentSize` | ? | `mobileGetContentSize`; not audited |
| `mobile: deepLink` | ? | `mobileDeepLink`; not audited |
| `mobile: deleteFile` | ? | `mobileDeleteFile`; not audited |
| `mobile: deleteFolder` | ? | `mobileDeleteFolder`; not audited |
| `mobile: deviceInfo` | ? | `mobileGetDeviceInfo`; not audited |
| `mobile: deviceScreenInfo` | ? | `getScreenInfo`; not audited |
| `mobile: disableConditionInducer` | ? | `disableConditionInducer`; not audited |
| `mobile: disableVoiceOver` | ? | `mobileDisableVoiceOver`; not audited |
| `mobile: doubleTap` | ? | `mobileDoubleTap`; not audited |
| `mobile: dragFromToForDuration` | ? | `mobileDragFromToForDuration`; not audited |
| `mobile: dragFromToWithVelocity` | ? | `mobileDragFromToWithVelocity`; not audited |
| `mobile: enableConditionInducer` | ? | `enableConditionInducer`; not audited |
| `mobile: enableVoiceOver` | ? | `mobileEnableVoiceOver`; not audited |
| `mobile: enrollBiometric` | ? | `mobileEnrollBiometric`; not audited |
| `mobile: expectNotification` | ? | `mobileExpectNotification`; not audited |
| `mobile: forcePress` | ? | `mobileForcePress`; not audited |
| `mobile: getAppStrings` | ? | `getStrings`; not audited |
| `mobile: getAppearance` | ? | `mobileGetAppearance`; not audited |
| `mobile: getClipboard` | ? | `getClipboard`; not audited |
| `mobile: getContexts` | ? | `mobileGetContexts`; not audited |
| `mobile: getDeviceTime` | ? | `mobileGetDeviceTime`; not audited |
| `mobile: getIncreaseContrast` | ? | `mobileGetIncreaseContrast`; not audited |
| `mobile: getMediaStreamCapabilities` | ? | `mobileGetMediaStreamCapabilities`; not audited |
| `mobile: getPasteboard` | ? | `mobileGetPasteboard`; not audited |
| `mobile: getPermission` | ? | `mobileGetPermission`; not audited |
| `mobile: getPressableButtons` | ? | `mobileGetPressableButtons`; not audited |
| `mobile: getSimulatedHingeAngle` | ? | `mobileGetSimulatedHingeAngle`; not audited |
| `mobile: getSimulatedLocation` | ? | `mobileGetSimulatedLocation`; not audited |
| `mobile: getXCTestScreenRecordingInfo` | ? | `mobileGetXctestScreenRecordingInfo`; not audited |
| `mobile: hideKeyboard` | ? | `mobileHideKeyboard`; not audited |
| `mobile: installApp` | ? | `mobileInstallApp`; not audited |
| `mobile: installCertificate` | ? | `mobileInstallCertificate`; not audited |
| `mobile: installXCTestBundle` | ? | `mobileInstallXCTestBundle`; not audited |
| `mobile: isAppInstalled` | ? | `mobileIsAppInstalled`; not audited |
| `mobile: isBiometricEnrolled` | ? | `mobileIsBiometricEnrolled`; not audited |
| `mobile: isKeyboardShown` | ? | `isKeyboardShown`; not audited |
| `mobile: isLocked` | ? | `isLocked`; not audited |
| `mobile: isVoiceOverEnabled` | ? | `mobileIsVoiceOverEnabled`; not audited |
| `mobile: keys` | ? | `mobileKeys`; not audited |
| `mobile: killApp` | ? | `mobileKillApp`; not audited |
| `mobile: launchApp` | ? | `mobileLaunchApp`; not audited |
| `mobile: listApps` | ? | `mobileListApps`; not audited |
| `mobile: listCertificates` | ? | `mobileListCertificates`; not audited |
| `mobile: listConditionInducers` | ? | `listConditionInducers`; not audited |
| `mobile: listDisplays` | ? | `mobileListDisplays`; not audited |
| `mobile: listXCTestBundles` | ? | `mobileListXCTestBundles`; not audited |
| `mobile: lock` | ? | `lock`; not audited |
| `mobile: performAccessibilityAudit` | ? | `mobilePerformAccessibilityAudit`; not audited |
| `mobile: performHandGesture` | ? | `mobilePerformHandGesture`; not audited |
| `mobile: performIndigoHidEvent` | ? | `mobilePerformIndigoHidEvent`; not audited |
| `mobile: performIoHidEvent` | ? | `mobilePerformIoHidEvent`; not audited |
| `mobile: pinch` | ? | `mobilePinch`; not audited |
| `mobile: pressButton` | ? | `mobilePressButton`; not audited |
| `mobile: pullFile` | ? | `mobilePullFile`; not audited |
| `mobile: pullFolder` | ? | `mobilePullFolder`; not audited |
| `mobile: pushFile` | ? | `mobilePushFile`; not audited |
| `mobile: pushNotification` | ? | `mobilePushNotification`; not audited |
| `mobile: queryAppState` | ? | `mobileQueryAppState`; not audited |
| `mobile: removeApp` | ? | `mobileRemoveApp`; not audited |
| `mobile: removeCertificate` | ? | `mobileRemoveCertificate`; not audited |
| `mobile: resetLocationService` | ? | `mobileResetLocationService`; not audited |
| `mobile: resetPermission` | ? | `mobileResetPermission`; not audited |
| `mobile: resetSimulatedLocation` | ? | `mobileResetSimulatedLocation`; not audited |
| `mobile: rotateDigitalCrown` | ? | `mobileRotateDigitalCrown`; not audited |
| `mobile: rotateElement` | ? | `mobileRotateElement`; not audited |
| `mobile: runXCTest` | ? | `mobileRunXCTest`; not audited |
| `mobile: scroll` | ? | `mobileScroll`; not audited |
| `mobile: scrollToElement` | ? | `mobileScrollToElement`; not audited |
| `mobile: selectPickerWheelValue` | ? | `mobileSelectPickerWheelValue`; not audited |
| `mobile: sendBiometricMatch` | ? | `mobileSendBiometricMatch`; not audited |
| `mobile: sendMemoryWarning` | ? | `mobileSendMemoryWarning`; not audited |
| `mobile: setAppearance` | ? | `mobileSetAppearance`; not audited |
| `mobile: setClipboard` | ? | `setClipboard`; not audited |
| `mobile: setContentSize` | ? | `mobileSetContentSize`; not audited |
| `mobile: setIncreaseContrast` | ? | `mobileSetIncreaseContrast`; not audited |
| `mobile: setPasteboard` | ? | `mobileSetPasteboard`; not audited |
| `mobile: setPermission` | ? | `mobileSetPermissions`; not audited |
| `mobile: setSimulatedHingeAngle` | ? | `mobileSetSimulatedHingeAngle`; not audited |
| `mobile: setSimulatedLocation` | ? | `mobileSetSimulatedLocation`; not audited |
| `mobile: shake` | ? | `mobileShake`; not audited |
| `mobile: simctl` | ? | `mobileSimctl`; not audited |
| `mobile: siriCommand` | ? | `mobileSiriCommand`; not audited |
| `mobile: source` | ? | `mobileGetSource`; not audited |
| `mobile: startAudioRecording` | ? | `startAudioRecording`; not audited |
| `mobile: startAutomationSession` | ? | `mobileStartAutomationSession`; not audited |
| `mobile: startLogsBroadcast` | ? | `mobileStartLogsBroadcast`; not audited |
| `mobile: startMediaStream` | ? | `mobileStartMediaStream`; not audited |
| `mobile: startNetworkMonitor` | ? | `mobileStartNetworkMonitor`; not audited |
| `mobile: startPerfRecord` | ? | `mobileStartPerfRecord`; not audited |
| `mobile: startScreenRecording` | ? | `mobileStartScreenRecording`; not audited |
| `mobile: startSystemMonitor` | ? | `mobileStartSystemMonitor`; not audited |
| `mobile: startXCTestScreenRecording` | ? | `mobileStartXctestScreenRecording`; not audited |
| `mobile: stopAudioRecording` | ? | `stopAudioRecording`; not audited |
| `mobile: stopAutomationSession` | ? | `mobileStopAutomationSession`; not audited |
| `mobile: stopLogsBroadcast` | ? | `mobileStopLogsBroadcast`; not audited |
| `mobile: stopMediaStream` | ? | `mobileStopMediaStream`; not audited |
| `mobile: stopNetworkMonitor` | ? | `mobileStopNetworkMonitor`; not audited |
| `mobile: stopPerfRecord` | ? | `mobileStopPerfRecord`; not audited |
| `mobile: stopScreenRecording` | ? | `mobileStopScreenRecording`; not audited |
| `mobile: stopSystemMonitor` | ? | `mobileStopSystemMonitor`; not audited |
| `mobile: stopXCTestScreenRecording` | ? | `mobileStopXctestScreenRecording`; not audited |
| `mobile: swipe` | ? | `mobileSwipe`; not audited |
| `mobile: tap` | ? | `mobileTap`; not audited |
| `mobile: tapWithNumberOfTaps` | ? | `mobileTapWithNumberOfTaps`; not audited |
| `mobile: terminateApp` | ? | `mobileTerminateApp`; not audited |
| `mobile: touchAndHold` | ? | `mobileTouchAndHold`; not audited |
| `mobile: twoFingerTap` | ? | `mobileTwoFingerTap`; not audited |
| `mobile: unlock` | ? | `unlock`; not audited |
| `mobile: updateSafariPreferences` | ? | `mobileUpdateSafariPreferences`; not audited |
| `mobile: viewportRect` | ? | `getViewportRect`; not audited |
| `mobile: viewportScreenshot` | ? | `getViewportScreenshot`; not audited |
| `mobile: voiceOverCurrentSpeech` | ? | `mobileVoiceOverCurrentSpeech`; not audited |
| `mobile: voiceOverMove` | ? | `mobileVoiceOverMove`; not audited |

Documentation headings without an exact map key: none. Map keys without an exact documentation heading: none. Documentation is not the authoritative dispatch map.

## Capabilities

Each first-column capability identifier in the pinned [XCUITest capabilities reference](https://github.com/appium/appium-xcuitest-driver/blob/827b353ab884172e6a29f02116d51427c992ddcd/docs/reference/capabilities.md). This is the documented XCUITest list, not an inventory of undocumented constraints. Acceptance does not imply semantics. Generic static capability sets and the target's own extensions are listed separately below.

| Identifier | Status | Evidence / qualification |
|---|---|---|
| `appium:absoluteWebLocations` | ? | Not individually audited |
| `appium:additionalWebviewBundleIds` | ? | Not individually audited |
| `appium:allowProvisioningDeviceRegistration` | ? | Not individually audited |
| `appium:app` | U | specified value rejected; [source](src/index.ts#L101-L107), [session e2e](tests/e2e/session-isolation.mjs#L27-L35) |
| `appium:appLaunchStateTimeoutSec` | ? | Not individually audited |
| `appium:appPushTimeout` | ? | Not individually audited |
| `appium:appTimeZone` | ? | Not individually audited |
| `appium:autoAcceptAlerts` | ? | Not individually audited |
| `appium:autoDismissAlerts` | ? | Not individually audited |
| `appium:autoFillPasswords` | ? | Not individually audited |
| `appium:autoLaunch` | ? | Not individually audited |
| `appium:autoWebview` | ? | Not individually audited |
| `appium:automationName` | L | Apm2xsm, not XCUITest; [baseline](COMPATIBILITY.md), [session e2e](tests/e2e/session-isolation.mjs#L11-L25) |
| `appium:bundleId` | L | installed app launch only; [baseline](COMPATIBILITY.md), [lifecycle e2e](tests/e2e/app-lifecycle.mjs#L12-L38) |
| `appium:calendarFormat` | ? | Not individually audited |
| `appium:clearSystemFiles` | ? | Not individually audited |
| `appium:commandTimeouts` | ? | Not individually audited |
| `appium:connectHardwareKeyboard` | ? | Not individually audited |
| `appium:customSSLCert` | ? | Not individually audited |
| `appium:derivedDataPath` | ? | Not individually audited |
| `appium:deviceName` | L | running x86sim name, not XCUITest selection; [baseline](COMPATIBILITY.md), [session e2e](tests/e2e/session-isolation.mjs#L11-L25) |
| `appium:disableAutomaticScreenshots` | ? | Not individually audited |
| `appium:enableAsyncExecuteFromHttps` | ? | Not individually audited |
| `appium:enablePerformanceLogging` | ? | Not individually audited |
| `appium:enforceAppInstall` | ? | Not individually audited |
| `appium:enforceFreshSimulatorCreation` | ? | Not individually audited |
| `appium:forceAppLaunch` | ? | Not individually audited |
| `appium:forceSimulatorSoftwareKeyboardPresence` | ? | Not individually audited |
| `appium:fullContextList` | ? | Not individually audited |
| `appium:fullReset` | U | true rejected; false/omitted does not implement reset; [source](src/index.ts#L101-L107), [baseline](COMPATIBILITY.md) |
| `appium:ignoredWebviewBundleIds` | ? | Not individually audited |
| `appium:includeDeviceCapsToSessionInfo` | ? | Not individually audited |
| `appium:includeSafariInWebviews` | ? | Not individually audited |
| `appium:initialDeeplinkUrl` | ? | Not individually audited |
| `appium:iosInstallPause` | ? | Not individually audited |
| `appium:iosSimulatorLogsPredicate` | ? | Not individually audited |
| `appium:iosSyslogFile` | ? | Not individually audited |
| `appium:isHeadless` | ? | Not individually audited |
| `appium:keepKeyChains` | ? | Not individually audited |
| `appium:keychainPassword` | ? | Not individually audited |
| `appium:keychainPath` | ? | Not individually audited |
| `appium:keychainsExcludePatterns` | ? | Not individually audited |
| `appium:language` | ? | Not individually audited |
| `appium:locale` | ? | Not individually audited |
| `appium:localizableStringsDir` | ? | Not individually audited |
| `appium:maxTypingFrequency` | ? | Not individually audited |
| `appium:mjpegScreenshotUrl` | ? | Not individually audited |
| `appium:mjpegServerPort` | ? | Not individually audited |
| `appium:nativeWebTap` | ? | Not individually audited |
| `appium:nativeWebTapStrict` | ? | Not individually audited |
| `appium:newCommandTimeout` | ? | Not individually audited |
| `appium:noReset` | U | true rejected; false/omitted does not implement reset; [source](src/index.ts#L101-L107), [baseline](COMPATIBILITY.md) |
| `appium:orientation` | ? | Not individually audited |
| `appium:otherApps` | ? | Not individually audited |
| `appium:permissions` | ? | Not individually audited |
| `appium:platformVersion` | ? | Not individually audited |
| `appium:prebuildWDA` | ? | Not individually audited |
| `appium:prebuiltWDAPath` | ? | Not individually audited |
| `appium:printPageSourceOnFindFailure` | ? | Not individually audited |
| `appium:processArguments` | ? | Not individually audited |
| `appium:reduceMotion` | ? | Not individually audited |
| `appium:reduceTransparency` | ? | Not individually audited |
| `appium:resetLocationService` | ? | Not individually audited |
| `appium:resetOnSessionStartOnly` | ? | Not individually audited |
| `appium:resultBundlePath` | ? | Not individually audited |
| `appium:resultBundleVersion` | ? | Not individually audited |
| `appium:safariAllowPopups` | ? | Not individually audited |
| `appium:safariGarbageCollect` | ? | Not individually audited |
| `appium:safariGlobalPreferences` | ? | Not individually audited |
| `appium:safariIgnoreFraudWarning` | ? | Not individually audited |
| `appium:safariIgnoreWebHostnames` | ? | Not individually audited |
| `appium:safariInitialUrl` | ? | Not individually audited |
| `appium:safariLogAllCommunication` | ? | Not individually audited |
| `appium:safariLogAllCommunicationHexDump` | ? | Not individually audited |
| `appium:safariOpenLinksInBackground` | ? | Not individually audited |
| `appium:safariWebInspectorMaxFrameLength` | ? | Not individually audited |
| `appium:scaleFactor` | ? | Not individually audited |
| `appium:screenshotQuality` | ? | Not individually audited |
| `appium:sendKeyStrategy` | ? | Not individually audited |
| `appium:shouldTerminateApp` | ? | Not individually audited |
| `appium:shouldUseSingletonTestManager` | ? | Not individually audited |
| `appium:showIOSLog` | ? | Not individually audited |
| `appium:showSafariConsoleLog` | ? | Not individually audited |
| `appium:showSafariNetworkLog` | ? | Not individually audited |
| `appium:showXcodeLog` | ? | Not individually audited |
| `appium:shutdownOtherSimulators` | ? | Not individually audited |
| `appium:simulatorDevicesSetPath` | ? | Not individually audited |
| `appium:simulatorLogLevel` | ? | Not individually audited |
| `appium:simulatorPasteboardAutomaticSync` | ? | Not individually audited |
| `appium:simulatorStartupTimeout` | ? | Not individually audited |
| `appium:simulatorTracePointer` | ? | Not individually audited |
| `appium:simulatorWindowCenter` | ? | Not individually audited |
| `appium:skipLogCapture` | ? | Not individually audited |
| `appium:skipSyncUiDialogTranslation` | ? | Not individually audited |
| `appium:skipTriggerInputEventAfterSendkeys` | ? | Not individually audited |
| `appium:udid` | ? | Not individually audited |
| `appium:updatedWDABundleId` | ? | Not individually audited |
| `appium:updatedWDABundleIdSuffix` | ? | Not individually audited |
| `appium:useJSONSource` | ? | Not individually audited |
| `appium:useNativeCachingStrategy` | ? | Not individually audited |
| `appium:useNewWDA` | ? | Not individually audited |
| `appium:usePrebuiltWDA` | ? | Not individually audited |
| `appium:usePreinstalledWDA` | ? | Not individually audited |
| `appium:useXctestrunFile` | ? | Not individually audited |
| `appium:waitForIdleTimeout` | ? | Not individually audited |
| `appium:wdaBaseUrl` | ? | Not individually audited |
| `appium:wdaBindingIP` | ? | Not individually audited |
| `appium:wdaConnectionTimeout` | ? | Not individually audited |
| `appium:wdaEventloopIdleDelay` | ? | Not individually audited |
| `appium:wdaLaunchTimeout` | ? | Not individually audited |
| `appium:wdaLocalPort` | ? | Not individually audited |
| `appium:wdaRemotePort` | ? | Not individually audited |
| `appium:wdaStartupRetries` | ? | Not individually audited |
| `appium:wdaStartupRetryInterval` | ? | Not individually audited |
| `appium:webDriverAgentUrl` | ? | Not individually audited |
| `appium:webviewAtomWaitTimeout` | ? | Not individually audited |
| `appium:webviewConnectRetries` | ? | Not individually audited |
| `appium:webviewConnectTimeout` | ? | Not individually audited |
| `appium:xcodeConfigFile` | ? | Not individually audited |
| `appium:xcodeOrgId` | ? | Not individually audited |
| `appium:xcodeSigningId` | ? | Not individually audited |
| `browserName` | ? | Not individually audited |
| `pageLoadStrategy` | ? | Not individually audited |
| `platformName` | L | iOS baseline; [baseline](COMPATIBILITY.md), [session e2e](tests/e2e/session-isolation.mjs#L11-L25) |

### Additional generic capability identifiers

The union of locked BaseDriver [STANDARD_CAPS](https://github.com/appium/appium/blob/19b5d082d57bad563511d5120ef7fd8da63788b3/packages/base-driver/lib/basedriver/capabilities.ts) and locked @appium/types 3.0.0 [BASE_DESIRED_CAP_CONSTRAINTS](https://github.com/appium/appium/blob/19b5d082d57bad563511d5120ef7fd8da63788b3/packages/types/lib/constraints.ts), plus `appium:options`. Names already in the XCUITest list above are not duplicated. This is not a complete list of dynamically accepted vendor capabilities; constraint registration is not behavior.

| Identifier | Status | Evidence / qualification |
|---|---|---|
| `acceptInsecureCerts` | ? | Static identifier; not individually audited |
| `appium:options` | ? | Static identifier; not individually audited |
| `browserVersion` | ? | Static identifier; not individually audited |
| `proxy` | ? | Static identifier; not individually audited |
| `setWindowRect` | ? | Static identifier; not individually audited |
| `strictFileInteractability` | ? | Static identifier; not individually audited |
| `timeouts` | ? | Static identifier; not individually audited |
| `unhandledPromptBehavior` | ? | Static identifier; not individually audited |
| `userAgent` | ? | Static identifier; not individually audited |
| `webSocketUrl` | ? | Static identifier; not individually audited |

### Target-only extensions

| Identifier | Status | Evidence / qualification |
|---|---|---|
| `appium:x86simExecutable` | P | local executable path; [source](src/index.ts#L115-L123), [unit tests](tests/unit/driver.test.ts#L411-L413); successful nondefault override not audited |
| `appium:x86simTimeoutMs` | P | positive integer CLI timeout; [source](src/index.ts#L115-L123); live override not audited |
| `appium:x86simWebInspector` | L | opt-in Safari discovery/bridge; [baseline](COMPATIBILITY.md), [inspector e2e](tests/e2e/web-inspector.mjs#L102-L135) |

## Locator strategies

Each native strategy heading from the [XCUITest locator reference](https://github.com/appium/appium-xcuitest-driver/blob/827b353ab884172e6a29f02116d51427c992ddcd/docs/reference/locator-strategies.md), plus the target's Safari CSS strategy. Scoped element searches are separately rejected; see HTTP rows.

| Identifier | Status | Evidence / qualification |
|---|---|---|
| `Class Name` | L | only TextField and Button approximations; [baseline](COMPATIBILITY.md), [catalog e2e](tests/e2e/uikit-catalog.mjs#L27-L79), [inspector e2e](tests/e2e/web-inspector.mjs#L125-L135) |
| `Name` | U | [driver source](src/index.ts#L220-L251), [baseline](COMPATIBILITY.md) |
| `Id` | U | [driver source](src/index.ts#L220-L251), [baseline](COMPATIBILITY.md) |
| `Accessibility Id` | L | snapshot ID or label exact match; [baseline](COMPATIBILITY.md), [catalog e2e](tests/e2e/uikit-catalog.mjs#L27-L79), [inspector e2e](tests/e2e/web-inspector.mjs#L125-L135) |
| `Predicate String` | U | [driver source](src/index.ts#L220-L251), [baseline](COMPATIBILITY.md) |
| `Class Chain` | U | [driver source](src/index.ts#L220-L251), [baseline](COMPATIBILITY.md) |
| `XPath` | U | [driver source](src/index.ts#L220-L251), [baseline](COMPATIBILITY.md) |
| `CSS selector` (Safari web) | L | attached Safari only; [baseline](COMPATIBILITY.md), [inspector e2e](tests/e2e/web-inspector.mjs#L102-L135) |

## Settings

Each heading in the [XCUITest settings reference](https://github.com/appium/appium-xcuitest-driver/blob/827b353ab884172e6a29f02116d51427c992ddcd/docs/reference/settings.md). This is the documented settings list, not a claim that the generic Settings API honors an XCUITest setting.

| Identifier | Status | Evidence / qualification |
|---|---|---|
| `acceptAlertButtonSelector` | ? | Not individually audited |
| `accessibilityDeadline` | ? | Not individually audited |
| `activeAppDetectionPoint` | ? | Not individually audited |
| `animationCoolOffTimeout` | ? | Not individually audited |
| `autoClickAlertSelector` | ? | Not individually audited |
| `boundElementsByIndex` | ? | Not individually audited |
| `currentDisplayId` | ? | Not individually audited |
| `defaultActiveApplication` | ? | Not individually audited |
| `dismissAlertButtonSelector` | ? | Not individually audited |
| `elementResponseAttributes` | ? | Not individually audited |
| `enforceCustomSnapshots` | ? | Not individually audited |
| `includeCustomActionsInPageSource` | ? | Not individually audited |
| `includeHittableInPageSource` | ? | Not individually audited |
| `includeMinMaxValueInPageSource` | ? | Not individually audited |
| `includeNativeAccessibilityElementInPageSource` | ? | Not individually audited |
| `keyboardAutocorrection` | ? | Not individually audited |
| `keyboardPrediction` | ? | Not individually audited |
| `keyboardWaitTimeout` | ? | Not individually audited |
| `limitXPathContextScope` | ? | Not individually audited |
| `maxTypingFrequency` | ? | Not individually audited |
| `mjpegFixOrientation` | ? | Not individually audited |
| `mjpegServerFramerate` | ? | Not individually audited |
| `mjpegServerScreenshotQuality` | ? | Not individually audited |
| `mjpegScalingFactor` | ? | Not individually audited |
| `nativeWebTap` | ? | Not individually audited |
| `nativeWebTapStrict` | ? | Not individually audited |
| `pageSourceExcludedAttributes` | ? | Not individually audited |
| `reduceMotion` | ? | Not individually audited |
| `respectSystemAlerts` | ? | Not individually audited |
| `screenshotOrientation` | ? | Not individually audited |
| `screenshotQuality` | ? | Not individually audited |
| `shouldUseCompactResponses` | ? | Not individually audited |
| `skipDocumentsContainerCheck` | ? | Not individually audited |
| `snapshotMaxChildren` | ? | Not individually audited |
| `snapshotMaxDepth` | ? | Not individually audited |
| `useClearTextShortcut` | ? | Not individually audited |
| `useFirstMatch` | ? | Not individually audited |
| `useJSONSource` | ? | Not individually audited |
| `waitForIdleTimeout` | ? | Not individually audited |
| `webInspectorSettings` | ? | Not individually audited |
| `webScreenshotMode` | ? | Not individually audited |

## Native element attributes

Each heading in the [XCUITest element attributes reference](https://github.com/appium/appium-xcuitest-driver/blob/827b353ab884172e6a29f02116d51427c992ddcd/docs/reference/element-attributes.md). Status concerns `getAttribute`, not similarly named dedicated WebDriver endpoints; the latter have their own HTTP rows.

| Identifier | Status | Evidence / qualification |
|---|---|---|
| `type` | U | non-value name rejected; [source](src/index.ts#L328-L330) |
| `name` | U | non-value name rejected; [source](src/index.ts#L328-L330) |
| `value` | L | snapshot value only; [baseline](COMPATIBILITY.md), [catalog e2e](tests/e2e/uikit-catalog.mjs#L44-L102), [inspector e2e](tests/e2e/web-inspector.mjs#L127-L134) |
| `placeholderValue` | U | non-value name rejected; [source](src/index.ts#L328-L330) |
| `minValue` | U | non-value name rejected; [source](src/index.ts#L328-L330) |
| `maxValue` | U | non-value name rejected; [source](src/index.ts#L328-L330) |
| `enabled` | U | non-value name rejected; [source](src/index.ts#L328-L330) |
| `selected` | U | non-value name rejected; [source](src/index.ts#L328-L330) |
| `focused` | U | non-value name rejected; [source](src/index.ts#L328-L330) |
| `hittable` | U | non-value name rejected; [source](src/index.ts#L328-L330) |
| `accessible` | U | non-value name rejected; [source](src/index.ts#L328-L330) |
| `nativeAccessibilityElement` | U | non-value name rejected; [source](src/index.ts#L328-L330) |
| `index` | U | non-value name rejected; [source](src/index.ts#L328-L330) |
| `rect` | U | non-value name rejected; [source](src/index.ts#L328-L330) |
| `traits` | U | non-value name rejected; [source](src/index.ts#L328-L330) |
| `customActions` | U | non-value name rejected; [source](src/index.ts#L328-L330) |

## BiDi command identifiers

Each command from locked BaseDriver [BIDI_COMMANDS](https://github.com/appium/appium/blob/19b5d082d57bad563511d5120ef7fd8da63788b3/packages/base-driver/lib/protocol/bidi-commands/index.ts); this is its static generic protocol map, not an XCUITest-specific completeness claim. [Baseline](COMPATIBILITY.md) says there is no target BiDi support; individual commands remain unassessed rather than inferring dispatch from their registration. Generic BaseDriver events and dynamic/plugin commands are not enumerated here; the separate XCUITest documentation surface follows.

| Identifier | Status | Evidence / qualification |
|---|---|---|
| `session.status` | ? | `bidiStatus`; not individually audited |
| `session.new` | ? | `bidiSessionNew`; not individually audited |
| `session.end` | ? | `bidiSessionEnd`; not individually audited |
| `session.subscribe` | ? | `bidiSubscribe`; not individually audited |
| `session.unsubscribe` | ? | `bidiUnsubscribe`; not individually audited |
| `browser.close` | ? | `bidiBrowserClose`; not individually audited |
| `browser.createUserContext` | ? | `bidiBrowserCreateUserContext`; not individually audited |
| `browser.getClientWindows` | ? | `bidiBrowserGetClientWindows`; not individually audited |
| `browser.getUserContexts` | ? | `bidiBrowserGetUserContexts`; not individually audited |
| `browser.removeUserContext` | ? | `bidiBrowserRemoveUserContext`; not individually audited |
| `browser.setClientWindowState` | ? | `bidiBrowserSetClientWindowState`; not individually audited |
| `browser.setDownloadBehavior` | ? | `bidiBrowserSetDownloadBehavior`; not individually audited |
| `browsingContext.activate` | ? | `bidiBrowsingContextActivate`; not individually audited |
| `browsingContext.captureScreenshot` | ? | `bidiBrowsingContextCaptureScreenshot`; not individually audited |
| `browsingContext.close` | ? | `bidiBrowsingContextClose`; not individually audited |
| `browsingContext.create` | ? | `bidiBrowsingContextCreate`; not individually audited |
| `browsingContext.getTree` | ? | `bidiBrowsingContextGetTree`; not individually audited |
| `browsingContext.handleUserPrompt` | ? | `bidiBrowsingContextHandleUserPrompt`; not individually audited |
| `browsingContext.locateNodes` | ? | `bidiBrowsingContextLocateNodes`; not individually audited |
| `browsingContext.navigate` | ? | `bidiNavigate`; not individually audited |
| `browsingContext.print` | ? | `bidiBrowsingContextPrint`; not individually audited |
| `browsingContext.reload` | ? | `bidiBrowsingContextReload`; not individually audited |
| `browsingContext.setBypassCSP` | ? | `bidiBrowsingContextSetBypassCSP`; not individually audited |
| `browsingContext.setViewport` | ? | `bidiBrowsingContextSetViewport`; not individually audited |
| `browsingContext.startScreencast` | ? | `bidiBrowsingContextStartScreencast`; not individually audited |
| `browsingContext.stopScreencast` | ? | `bidiBrowsingContextStopScreencast`; not individually audited |
| `browsingContext.traverseHistory` | ? | `bidiBrowsingContextTraverseHistory`; not individually audited |
| `emulation.setForcedColorsModeThemeOverride` | ? | `bidiEmulationSetForcedColorsModeThemeOverride`; not individually audited |
| `emulation.setGeolocationOverride` | ? | `bidiEmulationSetGeolocationOverride`; not individually audited |
| `emulation.setLocaleOverride` | ? | `bidiEmulationSetLocaleOverride`; not individually audited |
| `emulation.setMediaFeaturesOverride` | ? | `bidiEmulationSetMediaFeaturesOverride`; not individually audited |
| `emulation.setNetworkConditions` | ? | `bidiEmulationSetNetworkConditions`; not individually audited |
| `emulation.setScreenSettingsOverride` | ? | `bidiEmulationSetScreenSettingsOverride`; not individually audited |
| `emulation.setScreenOrientationOverride` | ? | `bidiEmulationSetScreenOrientationOverride`; not individually audited |
| `emulation.setUserAgentOverride` | ? | `bidiEmulationSetUserAgentOverride`; not individually audited |
| `emulation.setViewportMetaOverride` | ? | `bidiEmulationSetViewportMetaOverride`; not individually audited |
| `emulation.setScriptingEnabled` | ? | `bidiEmulationSetScriptingEnabled`; not individually audited |
| `emulation.setScrollbarTypeOverride` | ? | `bidiEmulationSetScrollbarTypeOverride`; not individually audited |
| `emulation.setTimezoneOverride` | ? | `bidiEmulationSetTimezoneOverride`; not individually audited |
| `emulation.setTouchOverride` | ? | `bidiEmulationSetTouchOverride`; not individually audited |
| `network.addDataCollector` | ? | `bidiNetworkAddDataCollector`; not individually audited |
| `network.addIntercept` | ? | `bidiNetworkAddIntercept`; not individually audited |
| `network.continueRequest` | ? | `bidiNetworkContinueRequest`; not individually audited |
| `network.continueResponse` | ? | `bidiNetworkContinueResponse`; not individually audited |
| `network.continueWithAuth` | ? | `bidiNetworkContinueWithAuth`; not individually audited |
| `network.disownData` | ? | `bidiNetworkDisownData`; not individually audited |
| `network.failRequest` | ? | `bidiNetworkFailRequest`; not individually audited |
| `network.getData` | ? | `bidiNetworkGetData`; not individually audited |
| `network.provideResponse` | ? | `bidiNetworkProvideResponse`; not individually audited |
| `network.removeDataCollector` | ? | `bidiNetworkRemoveDataCollector`; not individually audited |
| `network.removeIntercept` | ? | `bidiNetworkRemoveIntercept`; not individually audited |
| `network.setCacheBehavior` | ? | `bidiNetworkSetCacheBehavior`; not individually audited |
| `network.setExtraHeaders` | ? | `bidiNetworkSetExtraHeaders`; not individually audited |
| `script.addPreloadScript` | ? | `bidiScriptAddPreloadScript`; not individually audited |
| `script.callFunction` | ? | `bidiScriptCallFunction`; not individually audited |
| `script.disown` | ? | `bidiScriptDisown`; not individually audited |
| `script.evaluate` | ? | `bidiScriptEvaluate`; not individually audited |
| `script.getRealms` | ? | `bidiScriptGetRealms`; not individually audited |
| `script.removePreloadScript` | ? | `bidiScriptRemovePreloadScript`; not individually audited |
| `storage.getCookies` | ? | `bidiStorageGetCookies`; not individually audited |
| `storage.setCookie` | ? | `bidiStorageSetCookie`; not individually audited |
| `storage.deleteCookies` | ? | `bidiStorageDeleteCookies`; not individually audited |
| `input.performActions` | ? | `bidiInputPerformActions`; not individually audited |
| `input.releaseActions` | ? | `bidiInputReleaseActions`; not individually audited |
| `input.setFiles` | ? | `bidiInputSetFiles`; not individually audited |
| `webExtension.install` | ? | `bidiWebExtensionInstall`; not individually audited |
| `webExtension.uninstall` | ? | `bidiWebExtensionUninstall`; not individually audited |

## XCUITest BiDi documented events

The [pinned XCUITest BiDi reference](https://github.com/appium/appium-xcuitest-driver/blob/827b353ab884172e6a29f02116d51427c992ddcd/docs/reference/bidi.md) has an Events section and no separate Commands section. Rows are the level-three event headings whose CDDL `method` matches; `?` means not individually audited on apm2xsm, not that upstream event behavior is available. The CDDL declaration spells `log.entryAded` once; its heading and wire `method` are `log.entryAdded`, which is the identifier catalogued here. These are event IDs, separate from the generic BaseDriver command map above.

| Identifier | Status | Evidence / qualification |
|---|---|---|
| `log.entryAdded` | ? | [upstream BiDi reference](https://github.com/appium/appium-xcuitest-driver/blob/827b353ab884172e6a29f02116d51427c992ddcd/docs/reference/bidi.md); not individually audited |
| `appium:xcuitest.contextUpdated` | ? | [upstream BiDi reference](https://github.com/appium/appium-xcuitest-driver/blob/827b353ab884172e6a29f02116d51427c992ddcd/docs/reference/bidi.md); not individually audited |
| `appium:mediaStream.started` | ? | [upstream BiDi reference](https://github.com/appium/appium-xcuitest-driver/blob/827b353ab884172e6a29f02116d51427c992ddcd/docs/reference/bidi.md); not individually audited |
| `appium:mediaStream.units` | ? | [upstream BiDi reference](https://github.com/appium/appium-xcuitest-driver/blob/827b353ab884172e6a29f02116d51427c992ddcd/docs/reference/bidi.md); not individually audited |
| `appium:mediaStream.formatChanged` | ? | [upstream BiDi reference](https://github.com/appium/appium-xcuitest-driver/blob/827b353ab884172e6a29f02116d51427c992ddcd/docs/reference/bidi.md); not individually audited |
| `appium:mediaStream.ended` | ? | [upstream BiDi reference](https://github.com/appium/appium-xcuitest-driver/blob/827b353ab884172e6a29f02116d51427c992ddcd/docs/reference/bidi.md); not individually audited |
| `appium:xcuitest.networkMonitor` | ? | [upstream BiDi reference](https://github.com/appium/appium-xcuitest-driver/blob/827b353ab884172e6a29f02116d51427c992ddcd/docs/reference/bidi.md); not individually audited |
| `appium:xcuitest.systemMonitor` | ? | [upstream BiDi reference](https://github.com/appium/appium-xcuitest-driver/blob/827b353ab884172e6a29f02116d51427c992ddcd/docs/reference/bidi.md); not individually audited |

### Documented log entry types

These are six `log.entryAdded` payload type values, not six additional event methods. They are individually unassessed; they are counted separately from event IDs.

| Identifier | Status | Evidence / qualification |
|---|---|---|
| `log.entryAdded / type=crashlog` | ? | [upstream BiDi reference](https://github.com/appium/appium-xcuitest-driver/blob/827b353ab884172e6a29f02116d51427c992ddcd/docs/reference/bidi.md); not individually audited |
| `log.entryAdded / type=syslog` | ? | [upstream BiDi reference](https://github.com/appium/appium-xcuitest-driver/blob/827b353ab884172e6a29f02116d51427c992ddcd/docs/reference/bidi.md); not individually audited |
| `log.entryAdded / type=safariConsole` | ? | [upstream BiDi reference](https://github.com/appium/appium-xcuitest-driver/blob/827b353ab884172e6a29f02116d51427c992ddcd/docs/reference/bidi.md); not individually audited |
| `log.entryAdded / type=safariNetwork` | ? | [upstream BiDi reference](https://github.com/appium/appium-xcuitest-driver/blob/827b353ab884172e6a29f02116d51427c992ddcd/docs/reference/bidi.md); not individually audited |
| `log.entryAdded / type=performance` | ? | [upstream BiDi reference](https://github.com/appium/appium-xcuitest-driver/blob/827b353ab884172e6a29f02116d51427c992ddcd/docs/reference/bidi.md); not individually audited |
| `log.entryAdded / type=server` | ? | [upstream BiDi reference](https://github.com/appium/appium-xcuitest-driver/blob/827b353ab884172e6a29f02116d51427c992ddcd/docs/reference/bidi.md); not individually audited |

### Related existing operations and capabilities

The BiDi page explicitly names the following execute methods and capabilities. Each is `?` in its existing catalog row; these links are cross-references, not new BiDi command IDs or additional counted rows. The page does not itself specify a named BiDi command beyond these execute-method references; subscription is described in prose, not as a new XCUITest command.

- `mobile: startMediaStream` — ? — [execute-method catalog](#xcuitest-execute-methods)
- `mobile: startNetworkMonitor` — ? — [execute-method catalog](#xcuitest-execute-methods)
- `mobile: startSystemMonitor` — ? — [execute-method catalog](#xcuitest-execute-methods)
- `mobile: stopMediaStream` — ? — [execute-method catalog](#xcuitest-execute-methods)
- `mobile: stopNetworkMonitor` — ? — [execute-method catalog](#xcuitest-execute-methods)
- `mobile: stopSystemMonitor` — ? — [execute-method catalog](#xcuitest-execute-methods)
- `appium:enablePerformanceLogging` — ? — [capability catalog](#capabilities)
- `appium:showSafariConsoleLog` — ? — [capability catalog](#capabilities)
- `appium:showSafariNetworkLog` — ? — [capability catalog](#capabilities)
- `appium:skipLogCapture` — ? — [capability catalog](#capabilities)
- `webSocketUrl` — ? — [capability catalog](#capabilities)

Extraction is limited to level-three headings under `Events` checked against their literal CDDL `method`, explicitly linked `mobile:` execute methods, linked capability names plus `webSocketUrl`, and the documented top-level log type list. It does not enumerate generic BaseDriver events, wildcard/module subscriptions, arbitrary plugin or dynamically registered methods, nested CDDL payload fields and variants (including network addresses and device-dependent system-monitor attributes), dynamic context names, or events found only in code or other upstream documents. The documented `server` log type is not a capability; its security flag is not an event or command. No exhaustive BiDi compatibility claim follows from these rows.


## Counts and regeneration

Counts are catalog rows, not a feature-coverage percentage, compatibility score, or count of independent tests: aliases, different surface kinds and repeated underlying behavior are not comparable. Overlap HTTP registrations are counted once. Status totals include target-only and generic surface rows separately as shown. Run `node generate-compatibility-inventory.cjs` from the repository root with Node compatible with package.json (this audit used Node 22.24.0), installed dependencies matching package-lock.json, and a working GitHub CLI with access to the public GitHub API. It reads the nine remote sources in the manifest, local package metadata/compiled maps and the lockfile; it writes only this document. It does not run tests, touch a device, contact any other network source, or install dependencies. Generation aborts on dependency version mismatch, missing literal handlers or unsupported map-property syntax. Output is deterministic for identical pinned remote contents, installed package contents and generator; review baseline evidence separately when it changes.

| Section | Rows | L | P | U | ? |
|---|---:|---:|---:|---:|---:|
| HTTP | 154 | 24 | 0 | 2 | 128 |
| mobile | 122 | 0 | 0 | 0 | 122 |
| capabilities | 124 | 4 | 0 | 3 | 117 |
| generic caps | 10 | 0 | 0 | 0 | 10 |
| target caps | 3 | 1 | 2 | 0 | 0 |
| locators | 8 | 3 | 0 | 5 | 0 |
| settings | 41 | 0 | 0 | 0 | 41 |
| attributes | 16 | 1 | 0 | 15 | 0 |
| BiDi | 67 | 0 | 0 | 0 | 67 |
| XCUITest BiDi events | 8 | 0 | 0 | 0 | 8 |
| XCUITest BiDi log types | 6 | 0 | 0 | 0 | 6 |

HTTP composition: 131 base-map entries, 30 XCUITest-map entries, 7 B/X overlaps; 22 HTTP documentation entries, 0 documented-only. Capabilities extraction: 124 source rows, 124 unique IDs. Execute documentation headings: 122; static map keys: 122.

Effective BaseDriver HTTP families (each row belongs to its winning assembled map): W3C 62; JSONWP 2; MJSONWP 5; Appium 11; Appium device 17; spec extensions 34. These are subsets of the HTTP total, not additional operations.

BiDi static modules: session 5; browser 7; browsingContext 15; emulation 13; network 13; script 6; storage 3; input 3; webExtension 2.
XCUITest BiDi reference: 8 event methods, 6 log payload type values, 6 already-catalogued execute-method references, 5 already-catalogued capability references.
