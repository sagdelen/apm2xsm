# Versioned compatibility inventory

Baseline date: 2026-12-15. Target: repository commit `38c656d3c85b82e3ea6483abada84397affeeb1e`, plus any subsequently changed working tree; verify with `git status --short`. Reference: [XCUITest 13.9.3](https://github.com/appium/appium-xcuitest-driver/blob/827b353ab884172e6a29f02116d51427c992ddcd) commit `827b353ab884172e6a29f02116d51427c992ddcd`; locked [@appium/base-driver 11.0.2](https://github.com/appium/appium/blob/19b5d082d57bad563511d5120ef7fd8da63788b3/packages/base-driver/lib/protocol) package gitHead `19b5d082d57bad563511d5120ef7fd8da63788b3` (see [package-lock](package-lock.json)). Appium 4.0.2 is a development dependency, not a guarantee of other installations.

## Reading the inventory

* **L** = partial implementation with a *reported live* case, not full compatibility. The linked [baseline](COMPATIBILITY.md) reports results on Linux/WSL2, x86sim 0.12.8 and iOS 27.2; individual linked e2e files describe probes, not independent evidence that they ran here. No reference macOS comparison has been run. This inventory does not rerun tests.
* **P** = partial implementation evidenced by source or unit tests, without a specific reported live case here. Unit tests use mocks and do not demonstrate simulator behavior.
* **U** = explicitly rejected/unimplemented for the stated condition; the linked source/baseline is the evidence. It does not assert all possible behavior is absent.
* **?** = unknown/not individually audited; includes inherited generic implementations and mere route/handler registration. No inference of support or lack of support.

Evidence links apply to the particular operation's reported case only. Unit tests such as [driver.test.ts](tests/unit/driver.test.ts), [inspector-page.test.ts](tests/unit/inspector-page.test.ts), and [web-inspector.test.ts](tests/unit/web-inspector.test.ts) mock backends and are not live evidence. The code [driver](src/index.ts) is implementation evidence, not proof of interoperability. Reproduction and specific observed limitations are in [COMPATIBILITY.md](COMPATIBILITY.md).

Scope is the static maps and reference pages linked per section, not all WebDriver standards versions, all Appium plugins/server extensions, dynamic routes, WebKit protocols or WebDriverAgent's separate API. The present execution target is an iOS simulator on x86sim; real-device, tvOS/watchOS and WDA-dependent features remain visible for feasibility assessment, with no decision that they are excluded from the final compatibility goal. Upstream docs and maps can differ; undocumented or dynamically registered entries are not presumed absent. Endpoint paths omit any configured Appium base path.

## Shared backend dependency groups

The **Backend group** column assigns every catalog row to one or more shared implementation dependencies; a cross-context contract can belong to multiple groups. This is a first-pass architecture map, not a coverage claim or a substitute for checking each pinned handler and its observable success/error semantics. <code>SESSION</code> covers Appium protocol/session control; <code>AX</code> accessibility hierarchy and element identity; <code>INPUT</code> W3C input, touch and keyboard; <code>WEB</code> WebKit Inspector and browser contexts; <code>APP</code> app lifecycle and data isolation; <code>DEVICE</code> simulator/device services; <code>OBS</code> media, logs and diagnostics; <code>HOST</code> XCTest/WDA and host integration; <code>BIDI</code> BiDi protocol/events. <code>SESSION</code>-grouped generic protocol rows may be implemented by Appium itself and need not imply an x86sim primitive. Multi-group rows are intentional where the same endpoint or capability spans backends.

Groups prioritize shared backend questions, not milestone approval or a delivery sequence. The highest-order feasibility gates are: (1) AX identity and selector semantics, (2) W3C multi-source timing/cancellation, (3) exact WebKit target discovery and stale-target rejection, (4) app install/reset/isolation, then (5) simulator services and host-bound XCTest/WDA features. <code>OBS</code> and <code>BIDI</code> remain broad contract families whose implementation dependency depends on their exact entries. A group is not closed by one representative success; every row still needs a disposition, and a barrier must name the missing API/service and evidence.

## Source manifest and extraction boundaries

The generator fetches exactly these nine files from the single pinned XCUITest commit via GitHub's contents API: [method-map.ts](https://github.com/appium/appium-xcuitest-driver/blob/827b353ab884172e6a29f02116d51427c992ddcd/lib/method-map.ts), [execute-method-map.ts](https://github.com/appium/appium-xcuitest-driver/blob/827b353ab884172e6a29f02116d51427c992ddcd/lib/execute-method-map.ts), and reference pages [commands](https://github.com/appium/appium-xcuitest-driver/blob/827b353ab884172e6a29f02116d51427c992ddcd/docs/reference/commands.md), [execute methods](https://github.com/appium/appium-xcuitest-driver/blob/827b353ab884172e6a29f02116d51427c992ddcd/docs/reference/execute-methods.md), [capabilities](https://github.com/appium/appium-xcuitest-driver/blob/827b353ab884172e6a29f02116d51427c992ddcd/docs/reference/capabilities.md), [locators](https://github.com/appium/appium-xcuitest-driver/blob/827b353ab884172e6a29f02116d51427c992ddcd/docs/reference/locator-strategies.md), [settings](https://github.com/appium/appium-xcuitest-driver/blob/827b353ab884172e6a29f02116d51427c992ddcd/docs/reference/settings.md), [attributes](https://github.com/appium/appium-xcuitest-driver/blob/827b353ab884172e6a29f02116d51427c992ddcd/docs/reference/element-attributes.md), and [BiDi](https://github.com/appium/appium-xcuitest-driver/blob/827b353ab884172e6a29f02116d51427c992ddcd/docs/reference/bidi.md). It reads the local locked packages @appium/base-driver, @appium/types, TypeScript and package-lock.json; [base route assembly](https://github.com/appium/appium/blob/19b5d082d57bad563511d5120ef7fd8da63788b3/packages/base-driver/lib/protocol/routes/index.ts), [base BiDi assembly](https://github.com/appium/appium/blob/19b5d082d57bad563511d5120ef7fd8da63788b3/packages/base-driver/lib/protocol/bidi-commands/index.ts), [standard capabilities](https://github.com/appium/appium/blob/19b5d082d57bad563511d5120ef7fd8da63788b3/packages/base-driver/lib/basedriver/capabilities.ts) and [generic constraints](https://github.com/appium/appium/blob/19b5d082d57bad563511d5120ef7fd8da63788b3/packages/types/lib/constraints.ts) identify their upstream sources. Local evidence is [COMPATIBILITY.md](COMPATIBILITY.md), [driver source](src/index.ts), and the specific linked e2e/unit files.

HTTP uses the final assembled BaseDriver map, not all shadowed intermediate definitions. XCUITest map keys and literal handlers are parsed with the TypeScript AST; unsupported map-property syntax causes generation to fail, not disappear silently. Capabilities are first-column backtick identifiers in the reference tables; settings, attributes and native locators are level-two headings; execute documentation uses level-three `mobile:` headings. These are bounded documentation extractions, not guarantees that undocumented, nested or dynamic surfaces have been exhausted. Documentation/map differences are reported below.

## HTTP operations

One row per distinct method/path in the *union* of the locked BaseDriver `METHOD_MAP`, XCUITest's static `newMethodMap` and XCUITest's HTTP documentation. “B” means generic server/base-driver route; “X” means XCUITest-specific static registration; “D” is the documented command name. An overlap is one row; X or D is not proof the target registers it. B includes W3C, JSONWP, MJSONWP, Appium and extension routes, not only routes actually exposed by the target. Sources: [base-driver maps](https://github.com/appium/appium/blob/19b5d082d57bad563511d5120ef7fd8da63788b3/packages/base-driver/lib/protocol/routes/index.ts), [XCUITest method-map](https://github.com/appium/appium-xcuitest-driver/blob/827b353ab884172e6a29f02116d51427c992ddcd/lib/method-map.ts), [XCUITest HTTP documentation](https://github.com/appium/appium-xcuitest-driver/blob/827b353ab884172e6a29f02116d51427c992ddcd/docs/reference/commands.md). Route dispatch, installed plugins, proxying, and handler availability are not determined by the map. Some generic routes are server-level, not driver-specific.

| Identifier | Backend group | Status | Evidence / qualification |
|---|---|---|---|
| `DELETE /session/:sessionId` | SESSION | L | B (W3C): `deleteSession`; session cleanup; [baseline](COMPATIBILITY.md), [session e2e](tests/e2e/session-isolation.mjs#L11-L25) |
| `DELETE /session/:sessionId/actions` | INPUT | L | B (W3C): `releaseActions`; returns after completed action; no held-input release semantics; [source](src/index.ts#L584-L587); [baseline](COMPATIBILITY.md), [catalog e2e](tests/e2e/uikit-catalog.mjs#L56-L115) |
| `DELETE /session/:sessionId/cookie` | WEB | ? | B (W3C): `deleteCookies`; Not audited |
| `DELETE /session/:sessionId/cookie/:name` | WEB | ? | B (W3C): `deleteCookie`; Not audited |
| `DELETE /session/:sessionId/deviceposture` | DEVICE | ? | B (spec extensions): `clearDevicePosture`; Not audited |
| `DELETE /session/:sessionId/pressuresource/:pressureSourceType` | DEVICE | ? | B (spec extensions): `deleteVirtualPressureSource`; Not audited |
| `DELETE /session/:sessionId/sensor/:sensorType` | DEVICE | ? | B (spec extensions): `deleteVirtualSensor`; Not audited |
| `DELETE /session/:sessionId/webauthn/authenticator/:authenticatorId` | WEB | ? | B (spec extensions): `removeVirtualAuthenticator`; Not audited |
| `DELETE /session/:sessionId/webauthn/authenticator/:authenticatorId/credentials` | WEB | ? | B (spec extensions): `removeAllAuthCredentials`; Not audited |
| `DELETE /session/:sessionId/webauthn/authenticator/:authenticatorId/credentials/:credentialId` | WEB | ? | B (spec extensions): `removeAuthCredential`; Not audited |
| `DELETE /session/:sessionId/window` | WEB | ? | B (W3C): `closeWindow`; Not audited |
| `GET /appium/sessions` | SESSION | ? | B (Appium): `getAppiumSessions`; Not audited |
| `GET /session/:sessionId/alert/text` | DEVICE | ? | B (W3C): `getAlertText`; Not audited |
| `GET /session/:sessionId/appium/capabilities` | SESSION | ? | B (Appium): `getAppiumSessionCapabilities`; Not audited |
| `GET /session/:sessionId/appium/commands` | SESSION | ? | B (Appium): `listCommands`; Not audited |
| `GET /session/:sessionId/appium/context` | WEB | ? | B (Appium): `getCurrentContext`; Not audited |
| `GET /session/:sessionId/appium/contexts` | WEB | ? | B (Appium): `getContexts`; Not audited |
| `GET /session/:sessionId/appium/device/is_keyboard_shown` | DEVICE | ? | B (Appium device): `isKeyboardShown`; Not audited |
| `GET /session/:sessionId/appium/device/orientation` | DEVICE | ? | B (Appium device): `getOrientation`; Not audited |
| `GET /session/:sessionId/appium/device/rotation` | DEVICE | ? | B (Appium device): `getRotation`; Not audited |
| `GET /session/:sessionId/appium/device/system_time` | DEVICE | ? | B (Appium device): `getDeviceTime`; Not audited |
| `GET /session/:sessionId/appium/extensions` | SESSION | ? | B (Appium): `listExtensions`; Not audited |
| `GET /session/:sessionId/appium/settings` | SESSION | ? | B (Appium): `getSettings`; Not audited |
| `GET /session/:sessionId/context` | WEB | L | B (MJSONWP): `getCurrentContext`; X: `getCurrentContext`; native and attached Safari context; [baseline](COMPATIBILITY.md), [context e2e](tests/e2e/native-context.mjs#L16-L24), [inspector e2e](tests/e2e/web-inspector.mjs#L120-L124) |
| `GET /session/:sessionId/contexts` | WEB | L | B (MJSONWP): `getContexts`; X: `getContexts`; native and discovered Safari contexts; [baseline](COMPATIBILITY.md), [context e2e](tests/e2e/native-context.mjs#L16-L24), [inspector e2e](tests/e2e/web-inspector.mjs#L120-L124) |
| `GET /session/:sessionId/cookie` | WEB | ? | B (W3C): `getCookies`; Not audited |
| `GET /session/:sessionId/cookie/:name` | WEB | ? | B (W3C): `getCookie`; Not audited |
| `GET /session/:sessionId/element/:elementId/attribute/:name` | AX | L | B (W3C): `getAttribute`; native `value` only; [baseline](COMPATIBILITY.md), [catalog e2e](tests/e2e/uikit-catalog.mjs#L44-L102), [inspector e2e](tests/e2e/web-inspector.mjs#L127-L134) |
| `GET /session/:sessionId/element/:elementId/computedlabel` | AX | ? | B (W3C): `getComputedLabel`; Not audited |
| `GET /session/:sessionId/element/:elementId/computedrole` | AX | ? | B (W3C): `getComputedRole`; Not audited |
| `GET /session/:sessionId/element/:elementId/css/:propertyName` | AX | ? | B (W3C): `getCssProperty`; Not audited |
| `GET /session/:sessionId/element/:elementId/displayed` | AX | L | B (W3C): `elementDisplayed`; native alert button; frame intersection approximation; [baseline](COMPATIBILITY.md), [catalog e2e](tests/e2e/uikit-catalog.mjs#L44-L102), [inspector e2e](tests/e2e/web-inspector.mjs#L127-L134) |
| `GET /session/:sessionId/element/:elementId/enabled` | AX | ? | B (W3C): `elementEnabled`; Not audited |
| `GET /session/:sessionId/element/:elementId/location` | AX | ? | X: `getLocation`; D: `getLocation`; Not audited |
| `GET /session/:sessionId/element/:elementId/location_in_view` | AX | ? | X: `getLocationInView`; D: `getLocationInView`; Not audited |
| `GET /session/:sessionId/element/:elementId/name` | AX | ? | B (W3C): `getName`; Not audited |
| `GET /session/:sessionId/element/:elementId/property/:name` | AX | ? | B (W3C): `getProperty`; Not audited |
| `GET /session/:sessionId/element/:elementId/rect` | AX | L | B (W3C): `getElementRect`; native text field frame; [baseline](COMPATIBILITY.md), [catalog e2e](tests/e2e/uikit-catalog.mjs#L44-L102), [inspector e2e](tests/e2e/web-inspector.mjs#L127-L134) |
| `GET /session/:sessionId/element/:elementId/screenshot` | AX | ? | B (W3C): `getElementScreenshot`; Not audited |
| `GET /session/:sessionId/element/:elementId/selected` | AX | ? | B (W3C): `elementSelected`; Not audited |
| `GET /session/:sessionId/element/:elementId/shadow` | AX | ? | B (W3C): `elementShadowRoot`; Not audited |
| `GET /session/:sessionId/element/:elementId/size` | AX | ? | X: `getSize`; D: `getSize`; Not audited |
| `GET /session/:sessionId/element/:elementId/text` | AX | L | B (W3C): `getText`; native button text; attached Safari innerText; [baseline](COMPATIBILITY.md), [catalog e2e](tests/e2e/uikit-catalog.mjs#L44-L102), [inspector e2e](tests/e2e/web-inspector.mjs#L127-L134) |
| `GET /session/:sessionId/element/active` | AX | ? | B (W3C): `active`; Not audited |
| `GET /session/:sessionId/fedcm/accountlist` | WEB | ? | B (spec extensions): `fedCMGetAccounts`; Not audited |
| `GET /session/:sessionId/fedcm/getdialogtype` | WEB | ? | B (spec extensions): `fedCMGetDialogType`; Not audited |
| `GET /session/:sessionId/fedcm/gettitle` | WEB | ? | B (spec extensions): `fedCMGetTitle`; Not audited |
| `GET /session/:sessionId/location` | DEVICE | ? | X: `getGeoLocation`; D: `getGeoLocation`; Not audited |
| `GET /session/:sessionId/log/types` | OBS | ? | X: `getLogTypes`; Not audited |
| `GET /session/:sessionId/orientation` | DEVICE | ? | B (JSONWP): `getOrientation`; Not audited |
| `GET /session/:sessionId/privacy` | DEVICE | ? | B (spec extensions): `getGlobalPrivacyControl`; Not audited |
| `GET /session/:sessionId/rotation` | DEVICE | ? | B (MJSONWP): `getRotation`; X: `getRotation`; Not audited |
| `GET /session/:sessionId/screenshot` | OBS | L | B (W3C): `getScreenshot`; PNG signature; [session e2e](tests/e2e/session-isolation.mjs#L45-L46); [baseline](COMPATIBILITY.md), [catalog e2e](tests/e2e/uikit-catalog.mjs#L44-L102), [inspector e2e](tests/e2e/web-inspector.mjs#L127-L134) |
| `GET /session/:sessionId/se/log/types` | OBS | ? | B (spec extensions): `getLogTypes`; Not audited |
| `GET /session/:sessionId/sensor/:sensorType` | DEVICE | ? | B (spec extensions): `getVirtualSensorInfo`; Not audited |
| `GET /session/:sessionId/source` | AX, WEB | L | B (W3C): `getPageSource`; attached Safari page HTML only; native rejected; [baseline](COMPATIBILITY.md), [inspector e2e](tests/e2e/web-inspector.mjs#L102-L135) |
| `GET /session/:sessionId/timeouts` | SESSION | ? | B (W3C): `getTimeouts`; Not audited |
| `GET /session/:sessionId/title` | WEB | ? | B (W3C): `title`; Not audited |
| `GET /session/:sessionId/url` | WEB | L | B (W3C): `getUrl`; Safari URL with search query; [baseline](COMPATIBILITY.md), [Safari e2e](tests/e2e/safari-search.mjs#L16-L48) |
| `GET /session/:sessionId/webauthn/authenticator/:authenticatorId/credentials` | WEB | ? | B (spec extensions): `getAuthCredential`; Not audited |
| `GET /session/:sessionId/window` | WEB | ? | B (W3C): `getWindowHandle`; Not audited |
| `GET /session/:sessionId/window/:windowhandle/size` | WEB | ? | X: `getWindowSize`; D: `getWindowSize`; Not audited |
| `GET /session/:sessionId/window/handles` | WEB | ? | B (W3C): `getWindowHandles`; Not audited |
| `GET /session/:sessionId/window/rect` | WEB | ? | B (W3C): `getWindowRect`; Not audited |
| `GET /status` | SESSION | ? | B (W3C): `getStatus`; Not audited |
| `POST /session` | SESSION | L | B (W3C): `createSession`; successful iOS session; [baseline](COMPATIBILITY.md), [session e2e](tests/e2e/session-isolation.mjs#L11-L25) |
| `POST /session/:sessionId/:vendor/cdp/execute` | WEB | ? | B (spec extensions): `executeCdp`; Not audited |
| `POST /session/:sessionId/actions` | INPUT | L | B (W3C): `performActions`; single viewport tap and paired keys; limited sequences only; [baseline](COMPATIBILITY.md), [catalog e2e](tests/e2e/uikit-catalog.mjs#L56-L115) |
| `POST /session/:sessionId/alert/accept` | DEVICE | ? | B (W3C): `postAcceptAlert`; Not audited |
| `POST /session/:sessionId/alert/dismiss` | DEVICE | ? | B (W3C): `postDismissAlert`; Not audited |
| `POST /session/:sessionId/alert/text` | DEVICE | ? | B (W3C): `setAlertText`; Not audited |
| `POST /session/:sessionId/appium/app/background` | APP | ? | X: `background`; D: `background`; Not audited |
| `POST /session/:sessionId/appium/app/strings` | APP | ? | X: `getStrings`; D: `getStrings`; Not audited |
| `POST /session/:sessionId/appium/context` | WEB | ? | B (Appium): `setContext`; Not audited |
| `POST /session/:sessionId/appium/device/activate_app` | APP | L | B (Appium device): `activateApp`; installed UIKitCatalog launch; [baseline](COMPATIBILITY.md), [lifecycle e2e](tests/e2e/app-lifecycle.mjs#L12-L38) |
| `POST /session/:sessionId/appium/device/app_installed` | APP | L | B (Appium device): `isAppInstalled`; installed and absent bundle; [catalog e2e](tests/e2e/uikit-catalog.mjs#L39-L41); [baseline](COMPATIBILITY.md), [lifecycle e2e](tests/e2e/app-lifecycle.mjs#L12-L38) |
| `POST /session/:sessionId/appium/device/app_state` | APP | L | B (Appium device): `queryAppState`; X: `queryAppState`; D: `queryAppState`; foreground and stopped app; [baseline](COMPATIBILITY.md), [lifecycle e2e](tests/e2e/app-lifecycle.mjs#L12-L38) |
| `POST /session/:sessionId/appium/device/get_clipboard` | DEVICE | ? | X: `getClipboard`; D: `getClipboard`; Not audited |
| `POST /session/:sessionId/appium/device/hide_keyboard` | DEVICE | ? | B (Appium device): `hideKeyboard`; X: `hideKeyboard`; Not audited |
| `POST /session/:sessionId/appium/device/install_app` | DEVICE | ? | B (Appium device): `installApp`; Not audited |
| `POST /session/:sessionId/appium/device/is_locked` | DEVICE | ? | X: `isLocked`; D: `isLocked`; Not audited |
| `POST /session/:sessionId/appium/device/lock` | DEVICE | ? | X: `lock`; D: `lock`; Not audited |
| `POST /session/:sessionId/appium/device/orientation` | DEVICE | ? | B (Appium device): `setOrientation`; Not audited |
| `POST /session/:sessionId/appium/device/pull_file` | DEVICE | ? | B (Appium device): `pullFile`; Not audited |
| `POST /session/:sessionId/appium/device/pull_folder` | DEVICE | ? | B (Appium device): `pullFolder`; Not audited |
| `POST /session/:sessionId/appium/device/push_file` | DEVICE | ? | B (Appium device): `pushFile`; Not audited |
| `POST /session/:sessionId/appium/device/remove_app` | DEVICE | ? | B (Appium device): `removeApp`; Not audited |
| `POST /session/:sessionId/appium/device/rotation` | DEVICE | ? | B (Appium device): `setRotation`; Not audited |
| `POST /session/:sessionId/appium/device/set_clipboard` | DEVICE | ? | X: `setClipboard`; D: `setClipboard`; Not audited |
| `POST /session/:sessionId/appium/device/shake` | DEVICE | ? | X: `mobileShake`; D: `mobileShake`; Not audited |
| `POST /session/:sessionId/appium/device/system_time` | DEVICE | ? | B (Appium device): `getDeviceTime`; Not audited |
| `POST /session/:sessionId/appium/device/terminate_app` | APP | L | B (Appium device): `terminateApp`; running and stopped app; [baseline](COMPATIBILITY.md), [lifecycle e2e](tests/e2e/app-lifecycle.mjs#L12-L38) |
| `POST /session/:sessionId/appium/device/unlock` | DEVICE | ? | X: `unlock`; D: `unlock`; Not audited |
| `POST /session/:sessionId/appium/element/:elementId/value` | AX | ? | X: `setValueImmediate`; D: `setValueImmediate`; Not audited |
| `POST /session/:sessionId/appium/events` | OBS | ? | B (Appium): `getLogEvents`; Not audited |
| `POST /session/:sessionId/appium/log_event` | OBS | ? | B (Appium): `logCustomEvent`; Not audited |
| `POST /session/:sessionId/appium/settings` | SESSION | ? | B (Appium): `updateSettings`; Not audited |
| `POST /session/:sessionId/appium/simulator/toggle_touch_id_enrollment` | DEVICE | ? | X: `toggleEnrollTouchId`; D: `toggleEnrollTouchId`; Not audited |
| `POST /session/:sessionId/appium/simulator/touch_id` | DEVICE | ? | X: `touchId`; D: `touchId`; Not audited |
| `POST /session/:sessionId/appium/start_recording_screen` | OBS | ? | X: `startRecordingScreen`; D: `startRecordingScreen`; Not audited |
| `POST /session/:sessionId/appium/stop_recording_screen` | OBS | ? | X: `stopRecordingScreen`; D: `stopRecordingScreen`; Not audited |
| `POST /session/:sessionId/back` | WEB | ? | B (W3C): `back`; Not audited |
| `POST /session/:sessionId/context` | WEB | L | B (MJSONWP): `setContext`; X: `setContext`; native and attached Safari context switch; [baseline](COMPATIBILITY.md), [context e2e](tests/e2e/native-context.mjs#L16-L24), [inspector e2e](tests/e2e/web-inspector.mjs#L120-L124) |
| `POST /session/:sessionId/cookie` | WEB | ? | B (W3C): `setCookie`; Not audited |
| `POST /session/:sessionId/custom-handlers/set-mode` | SESSION | ? | B (spec extensions): `setRPHRegistrationMode`; Not audited |
| `POST /session/:sessionId/deviceposture` | DEVICE | ? | B (spec extensions): `setDevicePosture`; Not audited |
| `POST /session/:sessionId/element` | AX | L | B (W3C): `findElement`; native lookup; attached Safari CSS; [baseline](COMPATIBILITY.md), [catalog e2e](tests/e2e/uikit-catalog.mjs#L27-L79), [inspector e2e](tests/e2e/web-inspector.mjs#L125-L135) |
| `POST /session/:sessionId/element/:elementId/clear` | AX | L | B (W3C): `clear`; native alert text field; [baseline](COMPATIBILITY.md), [catalog e2e](tests/e2e/uikit-catalog.mjs#L44-L102), [inspector e2e](tests/e2e/web-inspector.mjs#L127-L134) |
| `POST /session/:sessionId/element/:elementId/click` | AX | L | B (W3C): `click`; native UIKitCatalog button; [baseline](COMPATIBILITY.md), [catalog e2e](tests/e2e/uikit-catalog.mjs#L44-L102), [inspector e2e](tests/e2e/web-inspector.mjs#L127-L134) |
| `POST /session/:sessionId/element/:elementId/element` | AX | U | B (W3C): `findElementFromElement`; [scoped-search rejection](src/index.ts#L220-L245), [base dispatch](https://github.com/appium/appium/blob/19b5d082d57bad563511d5120ef7fd8da63788b3/packages/base-driver/lib/basedriver/commands/find.ts) |
| `POST /session/:sessionId/element/:elementId/elements` | AX | U | B (W3C): `findElementsFromElement`; [scoped-search rejection](src/index.ts#L220-L245), [base dispatch](https://github.com/appium/appium/blob/19b5d082d57bad563511d5120ef7fd8da63788b3/packages/base-driver/lib/basedriver/commands/find.ts) |
| `POST /session/:sessionId/element/:elementId/submit` | AX | ? | X: `submit`; D: `submit`; Not audited |
| `POST /session/:sessionId/element/:elementId/value` | AX | L | B (W3C): `setValue`; native alert text field; [baseline](COMPATIBILITY.md), [catalog e2e](tests/e2e/uikit-catalog.mjs#L44-L102), [inspector e2e](tests/e2e/web-inspector.mjs#L127-L134) |
| `POST /session/:sessionId/elements` | AX | L | B (W3C): `findElements`; native class list; attached Safari CSS list; [baseline](COMPATIBILITY.md), [catalog e2e](tests/e2e/uikit-catalog.mjs#L27-L79), [inspector e2e](tests/e2e/web-inspector.mjs#L125-L135) |
| `POST /session/:sessionId/execute/async` | WEB | ? | B (W3C): `executeAsync`; Not audited |
| `POST /session/:sessionId/execute/sync` | SESSION | ? | B (W3C): `execute`; Not audited |
| `POST /session/:sessionId/fedcm/canceldialog` | WEB | ? | B (spec extensions): `fedCMCancelDialog`; Not audited |
| `POST /session/:sessionId/fedcm/clickdialogbutton` | WEB | ? | B (spec extensions): `fedCMClickDialogButton`; Not audited |
| `POST /session/:sessionId/fedcm/resetcooldown` | WEB | ? | B (spec extensions): `fedCMResetCooldown`; Not audited |
| `POST /session/:sessionId/fedcm/selectaccount` | WEB | ? | B (spec extensions): `fedCMSelectAccount`; Not audited |
| `POST /session/:sessionId/fedcm/setdelayenabled` | WEB | ? | B (spec extensions): `fedCMSetDelayEnabled`; Not audited |
| `POST /session/:sessionId/forward` | WEB | ? | B (W3C): `forward`; Not audited |
| `POST /session/:sessionId/frame` | WEB | ? | B (W3C): `setFrame`; Not audited |
| `POST /session/:sessionId/frame/parent` | WEB | ? | B (W3C): `switchToParentFrame`; Not audited |
| `POST /session/:sessionId/keys` | INPUT | ? | X: `keys`; D: `keys`; Not audited |
| `POST /session/:sessionId/location` | DEVICE | ? | X: `setGeoLocation`; D: `setGeoLocation`; Not audited |
| `POST /session/:sessionId/log` | OBS | ? | X: `getLog`; Not audited |
| `POST /session/:sessionId/orientation` | DEVICE | ? | B (JSONWP): `setOrientation`; Not audited |
| `POST /session/:sessionId/permissions` | DEVICE | ? | B (spec extensions): `setPermissions`; Not audited |
| `POST /session/:sessionId/pressuresource` | DEVICE | ? | B (spec extensions): `createVirtualPressureSource`; Not audited |
| `POST /session/:sessionId/pressuresource/:pressureSourceType` | DEVICE | ? | B (spec extensions): `updateVirtualPressureSource`; Not audited |
| `POST /session/:sessionId/print` | WEB | ? | B (W3C): `printPage`; Not audited |
| `POST /session/:sessionId/privacy` | DEVICE | ? | B (spec extensions): `setGlobalPrivacyControl`; Not audited |
| `POST /session/:sessionId/refresh` | WEB | ? | B (W3C): `refresh`; Not audited |
| `POST /session/:sessionId/reporting/generate_test_report` | OBS | ? | B (spec extensions): `generateTestReport`; Not audited |
| `POST /session/:sessionId/rotation` | DEVICE | ? | B (MJSONWP): `setRotation`; X: `setRotation`; Not audited |
| `POST /session/:sessionId/se/log` | OBS | ? | B (spec extensions): `getLog`; Not audited |
| `POST /session/:sessionId/secure-payment-confirmation/set-mode` | WEB | ? | B (spec extensions): `setSPCTransactionMode`; Not audited |
| `POST /session/:sessionId/sensor` | DEVICE | ? | B (spec extensions): `createVirtualSensor`; Not audited |
| `POST /session/:sessionId/sensor/:sensorType` | DEVICE | ? | B (spec extensions): `updateVirtualSensorReading`; Not audited |
| `POST /session/:sessionId/shadow/:shadowId/element` | AX | ? | B (W3C): `findElementFromShadowRoot`; Not audited |
| `POST /session/:sessionId/shadow/:shadowId/elements` | AX | ? | B (W3C): `findElementsFromShadowRoot`; Not audited |
| `POST /session/:sessionId/storageaccess` | WEB | ? | B (spec extensions): `setStorageAccess`; Not audited |
| `POST /session/:sessionId/timeouts` | SESSION | ? | B (W3C): `timeouts`; Not audited |
| `POST /session/:sessionId/url` | WEB | L | B (W3C): `setUrl`; Safari HTTP(S) URL; [baseline](COMPATIBILITY.md), [Safari e2e](tests/e2e/safari-search.mjs#L16-L48) |
| `POST /session/:sessionId/webauthn/authenticator` | WEB | ? | B (spec extensions): `addVirtualAuthenticator`; Not audited |
| `POST /session/:sessionId/webauthn/authenticator/:authenticatorId/credential` | WEB | ? | B (spec extensions): `addAuthCredential`; Not audited |
| `POST /session/:sessionId/webauthn/authenticator/:authenticatorId/uv` | WEB | ? | B (spec extensions): `setUserAuthVerified`; Not audited |
| `POST /session/:sessionId/window` | WEB | ? | B (W3C): `setWindow`; Not audited |
| `POST /session/:sessionId/window/fullscreen` | WEB | ? | B (W3C): `fullScreenWindow`; Not audited |
| `POST /session/:sessionId/window/maximize` | WEB | ? | B (W3C): `maximizeWindow`; Not audited |
| `POST /session/:sessionId/window/minimize` | WEB | ? | B (W3C): `minimizeWindow`; Not audited |
| `POST /session/:sessionId/window/new` | WEB | ? | B (W3C): `createNewWindow`; Not audited |
| `POST /session/:sessionId/window/rect` | WEB | ? | B (W3C): `setWindowRect`; Not audited |

## XCUITest execute methods

Each static `executeMethodMap` key, with handler from [source](https://github.com/appium/appium-xcuitest-driver/blob/827b353ab884172e6a29f02116d51427c992ddcd/lib/execute-method-map.ts). The [execute documentation](https://github.com/appium/appium-xcuitest-driver/blob/827b353ab884172e6a29f02116d51427c992ddcd/docs/reference/execute-methods.md) is a cross-check; map entries are not HTTP endpoints and require execute dispatch. Even where a similarly named HTTP lifecycle operation is live, its `mobile:` counterpart is not thereby supported. All are unassessed individually.

| Identifier | Backend group | Status | Evidence / qualification |
|---|---|---|---|
| `mobile: activateApp` | APP | ? | `mobileActivateApp`; not audited |
| `mobile: activeAppInfo` | APP | ? | `mobileGetActiveAppInfo`; not audited |
| `mobile: alert` | DEVICE | ? | `mobileHandleAlert`; not audited |
| `mobile: backgroundApp` | APP | ? | `background`; not audited |
| `mobile: batteryInfo` | DEVICE | ? | `mobileGetBatteryInfo`; not audited |
| `mobile: calibrateWebToRealCoordinatesTranslation` | WEB | ? | `mobileCalibrateWebToRealCoordinatesTranslation`; not audited |
| `mobile: clearApp` | APP | ? | `mobileClearApp`; not audited |
| `mobile: clearKeychains` | HOST | ? | `mobileClearKeychains`; not audited |
| `mobile: configureLocalization` | DEVICE | ? | `mobileConfigureLocalization`; not audited |
| `mobile: contentSize` | DEVICE | ? | `mobileGetContentSize`; not audited |
| `mobile: deepLink` | APP, WEB | ? | `mobileDeepLink`; not audited |
| `mobile: deleteFile` | APP | ? | `mobileDeleteFile`; not audited |
| `mobile: deleteFolder` | APP | ? | `mobileDeleteFolder`; not audited |
| `mobile: deviceInfo` | DEVICE | ? | `mobileGetDeviceInfo`; not audited |
| `mobile: deviceScreenInfo` | DEVICE | ? | `getScreenInfo`; not audited |
| `mobile: disableConditionInducer` | DEVICE | ? | `disableConditionInducer`; not audited |
| `mobile: disableVoiceOver` | DEVICE | ? | `mobileDisableVoiceOver`; not audited |
| `mobile: doubleTap` | INPUT | ? | `mobileDoubleTap`; not audited |
| `mobile: dragFromToForDuration` | INPUT | ? | `mobileDragFromToForDuration`; not audited |
| `mobile: dragFromToWithVelocity` | INPUT | ? | `mobileDragFromToWithVelocity`; not audited |
| `mobile: enableConditionInducer` | DEVICE | ? | `enableConditionInducer`; not audited |
| `mobile: enableVoiceOver` | DEVICE | ? | `mobileEnableVoiceOver`; not audited |
| `mobile: enrollBiometric` | DEVICE | ? | `mobileEnrollBiometric`; not audited |
| `mobile: expectNotification` | DEVICE | ? | `mobileExpectNotification`; not audited |
| `mobile: forcePress` | INPUT | ? | `mobileForcePress`; not audited |
| `mobile: getAppStrings` | APP | ? | `getStrings`; not audited |
| `mobile: getAppearance` | APP | ? | `mobileGetAppearance`; not audited |
| `mobile: getClipboard` | DEVICE | ? | `getClipboard`; not audited |
| `mobile: getContexts` | WEB | ? | `mobileGetContexts`; not audited |
| `mobile: getDeviceTime` | DEVICE | ? | `mobileGetDeviceTime`; not audited |
| `mobile: getIncreaseContrast` | DEVICE | ? | `mobileGetIncreaseContrast`; not audited |
| `mobile: getMediaStreamCapabilities` | OBS | ? | `mobileGetMediaStreamCapabilities`; not audited |
| `mobile: getPasteboard` | DEVICE | ? | `mobileGetPasteboard`; not audited |
| `mobile: getPermission` | DEVICE | ? | `mobileGetPermission`; not audited |
| `mobile: getPressableButtons` | DEVICE | ? | `mobileGetPressableButtons`; not audited |
| `mobile: getSimulatedHingeAngle` | DEVICE | ? | `mobileGetSimulatedHingeAngle`; not audited |
| `mobile: getSimulatedLocation` | DEVICE | ? | `mobileGetSimulatedLocation`; not audited |
| `mobile: getXCTestScreenRecordingInfo` | HOST | ? | `mobileGetXctestScreenRecordingInfo`; not audited |
| `mobile: hideKeyboard` | INPUT | ? | `mobileHideKeyboard`; not audited |
| `mobile: installApp` | APP | ? | `mobileInstallApp`; not audited |
| `mobile: installCertificate` | HOST | ? | `mobileInstallCertificate`; not audited |
| `mobile: installXCTestBundle` | HOST | ? | `mobileInstallXCTestBundle`; not audited |
| `mobile: isAppInstalled` | APP | ? | `mobileIsAppInstalled`; not audited |
| `mobile: isBiometricEnrolled` | DEVICE | ? | `mobileIsBiometricEnrolled`; not audited |
| `mobile: isKeyboardShown` | INPUT | ? | `isKeyboardShown`; not audited |
| `mobile: isLocked` | DEVICE | ? | `isLocked`; not audited |
| `mobile: isVoiceOverEnabled` | DEVICE | ? | `mobileIsVoiceOverEnabled`; not audited |
| `mobile: keys` | INPUT | ? | `mobileKeys`; not audited |
| `mobile: killApp` | APP | ? | `mobileKillApp`; not audited |
| `mobile: launchApp` | APP | ? | `mobileLaunchApp`; not audited |
| `mobile: listApps` | APP | ? | `mobileListApps`; not audited |
| `mobile: listCertificates` | HOST | ? | `mobileListCertificates`; not audited |
| `mobile: listConditionInducers` | DEVICE | ? | `listConditionInducers`; not audited |
| `mobile: listDisplays` | DEVICE | ? | `mobileListDisplays`; not audited |
| `mobile: listXCTestBundles` | HOST | ? | `mobileListXCTestBundles`; not audited |
| `mobile: lock` | DEVICE | ? | `lock`; not audited |
| `mobile: performAccessibilityAudit` | AX | ? | `mobilePerformAccessibilityAudit`; not audited |
| `mobile: performHandGesture` | INPUT | ? | `mobilePerformHandGesture`; not audited |
| `mobile: performIndigoHidEvent` | INPUT | ? | `mobilePerformIndigoHidEvent`; not audited |
| `mobile: performIoHidEvent` | INPUT | ? | `mobilePerformIoHidEvent`; not audited |
| `mobile: pinch` | INPUT | ? | `mobilePinch`; not audited |
| `mobile: pressButton` | INPUT | ? | `mobilePressButton`; not audited |
| `mobile: pullFile` | APP | ? | `mobilePullFile`; not audited |
| `mobile: pullFolder` | APP | ? | `mobilePullFolder`; not audited |
| `mobile: pushFile` | APP | ? | `mobilePushFile`; not audited |
| `mobile: pushNotification` | DEVICE | ? | `mobilePushNotification`; not audited |
| `mobile: queryAppState` | APP | ? | `mobileQueryAppState`; not audited |
| `mobile: removeApp` | APP | ? | `mobileRemoveApp`; not audited |
| `mobile: removeCertificate` | HOST | ? | `mobileRemoveCertificate`; not audited |
| `mobile: resetLocationService` | DEVICE | ? | `mobileResetLocationService`; not audited |
| `mobile: resetPermission` | DEVICE | ? | `mobileResetPermission`; not audited |
| `mobile: resetSimulatedLocation` | DEVICE | ? | `mobileResetSimulatedLocation`; not audited |
| `mobile: rotateDigitalCrown` | INPUT | ? | `mobileRotateDigitalCrown`; not audited |
| `mobile: rotateElement` | AX | ? | `mobileRotateElement`; not audited |
| `mobile: runXCTest` | HOST | ? | `mobileRunXCTest`; not audited |
| `mobile: scroll` | INPUT | ? | `mobileScroll`; not audited |
| `mobile: scrollToElement` | AX | ? | `mobileScrollToElement`; not audited |
| `mobile: selectPickerWheelValue` | INPUT | ? | `mobileSelectPickerWheelValue`; not audited |
| `mobile: sendBiometricMatch` | DEVICE | ? | `mobileSendBiometricMatch`; not audited |
| `mobile: sendMemoryWarning` | DEVICE | ? | `mobileSendMemoryWarning`; not audited |
| `mobile: setAppearance` | APP | ? | `mobileSetAppearance`; not audited |
| `mobile: setClipboard` | DEVICE | ? | `setClipboard`; not audited |
| `mobile: setContentSize` | DEVICE | ? | `mobileSetContentSize`; not audited |
| `mobile: setIncreaseContrast` | DEVICE | ? | `mobileSetIncreaseContrast`; not audited |
| `mobile: setPasteboard` | DEVICE | ? | `mobileSetPasteboard`; not audited |
| `mobile: setPermission` | DEVICE | ? | `mobileSetPermissions`; not audited |
| `mobile: setSimulatedHingeAngle` | DEVICE | ? | `mobileSetSimulatedHingeAngle`; not audited |
| `mobile: setSimulatedLocation` | DEVICE | ? | `mobileSetSimulatedLocation`; not audited |
| `mobile: shake` | INPUT | ? | `mobileShake`; not audited |
| `mobile: simctl` | DEVICE | ? | `mobileSimctl`; not audited |
| `mobile: siriCommand` | DEVICE | ? | `mobileSiriCommand`; not audited |
| `mobile: source` | AX | ? | `mobileGetSource`; not audited |
| `mobile: startAudioRecording` | OBS | ? | `startAudioRecording`; not audited |
| `mobile: startAutomationSession` | HOST | ? | `mobileStartAutomationSession`; not audited |
| `mobile: startLogsBroadcast` | OBS | ? | `mobileStartLogsBroadcast`; not audited |
| `mobile: startMediaStream` | OBS | ? | `mobileStartMediaStream`; not audited |
| `mobile: startNetworkMonitor` | OBS | ? | `mobileStartNetworkMonitor`; not audited |
| `mobile: startPerfRecord` | OBS | ? | `mobileStartPerfRecord`; not audited |
| `mobile: startScreenRecording` | OBS | ? | `mobileStartScreenRecording`; not audited |
| `mobile: startSystemMonitor` | OBS | ? | `mobileStartSystemMonitor`; not audited |
| `mobile: startXCTestScreenRecording` | HOST, OBS | ? | `mobileStartXctestScreenRecording`; not audited |
| `mobile: stopAudioRecording` | OBS | ? | `stopAudioRecording`; not audited |
| `mobile: stopAutomationSession` | HOST | ? | `mobileStopAutomationSession`; not audited |
| `mobile: stopLogsBroadcast` | OBS | ? | `mobileStopLogsBroadcast`; not audited |
| `mobile: stopMediaStream` | OBS | ? | `mobileStopMediaStream`; not audited |
| `mobile: stopNetworkMonitor` | OBS | ? | `mobileStopNetworkMonitor`; not audited |
| `mobile: stopPerfRecord` | OBS | ? | `mobileStopPerfRecord`; not audited |
| `mobile: stopScreenRecording` | OBS | ? | `mobileStopScreenRecording`; not audited |
| `mobile: stopSystemMonitor` | OBS | ? | `mobileStopSystemMonitor`; not audited |
| `mobile: stopXCTestScreenRecording` | HOST, OBS | ? | `mobileStopXctestScreenRecording`; not audited |
| `mobile: swipe` | INPUT | ? | `mobileSwipe`; not audited |
| `mobile: tap` | INPUT | ? | `mobileTap`; not audited |
| `mobile: tapWithNumberOfTaps` | INPUT | ? | `mobileTapWithNumberOfTaps`; not audited |
| `mobile: terminateApp` | APP | ? | `mobileTerminateApp`; not audited |
| `mobile: touchAndHold` | INPUT | ? | `mobileTouchAndHold`; not audited |
| `mobile: twoFingerTap` | INPUT | ? | `mobileTwoFingerTap`; not audited |
| `mobile: unlock` | DEVICE | ? | `unlock`; not audited |
| `mobile: updateSafariPreferences` | WEB | ? | `mobileUpdateSafariPreferences`; not audited |
| `mobile: viewportRect` | WEB | ? | `getViewportRect`; not audited |
| `mobile: viewportScreenshot` | WEB, OBS | ? | `getViewportScreenshot`; not audited |
| `mobile: voiceOverCurrentSpeech` | DEVICE | ? | `mobileVoiceOverCurrentSpeech`; not audited |
| `mobile: voiceOverMove` | DEVICE | ? | `mobileVoiceOverMove`; not audited |

Documentation headings without an exact map key: none. Map keys without an exact documentation heading: none. Documentation is not the authoritative dispatch map.

## Capabilities

Each first-column capability identifier in the pinned [XCUITest capabilities reference](https://github.com/appium/appium-xcuitest-driver/blob/827b353ab884172e6a29f02116d51427c992ddcd/docs/reference/capabilities.md). This is the documented XCUITest list, not an inventory of undocumented constraints. Acceptance does not imply semantics. Generic static capability sets and the target's own extensions are listed separately below.

| Identifier | Backend group | Status | Evidence / qualification |
|---|---|---|---|
| `appium:absoluteWebLocations` | WEB | ? | Not individually audited |
| `appium:additionalWebviewBundleIds` | WEB | ? | Not individually audited |
| `appium:allowProvisioningDeviceRegistration` | HOST | ? | Not individually audited |
| `appium:app` | APP | U | specified value rejected; [source](src/index.ts#L101-L107), [session e2e](tests/e2e/session-isolation.mjs#L27-L35) |
| `appium:appLaunchStateTimeoutSec` | APP | ? | Not individually audited |
| `appium:appPushTimeout` | APP | ? | Not individually audited |
| `appium:appTimeZone` | APP | ? | Not individually audited |
| `appium:autoAcceptAlerts` | DEVICE | ? | Not individually audited |
| `appium:autoDismissAlerts` | DEVICE | ? | Not individually audited |
| `appium:autoFillPasswords` | DEVICE | ? | Not individually audited |
| `appium:autoLaunch` | APP | ? | Not individually audited |
| `appium:autoWebview` | WEB | ? | Not individually audited |
| `appium:automationName` | SESSION | L | Apm2xsm, not XCUITest; [baseline](COMPATIBILITY.md), [session e2e](tests/e2e/session-isolation.mjs#L11-L25) |
| `appium:bundleId` | APP | L | installed app launch only; [baseline](COMPATIBILITY.md), [lifecycle e2e](tests/e2e/app-lifecycle.mjs#L12-L38) |
| `appium:calendarFormat` | DEVICE | ? | Not individually audited |
| `appium:clearSystemFiles` | APP | ? | Not individually audited |
| `appium:commandTimeouts` | SESSION | ? | Not individually audited |
| `appium:connectHardwareKeyboard` | INPUT | ? | Not individually audited |
| `appium:customSSLCert` | HOST | ? | Not individually audited |
| `appium:derivedDataPath` | HOST | ? | Not individually audited |
| `appium:deviceName` | DEVICE | L | running x86sim name, not XCUITest selection; [baseline](COMPATIBILITY.md), [session e2e](tests/e2e/session-isolation.mjs#L11-L25) |
| `appium:disableAutomaticScreenshots` | OBS | ? | Not individually audited |
| `appium:enableAsyncExecuteFromHttps` | WEB | ? | Not individually audited |
| `appium:enablePerformanceLogging` | OBS | ? | Not individually audited |
| `appium:enforceAppInstall` | APP | ? | Not individually audited |
| `appium:enforceFreshSimulatorCreation` | DEVICE | ? | Not individually audited |
| `appium:forceAppLaunch` | APP | ? | Not individually audited |
| `appium:forceSimulatorSoftwareKeyboardPresence` | INPUT | ? | Not individually audited |
| `appium:fullContextList` | WEB | ? | Not individually audited |
| `appium:fullReset` | APP | U | true rejected; false/omitted does not implement reset; [source](src/index.ts#L101-L107), [baseline](COMPATIBILITY.md) |
| `appium:ignoredWebviewBundleIds` | WEB | ? | Not individually audited |
| `appium:includeDeviceCapsToSessionInfo` | DEVICE | ? | Not individually audited |
| `appium:includeSafariInWebviews` | WEB | ? | Not individually audited |
| `appium:initialDeeplinkUrl` | APP | ? | Not individually audited |
| `appium:iosInstallPause` | APP | ? | Not individually audited |
| `appium:iosSimulatorLogsPredicate` | OBS | ? | Not individually audited |
| `appium:iosSyslogFile` | OBS | ? | Not individually audited |
| `appium:isHeadless` | DEVICE | ? | Not individually audited |
| `appium:keepKeyChains` | HOST | ? | Not individually audited |
| `appium:keychainPassword` | HOST | ? | Not individually audited |
| `appium:keychainPath` | HOST | ? | Not individually audited |
| `appium:keychainsExcludePatterns` | HOST | ? | Not individually audited |
| `appium:language` | DEVICE | ? | Not individually audited |
| `appium:locale` | DEVICE | ? | Not individually audited |
| `appium:localizableStringsDir` | APP | ? | Not individually audited |
| `appium:maxTypingFrequency` | INPUT | ? | Not individually audited |
| `appium:mjpegScreenshotUrl` | OBS | ? | Not individually audited |
| `appium:mjpegServerPort` | OBS | ? | Not individually audited |
| `appium:nativeWebTap` | WEB | ? | Not individually audited |
| `appium:nativeWebTapStrict` | WEB | ? | Not individually audited |
| `appium:newCommandTimeout` | SESSION | ? | Not individually audited |
| `appium:noReset` | APP | U | true rejected; false/omitted does not implement reset; [source](src/index.ts#L101-L107), [baseline](COMPATIBILITY.md) |
| `appium:orientation` | DEVICE | ? | Not individually audited |
| `appium:otherApps` | APP | ? | Not individually audited |
| `appium:permissions` | DEVICE | ? | Not individually audited |
| `appium:platformVersion` | DEVICE | ? | Not individually audited |
| `appium:prebuildWDA` | HOST | ? | Not individually audited |
| `appium:prebuiltWDAPath` | HOST | ? | Not individually audited |
| `appium:printPageSourceOnFindFailure` | AX | ? | Not individually audited |
| `appium:processArguments` | APP | ? | Not individually audited |
| `appium:reduceMotion` | DEVICE | ? | Not individually audited |
| `appium:reduceTransparency` | DEVICE | ? | Not individually audited |
| `appium:resetLocationService` | DEVICE | ? | Not individually audited |
| `appium:resetOnSessionStartOnly` | APP | ? | Not individually audited |
| `appium:resultBundlePath` | HOST | ? | Not individually audited |
| `appium:resultBundleVersion` | HOST | ? | Not individually audited |
| `appium:safariAllowPopups` | WEB | ? | Not individually audited |
| `appium:safariGarbageCollect` | WEB | ? | Not individually audited |
| `appium:safariGlobalPreferences` | WEB | ? | Not individually audited |
| `appium:safariIgnoreFraudWarning` | WEB | ? | Not individually audited |
| `appium:safariIgnoreWebHostnames` | WEB | ? | Not individually audited |
| `appium:safariInitialUrl` | WEB | ? | Not individually audited |
| `appium:safariLogAllCommunication` | WEB | ? | Not individually audited |
| `appium:safariLogAllCommunicationHexDump` | WEB | ? | Not individually audited |
| `appium:safariOpenLinksInBackground` | WEB | ? | Not individually audited |
| `appium:safariWebInspectorMaxFrameLength` | WEB | ? | Not individually audited |
| `appium:scaleFactor` | DEVICE | ? | Not individually audited |
| `appium:screenshotQuality` | OBS | ? | Not individually audited |
| `appium:sendKeyStrategy` | INPUT | ? | Not individually audited |
| `appium:shouldTerminateApp` | APP | ? | Not individually audited |
| `appium:shouldUseSingletonTestManager` | HOST | ? | Not individually audited |
| `appium:showIOSLog` | OBS | ? | Not individually audited |
| `appium:showSafariConsoleLog` | WEB | ? | Not individually audited |
| `appium:showSafariNetworkLog` | WEB | ? | Not individually audited |
| `appium:showXcodeLog` | HOST | ? | Not individually audited |
| `appium:shutdownOtherSimulators` | DEVICE | ? | Not individually audited |
| `appium:simulatorDevicesSetPath` | HOST | ? | Not individually audited |
| `appium:simulatorLogLevel` | OBS | ? | Not individually audited |
| `appium:simulatorPasteboardAutomaticSync` | DEVICE | ? | Not individually audited |
| `appium:simulatorStartupTimeout` | HOST | ? | Not individually audited |
| `appium:simulatorTracePointer` | DEVICE | ? | Not individually audited |
| `appium:simulatorWindowCenter` | DEVICE | ? | Not individually audited |
| `appium:skipLogCapture` | OBS | ? | Not individually audited |
| `appium:skipSyncUiDialogTranslation` | DEVICE | ? | Not individually audited |
| `appium:skipTriggerInputEventAfterSendkeys` | INPUT | ? | Not individually audited |
| `appium:udid` | DEVICE | ? | Not individually audited |
| `appium:updatedWDABundleId` | HOST | ? | Not individually audited |
| `appium:updatedWDABundleIdSuffix` | HOST | ? | Not individually audited |
| `appium:useJSONSource` | AX | ? | Not individually audited |
| `appium:useNativeCachingStrategy` | AX | ? | Not individually audited |
| `appium:useNewWDA` | HOST | ? | Not individually audited |
| `appium:usePrebuiltWDA` | HOST | ? | Not individually audited |
| `appium:usePreinstalledWDA` | HOST | ? | Not individually audited |
| `appium:useXctestrunFile` | HOST | ? | Not individually audited |
| `appium:waitForIdleTimeout` | SESSION | ? | Not individually audited |
| `appium:wdaBaseUrl` | HOST | ? | Not individually audited |
| `appium:wdaBindingIP` | HOST | ? | Not individually audited |
| `appium:wdaConnectionTimeout` | HOST | ? | Not individually audited |
| `appium:wdaEventloopIdleDelay` | HOST | ? | Not individually audited |
| `appium:wdaLaunchTimeout` | HOST | ? | Not individually audited |
| `appium:wdaLocalPort` | HOST | ? | Not individually audited |
| `appium:wdaRemotePort` | HOST | ? | Not individually audited |
| `appium:wdaStartupRetries` | HOST | ? | Not individually audited |
| `appium:wdaStartupRetryInterval` | HOST | ? | Not individually audited |
| `appium:webDriverAgentUrl` | HOST | ? | Not individually audited |
| `appium:webviewAtomWaitTimeout` | WEB | ? | Not individually audited |
| `appium:webviewConnectRetries` | WEB | ? | Not individually audited |
| `appium:webviewConnectTimeout` | WEB | ? | Not individually audited |
| `appium:xcodeConfigFile` | HOST | ? | Not individually audited |
| `appium:xcodeOrgId` | HOST | ? | Not individually audited |
| `appium:xcodeSigningId` | HOST | ? | Not individually audited |
| `browserName` | WEB | ? | Not individually audited |
| `pageLoadStrategy` | WEB | ? | Not individually audited |
| `platformName` | SESSION | L | iOS baseline; [baseline](COMPATIBILITY.md), [session e2e](tests/e2e/session-isolation.mjs#L11-L25) |

### Additional generic capability identifiers

The union of locked BaseDriver [STANDARD_CAPS](https://github.com/appium/appium/blob/19b5d082d57bad563511d5120ef7fd8da63788b3/packages/base-driver/lib/basedriver/capabilities.ts) and locked @appium/types 3.0.0 [BASE_DESIRED_CAP_CONSTRAINTS](https://github.com/appium/appium/blob/19b5d082d57bad563511d5120ef7fd8da63788b3/packages/types/lib/constraints.ts), plus `appium:options`. Names already in the XCUITest list above are not duplicated. This is not a complete list of dynamically accepted vendor capabilities; constraint registration is not behavior.

| Identifier | Backend group | Status | Evidence / qualification |
|---|---|---|---|
| `acceptInsecureCerts` | WEB | ? | Static identifier; not individually audited |
| `appium:options` | SESSION | ? | Static identifier; not individually audited |
| `browserVersion` | WEB | ? | Static identifier; not individually audited |
| `proxy` | WEB | ? | Static identifier; not individually audited |
| `setWindowRect` | WEB | ? | Static identifier; not individually audited |
| `strictFileInteractability` | INPUT | ? | Static identifier; not individually audited |
| `timeouts` | SESSION | ? | Static identifier; not individually audited |
| `unhandledPromptBehavior` | DEVICE | ? | Static identifier; not individually audited |
| `userAgent` | WEB | ? | Static identifier; not individually audited |
| `webSocketUrl` | BIDI | ? | Static identifier; not individually audited |

### Target-only extensions

| Identifier | Backend group | Status | Evidence / qualification |
|---|---|---|---|
| `appium:x86simExecutable` | HOST | P | local executable path; [source](src/index.ts#L115-L123), [unit tests](tests/unit/driver.test.ts#L411-L413); successful nondefault override not audited |
| `appium:x86simTimeoutMs` | HOST | P | positive integer CLI timeout; [source](src/index.ts#L115-L123); live override not audited |
| `appium:x86simWebInspector` | WEB | L | opt-in Safari discovery/bridge; [baseline](COMPATIBILITY.md), [inspector e2e](tests/e2e/web-inspector.mjs#L102-L135) |

## Locator strategies

Each native strategy heading from the [XCUITest locator reference](https://github.com/appium/appium-xcuitest-driver/blob/827b353ab884172e6a29f02116d51427c992ddcd/docs/reference/locator-strategies.md), plus the target's Safari CSS strategy. Scoped element searches are separately rejected; see HTTP rows.

| Identifier | Backend group | Status | Evidence / qualification |
|---|---|---|---|
| `Class Name` | AX | L | only TextField and Button approximations; [baseline](COMPATIBILITY.md), [catalog e2e](tests/e2e/uikit-catalog.mjs#L27-L79), [inspector e2e](tests/e2e/web-inspector.mjs#L125-L135) |
| `Name` | AX | U | [driver source](src/index.ts#L220-L251), [baseline](COMPATIBILITY.md) |
| `Id` | AX | U | [driver source](src/index.ts#L220-L251), [baseline](COMPATIBILITY.md) |
| `Accessibility Id` | AX | L | snapshot ID or label exact match; [baseline](COMPATIBILITY.md), [catalog e2e](tests/e2e/uikit-catalog.mjs#L27-L79), [inspector e2e](tests/e2e/web-inspector.mjs#L125-L135) |
| `Predicate String` | AX | U | [driver source](src/index.ts#L220-L251), [baseline](COMPATIBILITY.md) |
| `Class Chain` | AX | U | [driver source](src/index.ts#L220-L251), [baseline](COMPATIBILITY.md) |
| `XPath` | AX | U | [driver source](src/index.ts#L220-L251), [baseline](COMPATIBILITY.md) |
| `CSS selector` (Safari web) | AX | L | attached Safari only; [baseline](COMPATIBILITY.md), [inspector e2e](tests/e2e/web-inspector.mjs#L102-L135) |

## Settings

Each heading in the [XCUITest settings reference](https://github.com/appium/appium-xcuitest-driver/blob/827b353ab884172e6a29f02116d51427c992ddcd/docs/reference/settings.md). This is the documented settings list, not a claim that the generic Settings API honors an XCUITest setting.

| Identifier | Backend group | Status | Evidence / qualification |
|---|---|---|---|
| `acceptAlertButtonSelector` | DEVICE | ? | Not individually audited |
| `accessibilityDeadline` | AX | ? | Not individually audited |
| `activeAppDetectionPoint` | SESSION | ? | Not individually audited |
| `animationCoolOffTimeout` | SESSION | ? | Not individually audited |
| `autoClickAlertSelector` | DEVICE | ? | Not individually audited |
| `boundElementsByIndex` | AX | ? | Not individually audited |
| `currentDisplayId` | DEVICE | ? | Not individually audited |
| `defaultActiveApplication` | DEVICE | ? | Not individually audited |
| `dismissAlertButtonSelector` | DEVICE | ? | Not individually audited |
| `elementResponseAttributes` | AX | ? | Not individually audited |
| `enforceCustomSnapshots` | AX | ? | Not individually audited |
| `includeCustomActionsInPageSource` | AX | ? | Not individually audited |
| `includeHittableInPageSource` | AX | ? | Not individually audited |
| `includeMinMaxValueInPageSource` | AX | ? | Not individually audited |
| `includeNativeAccessibilityElementInPageSource` | AX | ? | Not individually audited |
| `keyboardAutocorrection` | INPUT | ? | Not individually audited |
| `keyboardPrediction` | INPUT | ? | Not individually audited |
| `keyboardWaitTimeout` | INPUT | ? | Not individually audited |
| `limitXPathContextScope` | AX | ? | Not individually audited |
| `maxTypingFrequency` | INPUT | ? | Not individually audited |
| `mjpegFixOrientation` | OBS | ? | Not individually audited |
| `mjpegServerFramerate` | OBS | ? | Not individually audited |
| `mjpegServerScreenshotQuality` | OBS | ? | Not individually audited |
| `mjpegScalingFactor` | OBS | ? | Not individually audited |
| `nativeWebTap` | WEB | ? | Not individually audited |
| `nativeWebTapStrict` | WEB | ? | Not individually audited |
| `pageSourceExcludedAttributes` | AX | ? | Not individually audited |
| `reduceMotion` | DEVICE | ? | Not individually audited |
| `respectSystemAlerts` | DEVICE | ? | Not individually audited |
| `screenshotOrientation` | OBS | ? | Not individually audited |
| `screenshotQuality` | OBS | ? | Not individually audited |
| `shouldUseCompactResponses` | AX | ? | Not individually audited |
| `skipDocumentsContainerCheck` | DEVICE | ? | Not individually audited |
| `snapshotMaxChildren` | AX | ? | Not individually audited |
| `snapshotMaxDepth` | AX | ? | Not individually audited |
| `useClearTextShortcut` | INPUT | ? | Not individually audited |
| `useFirstMatch` | AX | ? | Not individually audited |
| `useJSONSource` | AX | ? | Not individually audited |
| `waitForIdleTimeout` | SESSION | ? | Not individually audited |
| `webInspectorSettings` | WEB | ? | Not individually audited |
| `webScreenshotMode` | WEB | ? | Not individually audited |

## Native element attributes

Each heading in the [XCUITest element attributes reference](https://github.com/appium/appium-xcuitest-driver/blob/827b353ab884172e6a29f02116d51427c992ddcd/docs/reference/element-attributes.md). Status concerns `getAttribute`, not similarly named dedicated WebDriver endpoints; the latter have their own HTTP rows.

| Identifier | Backend group | Status | Evidence / qualification |
|---|---|---|---|
| `type` | AX | U | non-value name rejected; [source](src/index.ts#L328-L330) |
| `name` | AX | U | non-value name rejected; [source](src/index.ts#L328-L330) |
| `value` | AX | L | snapshot value only; [baseline](COMPATIBILITY.md), [catalog e2e](tests/e2e/uikit-catalog.mjs#L44-L102), [inspector e2e](tests/e2e/web-inspector.mjs#L127-L134) |
| `placeholderValue` | AX | U | non-value name rejected; [source](src/index.ts#L328-L330) |
| `minValue` | AX | U | non-value name rejected; [source](src/index.ts#L328-L330) |
| `maxValue` | AX | U | non-value name rejected; [source](src/index.ts#L328-L330) |
| `enabled` | AX | U | non-value name rejected; [source](src/index.ts#L328-L330) |
| `selected` | AX | U | non-value name rejected; [source](src/index.ts#L328-L330) |
| `focused` | AX | U | non-value name rejected; [source](src/index.ts#L328-L330) |
| `hittable` | AX | U | non-value name rejected; [source](src/index.ts#L328-L330) |
| `accessible` | AX | U | non-value name rejected; [source](src/index.ts#L328-L330) |
| `nativeAccessibilityElement` | AX | U | non-value name rejected; [source](src/index.ts#L328-L330) |
| `index` | AX | U | non-value name rejected; [source](src/index.ts#L328-L330) |
| `rect` | AX | U | non-value name rejected; [source](src/index.ts#L328-L330) |
| `traits` | AX | U | non-value name rejected; [source](src/index.ts#L328-L330) |
| `customActions` | AX | U | non-value name rejected; [source](src/index.ts#L328-L330) |

## BiDi command identifiers

Each command from locked BaseDriver [BIDI_COMMANDS](https://github.com/appium/appium/blob/19b5d082d57bad563511d5120ef7fd8da63788b3/packages/base-driver/lib/protocol/bidi-commands/index.ts); this is its static generic protocol map, not an XCUITest-specific completeness claim. [Baseline](COMPATIBILITY.md) says there is no target BiDi support; individual commands remain unassessed rather than inferring dispatch from their registration. Generic BaseDriver events and dynamic/plugin commands are not enumerated here; the separate XCUITest documentation surface follows.

| Identifier | Backend group | Status | Evidence / qualification |
|---|---|---|---|
| `session.status` | BIDI | ? | `bidiStatus`; not individually audited |
| `session.new` | BIDI | ? | `bidiSessionNew`; not individually audited |
| `session.end` | BIDI | ? | `bidiSessionEnd`; not individually audited |
| `session.subscribe` | BIDI | ? | `bidiSubscribe`; not individually audited |
| `session.unsubscribe` | BIDI | ? | `bidiUnsubscribe`; not individually audited |
| `browser.close` | BIDI | ? | `bidiBrowserClose`; not individually audited |
| `browser.createUserContext` | BIDI | ? | `bidiBrowserCreateUserContext`; not individually audited |
| `browser.getClientWindows` | BIDI | ? | `bidiBrowserGetClientWindows`; not individually audited |
| `browser.getUserContexts` | BIDI | ? | `bidiBrowserGetUserContexts`; not individually audited |
| `browser.removeUserContext` | BIDI | ? | `bidiBrowserRemoveUserContext`; not individually audited |
| `browser.setClientWindowState` | BIDI | ? | `bidiBrowserSetClientWindowState`; not individually audited |
| `browser.setDownloadBehavior` | BIDI | ? | `bidiBrowserSetDownloadBehavior`; not individually audited |
| `browsingContext.activate` | BIDI | ? | `bidiBrowsingContextActivate`; not individually audited |
| `browsingContext.captureScreenshot` | BIDI | ? | `bidiBrowsingContextCaptureScreenshot`; not individually audited |
| `browsingContext.close` | BIDI | ? | `bidiBrowsingContextClose`; not individually audited |
| `browsingContext.create` | BIDI | ? | `bidiBrowsingContextCreate`; not individually audited |
| `browsingContext.getTree` | BIDI | ? | `bidiBrowsingContextGetTree`; not individually audited |
| `browsingContext.handleUserPrompt` | BIDI | ? | `bidiBrowsingContextHandleUserPrompt`; not individually audited |
| `browsingContext.locateNodes` | BIDI | ? | `bidiBrowsingContextLocateNodes`; not individually audited |
| `browsingContext.navigate` | BIDI | ? | `bidiNavigate`; not individually audited |
| `browsingContext.print` | BIDI | ? | `bidiBrowsingContextPrint`; not individually audited |
| `browsingContext.reload` | BIDI | ? | `bidiBrowsingContextReload`; not individually audited |
| `browsingContext.setBypassCSP` | BIDI | ? | `bidiBrowsingContextSetBypassCSP`; not individually audited |
| `browsingContext.setViewport` | BIDI | ? | `bidiBrowsingContextSetViewport`; not individually audited |
| `browsingContext.startScreencast` | BIDI | ? | `bidiBrowsingContextStartScreencast`; not individually audited |
| `browsingContext.stopScreencast` | BIDI | ? | `bidiBrowsingContextStopScreencast`; not individually audited |
| `browsingContext.traverseHistory` | BIDI | ? | `bidiBrowsingContextTraverseHistory`; not individually audited |
| `emulation.setForcedColorsModeThemeOverride` | BIDI | ? | `bidiEmulationSetForcedColorsModeThemeOverride`; not individually audited |
| `emulation.setGeolocationOverride` | BIDI | ? | `bidiEmulationSetGeolocationOverride`; not individually audited |
| `emulation.setLocaleOverride` | BIDI | ? | `bidiEmulationSetLocaleOverride`; not individually audited |
| `emulation.setMediaFeaturesOverride` | BIDI | ? | `bidiEmulationSetMediaFeaturesOverride`; not individually audited |
| `emulation.setNetworkConditions` | BIDI | ? | `bidiEmulationSetNetworkConditions`; not individually audited |
| `emulation.setScreenSettingsOverride` | BIDI | ? | `bidiEmulationSetScreenSettingsOverride`; not individually audited |
| `emulation.setScreenOrientationOverride` | BIDI | ? | `bidiEmulationSetScreenOrientationOverride`; not individually audited |
| `emulation.setUserAgentOverride` | BIDI | ? | `bidiEmulationSetUserAgentOverride`; not individually audited |
| `emulation.setViewportMetaOverride` | BIDI | ? | `bidiEmulationSetViewportMetaOverride`; not individually audited |
| `emulation.setScriptingEnabled` | BIDI | ? | `bidiEmulationSetScriptingEnabled`; not individually audited |
| `emulation.setScrollbarTypeOverride` | BIDI | ? | `bidiEmulationSetScrollbarTypeOverride`; not individually audited |
| `emulation.setTimezoneOverride` | BIDI | ? | `bidiEmulationSetTimezoneOverride`; not individually audited |
| `emulation.setTouchOverride` | BIDI | ? | `bidiEmulationSetTouchOverride`; not individually audited |
| `network.addDataCollector` | BIDI | ? | `bidiNetworkAddDataCollector`; not individually audited |
| `network.addIntercept` | BIDI | ? | `bidiNetworkAddIntercept`; not individually audited |
| `network.continueRequest` | BIDI | ? | `bidiNetworkContinueRequest`; not individually audited |
| `network.continueResponse` | BIDI | ? | `bidiNetworkContinueResponse`; not individually audited |
| `network.continueWithAuth` | BIDI | ? | `bidiNetworkContinueWithAuth`; not individually audited |
| `network.disownData` | BIDI | ? | `bidiNetworkDisownData`; not individually audited |
| `network.failRequest` | BIDI | ? | `bidiNetworkFailRequest`; not individually audited |
| `network.getData` | BIDI | ? | `bidiNetworkGetData`; not individually audited |
| `network.provideResponse` | BIDI | ? | `bidiNetworkProvideResponse`; not individually audited |
| `network.removeDataCollector` | BIDI | ? | `bidiNetworkRemoveDataCollector`; not individually audited |
| `network.removeIntercept` | BIDI | ? | `bidiNetworkRemoveIntercept`; not individually audited |
| `network.setCacheBehavior` | BIDI | ? | `bidiNetworkSetCacheBehavior`; not individually audited |
| `network.setExtraHeaders` | BIDI | ? | `bidiNetworkSetExtraHeaders`; not individually audited |
| `script.addPreloadScript` | BIDI | ? | `bidiScriptAddPreloadScript`; not individually audited |
| `script.callFunction` | BIDI | ? | `bidiScriptCallFunction`; not individually audited |
| `script.disown` | BIDI | ? | `bidiScriptDisown`; not individually audited |
| `script.evaluate` | BIDI | ? | `bidiScriptEvaluate`; not individually audited |
| `script.getRealms` | BIDI | ? | `bidiScriptGetRealms`; not individually audited |
| `script.removePreloadScript` | BIDI | ? | `bidiScriptRemovePreloadScript`; not individually audited |
| `storage.getCookies` | BIDI | ? | `bidiStorageGetCookies`; not individually audited |
| `storage.setCookie` | BIDI | ? | `bidiStorageSetCookie`; not individually audited |
| `storage.deleteCookies` | BIDI | ? | `bidiStorageDeleteCookies`; not individually audited |
| `input.performActions` | BIDI | ? | `bidiInputPerformActions`; not individually audited |
| `input.releaseActions` | BIDI | ? | `bidiInputReleaseActions`; not individually audited |
| `input.setFiles` | BIDI | ? | `bidiInputSetFiles`; not individually audited |
| `webExtension.install` | BIDI | ? | `bidiWebExtensionInstall`; not individually audited |
| `webExtension.uninstall` | BIDI | ? | `bidiWebExtensionUninstall`; not individually audited |

## XCUITest BiDi documented events

The [pinned XCUITest BiDi reference](https://github.com/appium/appium-xcuitest-driver/blob/827b353ab884172e6a29f02116d51427c992ddcd/docs/reference/bidi.md) has an Events section and no separate Commands section. Rows are the level-three event headings whose CDDL `method` matches; `?` means not individually audited on apm2xsm, not that upstream event behavior is available. The CDDL declaration spells `log.entryAded` once; its heading and wire `method` are `log.entryAdded`, which is the identifier catalogued here. These are event IDs, separate from the generic BaseDriver command map above.

| Identifier | Backend group | Status | Evidence / qualification |
|---|---|---|---|
| `log.entryAdded` | BIDI | ? | [upstream BiDi reference](https://github.com/appium/appium-xcuitest-driver/blob/827b353ab884172e6a29f02116d51427c992ddcd/docs/reference/bidi.md); not individually audited |
| `appium:xcuitest.contextUpdated` | BIDI | ? | [upstream BiDi reference](https://github.com/appium/appium-xcuitest-driver/blob/827b353ab884172e6a29f02116d51427c992ddcd/docs/reference/bidi.md); not individually audited |
| `appium:mediaStream.started` | BIDI | ? | [upstream BiDi reference](https://github.com/appium/appium-xcuitest-driver/blob/827b353ab884172e6a29f02116d51427c992ddcd/docs/reference/bidi.md); not individually audited |
| `appium:mediaStream.units` | BIDI | ? | [upstream BiDi reference](https://github.com/appium/appium-xcuitest-driver/blob/827b353ab884172e6a29f02116d51427c992ddcd/docs/reference/bidi.md); not individually audited |
| `appium:mediaStream.formatChanged` | BIDI | ? | [upstream BiDi reference](https://github.com/appium/appium-xcuitest-driver/blob/827b353ab884172e6a29f02116d51427c992ddcd/docs/reference/bidi.md); not individually audited |
| `appium:mediaStream.ended` | BIDI | ? | [upstream BiDi reference](https://github.com/appium/appium-xcuitest-driver/blob/827b353ab884172e6a29f02116d51427c992ddcd/docs/reference/bidi.md); not individually audited |
| `appium:xcuitest.networkMonitor` | BIDI | ? | [upstream BiDi reference](https://github.com/appium/appium-xcuitest-driver/blob/827b353ab884172e6a29f02116d51427c992ddcd/docs/reference/bidi.md); not individually audited |
| `appium:xcuitest.systemMonitor` | BIDI | ? | [upstream BiDi reference](https://github.com/appium/appium-xcuitest-driver/blob/827b353ab884172e6a29f02116d51427c992ddcd/docs/reference/bidi.md); not individually audited |

### Documented log entry types

These are six `log.entryAdded` payload type values, not six additional event methods. They are individually unassessed; they are counted separately from event IDs.

| Identifier | Backend group | Status | Evidence / qualification |
|---|---|---|---|
| `log.entryAdded / type=crashlog` | BIDI | ? | [upstream BiDi reference](https://github.com/appium/appium-xcuitest-driver/blob/827b353ab884172e6a29f02116d51427c992ddcd/docs/reference/bidi.md); not individually audited |
| `log.entryAdded / type=syslog` | BIDI | ? | [upstream BiDi reference](https://github.com/appium/appium-xcuitest-driver/blob/827b353ab884172e6a29f02116d51427c992ddcd/docs/reference/bidi.md); not individually audited |
| `log.entryAdded / type=safariConsole` | BIDI | ? | [upstream BiDi reference](https://github.com/appium/appium-xcuitest-driver/blob/827b353ab884172e6a29f02116d51427c992ddcd/docs/reference/bidi.md); not individually audited |
| `log.entryAdded / type=safariNetwork` | BIDI | ? | [upstream BiDi reference](https://github.com/appium/appium-xcuitest-driver/blob/827b353ab884172e6a29f02116d51427c992ddcd/docs/reference/bidi.md); not individually audited |
| `log.entryAdded / type=performance` | BIDI | ? | [upstream BiDi reference](https://github.com/appium/appium-xcuitest-driver/blob/827b353ab884172e6a29f02116d51427c992ddcd/docs/reference/bidi.md); not individually audited |
| `log.entryAdded / type=server` | BIDI | ? | [upstream BiDi reference](https://github.com/appium/appium-xcuitest-driver/blob/827b353ab884172e6a29f02116d51427c992ddcd/docs/reference/bidi.md); not individually audited |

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

| Backend group | Row assignments |
|---|---:|
| SESSION — Appium protocol and session control | 23 |
| AX — Accessibility hierarchy and element identity | 75 |
| INPUT — W3C input, touch and keyboard | 35 |
| WEB — WebKit Inspector and browser contexts | 93 |
| APP — App lifecycle and data isolation | 45 |
| DEVICE — Simulator and device services | 119 |
| OBS — Media, logs and diagnostics | 44 |
| HOST — XCTest, WDA and host integration | 48 |
| BIDI — BiDi protocol and events | 82 |

Total catalog rows: 559; total group assignments: 564; rows with multiple groups: 5.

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
