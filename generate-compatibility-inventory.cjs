// Rebuild the pinned, identifier-only catalog; requires gh and installed lockfile dependencies.
const fs = require('node:fs');
const path = require('node:path');
const {execFileSync} = require('node:child_process');
const ts = require('typescript');
const {METHOD_MAP, BIDI_COMMANDS, STANDARD_CAPS} = require('./node_modules/@appium/base-driver');
const {BASE_DESIRED_CAP_CONSTRAINTS} = require('./node_modules/@appium/types');
const lock = require('./package-lock.json');
for (const name of ['@appium/base-driver', '@appium/types', 'typescript']) {
  const installed = require(`./node_modules/${name}/package.json`).version;
  const locked = lock.packages[`node_modules/${name}`]?.version;
  if (!locked || installed !== locked) throw new Error(`${name}: installed ${installed}, lockfile ${locked}`);
}

const sha = '827b353ab884172e6a29f02116d51427c992ddcd';
const upstream = `https://github.com/appium/appium-xcuitest-driver/blob/${sha}`;
const baseSha = '19b5d082d57bad563511d5120ef7fd8da63788b3';
const baseUrl = `https://github.com/appium/appium/blob/${baseSha}/packages/base-driver/lib/protocol`;
const fetch = p => {
  const json = JSON.parse(execFileSync('gh', ['api', `repos/appium/appium-xcuitest-driver/contents/${p}?ref=${sha}`], {encoding: 'utf8', maxBuffer: 8e6}));
  return Buffer.from(json.content, 'base64').toString('utf8');
};
const docs = Object.fromEntries(['capabilities', 'settings', 'element-attributes', 'locator-strategies', 'execute-methods', 'commands', 'bidi'].map(n => [n, fetch(`docs/reference/${n}.md`)]));
const methodMap = fetch('lib/method-map.ts');
const executeMap = fetch('lib/execute-method-map.ts');
const getObject = (source, name) => {
  const ast = ts.createSourceFile('map.ts', source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
  let result;
  const walk = n => {
    if (ts.isVariableDeclaration(n) && n.name.getText(ast) === name) {
      let v = n.initializer;
      while (v && (ts.isAsExpression(v) || ts.isSatisfiesExpression(v))) v = v.expression;
      if (v && ts.isObjectLiteralExpression(v)) result = v;
    }
    ts.forEachChild(n, walk);
  };
  walk(ast);
  if (!result) throw new Error(`Missing ${name}`);
  const pairs = o => o.properties.map(p => {
    if (!ts.isPropertyAssignment(p) || !(ts.isIdentifier(p.name) || ts.isStringLiteral(p.name))) {
      throw new Error(`Unsupported map syntax: ${p.getText(ast).slice(0, 100)}`);
    }
    return [p.name.text, p.initializer];
  });
  return {ast, pairs, object: result};
};
const mm = getObject(methodMap, 'newMethodMap');
const em = getObject(executeMap, 'executeMethodMap');
const str = node => ts.isStringLiteral(node) ? node.text : undefined;
const commandOf = (obj, map) => {
  if (!ts.isObjectLiteralExpression(obj)) throw new Error('Unresolved command definition');
  const field = map.pairs(obj).find(([key]) => key === 'command');
  const val = field && str(field[1]);
  if (!val) throw new Error('Unresolved command name');
  return val;
};
const records = new Map();
const families = [
  ['W3C', 'w3c', 'W3C_ROUTES'],
  ['JSONWP', 'jsonwp', 'JSONWP_ROUTES'],
  ['MJSONWP', 'mjsonwp', 'MJSONWP_ROUTES'],
  ['Appium', 'appium', 'APPIUM_ROUTES'],
  ['Appium device', 'appium-device', 'APPIUM_DEVICE_ROUTES'],
  ['spec extensions', 'extensions/index', 'EXTENSION_ROUTES'],
];
const effective = {};
for (const [family, file, exported] of families) {
  const map = require(`./node_modules/@appium/base-driver/build/lib/protocol/routes/${file}.js`)[exported];
  if (!map) throw new Error(`Missing route family ${family}`);
  for (const [url, methods] of Object.entries(map)) effective[url] = {family, methods};
}
for (const [url, methods] of Object.entries(METHOD_MAP)) {
  for (const [verb, spec] of Object.entries(methods)) {
    if (!spec.command) throw new Error(`Unresolved base handler ${verb} ${url}`);
    const origin = effective[url];
    if (!origin || origin.methods[verb]?.command !== spec.command) throw new Error(`Unresolved base origin ${verb} ${url}`);
    records.set(`${verb} ${url}`, {verb, url, base: spec.command, family: origin.family});
  }
}
for (const [url, methods] of mm.pairs(mm.object)) {
  if (!ts.isObjectLiteralExpression(methods)) throw new Error(`Unresolved route ${url}`);
  for (const [verb, spec] of mm.pairs(methods)) {
    const key = `${verb} ${url}`;
    const record = records.get(key) || {verb, url};
    record.xcu = commandOf(spec, mm);
    records.set(key, record);
  }
}
const documentedRoutes = [];
for (const part of docs.commands.split(/^### /m).slice(1)) {
  const handler = part.match(/^`([^`]+)`/);
  const endpoint = part.match(/`(GET|POST|DELETE|PUT|PATCH)`\s+\*\*`([^`]+)`\*\*/);
  if (!handler || !endpoint) throw new Error(`Unresolved documented command: ${part.slice(0, 100)}`);
  const [,verb,url] = endpoint;
  const key = `${verb} ${url}`;
  const record = records.get(key) || {verb,url};
  record.doc = handler[1];
  records.set(key, record);
  documentedRoutes.push(key);
}
const livePaths = new Set([
  'POST /session', 'DELETE /session/:sessionId',
  'POST /session/:sessionId/element', 'POST /session/:sessionId/elements',
  'POST /session/:sessionId/element/:elementId/click',
  'POST /session/:sessionId/element/:elementId/clear',
  'POST /session/:sessionId/element/:elementId/value',
  'GET /session/:sessionId/element/:elementId/text',
  'GET /session/:sessionId/element/:elementId/attribute/:name',
  'GET /session/:sessionId/element/:elementId/rect',
  'GET /session/:sessionId/element/:elementId/displayed',
  'POST /session/:sessionId/url', 'GET /session/:sessionId/url',
  'GET /session/:sessionId/contexts', 'GET /session/:sessionId/context',
  'POST /session/:sessionId/context', 'GET /session/:sessionId/source',
  'POST /session/:sessionId/appium/device/activate_app',
  'POST /session/:sessionId/appium/device/app_installed',
  'POST /session/:sessionId/appium/device/terminate_app',
  'POST /session/:sessionId/appium/device/app_state',
  'GET /session/:sessionId/screenshot', 'POST /session/:sessionId/actions',
  'DELETE /session/:sessionId/actions'
]);
const notes = {
  createSession:'session', deleteSession:'session', findElement:'find', findElements:'find',
  click:'element', clear:'element', setValue:'element', getText:'element', getAttribute:'element',
  getElementRect:'element', elementDisplayed:'element', setUrl:'safari', getUrl:'safari',
  getContexts:'context', getCurrentContext:'context', setContext:'context', getPageSource:'inspector',
  activateApp:'lifecycle', isAppInstalled:'lifecycle', terminateApp:'lifecycle', queryAppState:'lifecycle',
  getScreenshot:'element', performActions:'actions', releaseActions:'actions'
};
const info = {
  session:'[baseline](COMPATIBILITY.md), [session e2e](tests/e2e/session-isolation.mjs#L11-L25)',
  find:'[baseline](COMPATIBILITY.md), [catalog e2e](tests/e2e/uikit-catalog.mjs#L27-L79), [inspector e2e](tests/e2e/web-inspector.mjs#L125-L135)',
  element:'[baseline](COMPATIBILITY.md), [catalog e2e](tests/e2e/uikit-catalog.mjs#L44-L102), [inspector e2e](tests/e2e/web-inspector.mjs#L127-L134)',
  safari:'[baseline](COMPATIBILITY.md), [Safari e2e](tests/e2e/safari-search.mjs#L16-L48)',
  context:'[baseline](COMPATIBILITY.md), [context e2e](tests/e2e/native-context.mjs#L16-L24), [inspector e2e](tests/e2e/web-inspector.mjs#L120-L124)',
  inspector:'[baseline](COMPATIBILITY.md), [inspector e2e](tests/e2e/web-inspector.mjs#L102-L135)',
  lifecycle:'[baseline](COMPATIBILITY.md), [lifecycle e2e](tests/e2e/app-lifecycle.mjs#L12-L38)',
  actions:'[baseline](COMPATIBILITY.md), [catalog e2e](tests/e2e/uikit-catalog.mjs#L56-L115)',
  code:'[driver source](src/index.ts#L220-L251), [baseline](COMPATIBILITY.md)'
};
const httpCases = {
  createSession:'successful iOS session', deleteSession:'session cleanup',
  findElement:'native lookup; attached Safari CSS', findElements:'native class list; attached Safari CSS list',
  click:'native UIKitCatalog button', clear:'native alert text field', setValue:'native alert text field',
  getText:'native button text; attached Safari innerText', getAttribute:'native `value` only',
  getElementRect:'native text field frame', elementDisplayed:'native alert button; frame intersection approximation',
  setUrl:'Safari HTTP(S) URL', getUrl:'Safari URL with search query', getContexts:'native and discovered Safari contexts',
  getCurrentContext:'native and attached Safari context', setContext:'native and attached Safari context switch',
  getPageSource:'attached Safari page HTML only; native rejected',
  activateApp:'installed UIKitCatalog launch', isAppInstalled:'installed and absent bundle; [catalog e2e](tests/e2e/uikit-catalog.mjs#L39-L41)',
  terminateApp:'running and stopped app', queryAppState:'foreground and stopped app',
  getScreenshot:'PNG signature; [session e2e](tests/e2e/session-isolation.mjs#L45-L46)',
  performActions:'single viewport tap and paired keys; limited sequences only',
  releaseActions:'returns after completed action; no held-input release semantics; [source](src/index.ts#L584-L587)'
};
const sorted = a => [...a].sort();
const esc = s => String(s).replace(/\|/g, '\\|');
let text = '';
const add = s => {text += s + '\n';};
const counts = {};
const groupNames = {
  SESSION:'Appium protocol and session control',
  AX:'Accessibility hierarchy and element identity',
  INPUT:'W3C input, touch and keyboard',
  WEB:'WebKit Inspector and browser contexts',
  APP:'App lifecycle and data isolation',
  DEVICE:'Simulator and device services',
  OBS:'Media, logs and diagnostics',
  HOST:'XCTest, WDA and host integration',
  BIDI:'BiDi protocol and events',
};
const groupCounts = Object.fromEntries(Object.keys(groupNames).map(group => [group, 0]));
let multiGroupRows = 0;
const bareId = id => String(id).replace(/^`|`$/g, '').replace(/ \\(Safari web\\)$/, '');
const dependencyGroups = (section, id, context = {}) => {
  const name = bareId(id);
  if (/^BiDi$|^XCUITest BiDi/.test(section)) return ['BIDI'];
  if (section === 'HTTP') {
    const operation = `${context.url || ''} ${context.handler || ''} ${name}`;
    if (/\/source$/.test(context.url || '')) return ['AX', 'WEB'];
    if (/\/(?:element|elements)(?:\/|$)|findElement|findElements|elementDisplayed|getAttribute|getElementRect/.test(operation)) return ['AX'];
    if (/\/(?:actions|keys|keyboard)(?:\/|$)|performActions|releaseActions|pressKey|releaseKey/.test(operation)) return ['INPUT'];
    if (/\/(?:context|contexts|url|window|cookie|cookies|frame|fedcm|storageaccess|webauthn|secure-payment-confirmation|execute\/async|title|print|refresh|forward|back|cdp)(?:\/|$)|getContexts|getCurrentContext|setContext|setUrl|getUrl|executeAsync|executeSync/.test(operation)) return ['WEB'];
    if (/screenshot|recording|\/logs?(?:\/|$)|getLog|logEvent/.test(operation)) return ['OBS'];
    if (/appium\/device\/(?:activate_app|app_installed|terminate_app|app_state)|launchApp|activateApp|terminateApp|queryAppState|isAppInstalled/.test(operation)) return ['APP'];
    if (/\/(?:sensor|pressuresource|privacy|orientation|rotation|location|alert)(?:\/|$)|(?:permission|biometric|clipboard|pasteboard|device|simulator|lock|unlock|notification)/i.test(operation)) return ['DEVICE'];
    if (/appium\/app\/(?:background|strings)/.test(operation)) return ['APP'];
    if (/appium\/log_event|reporting\/generate_test_report/.test(operation)) return ['OBS'];
    if (/\/(?:status|timeouts|appium\/(?:capabilities|commands|extensions|settings)|custom-handlers\/set-mode|execute\/sync)$/.test(operation) ||
        /^(?:GET \/appium\/sessions|POST \/session|DELETE \/session\/:sessionId)$/.test(name)) return ['SESSION'];
    throw new Error(`Unclassified HTTP operation: ${name}`);
  }
  if (section === 'mobile') {
    if (/^mobile: (start|stop)XCTestScreenRecording$/.test(name)) return ['HOST', 'OBS'];
    if (/XCTest|AutomationSession|Certificate|Keychain/.test(name)) return ['HOST'];
    if (/Context|Safari|Web|viewportRect|viewportScreenshot|calibrateWeb/.test(name)) return name === 'mobile: viewportScreenshot' ? ['WEB', 'OBS'] : ['WEB'];
    if (/^mobile: deepLink$/.test(name)) return ['APP', 'WEB'];
    if (/^(mobile: )?(source|performAccessibilityAudit|scrollToElement|rotateElement)$/.test(name)) return ['AX'];
    if (/^(mobile: )?(tap|tapWithNumberOfTaps|doubleTap|drag|dragFromTo(?:ForDuration|WithVelocity)?|swipe|pinch|scroll|touchAndHold|twoFingerTap|forcePress|pressButton|keys|hideKeyboard|isKeyboardShown|selectPickerWheelValue|performHandGesture|performIndigoHidEvent|performIoHidEvent|rotateDigitalCrown|shake)$/.test(name)) return ['INPUT'];
    if (/App|app|File|Folder|file|folder|Keychain|Certificate/.test(name)) return ['APP'];
    if (/Recording|recording|Logs|logs|Perf|perf|Monitor|monitor|Media|media|Stream|stream|Screenshot|screenshot/.test(name)) return ['OBS'];
    if (/Location|location|Permission|permission|Biometric|biometric|Appearance|appearance|contentSize|ContentSize|Contrast|VoiceOver|voiceOver|Alert|alert|Battery|battery|Clipboard|clipboard|Pasteboard|pasteboard|Lock|lock|Unlock|unlock|Notification|notification|Device|device|Display|display|Hinge|hinge|Orientation|orientation|simctl|Siri|siri|Localization|localization|ConditionInducer|conditionInducer|MemoryWarning|PressableButtons/.test(name)) return ['DEVICE'];
    throw new Error(`Unclassified XCUITest execute method: ${name}`);
  }
  if (section === 'capabilities' || section === 'generic caps' || section === 'target caps') {
    if (/webSocketUrl|bidi/i.test(name)) return ['BIDI'];
    if (/wda|webdriveragent|xcode|xctest|provision|signing|derivedData|simulatorDevicesSetPath|simulatorStartup|keychain|keepKeyChains|customSSLCert|resultBundle|singletonTestManager|x86simExecutable|x86simTimeoutMs/i.test(name)) return ['HOST'];
    if (/webview|safari|webInspector|nativeWebTap|absoluteWeb|browserName|browserVersion|webScreenshot|fullContextList|enableAsyncExecuteFromHttps|userAgent|acceptInsecureCerts|proxy/i.test(name)) return ['WEB'];
    if (/keyboard|typing|sendKey|triggerInput/i.test(name)) return ['INPUT'];
    if (/screenshot|mjpeg|recording|logging|syslog|performance|simulatorLog|showIOSLog|skipLogCapture/i.test(name)) return ['OBS'];
    if (/^appium:(app|bundleId|otherApps|noReset|fullReset|autoLaunch|forceAppLaunch|shouldTerminateApp|enforceAppInstall|appPushTimeout|iosInstallPause|resetOnSessionStartOnly|initialDeeplinkUrl)/i.test(name)) return ['APP'];
    if (/autoFillPasswords/i.test(name)) return ['DEVICE'];
    if (/device|udid|orientation|location|permission|biometric|clipboard|pasteboard|locale|language|calendarFormat|timezone|timeZone|appearance|motion|transparency|alert|condition|headless|scaleFactor|hardwareKeyboard|platformVersion|shutdownOtherSimulators|simulatorTracePointer|simulatorWindowCenter|enforceFreshSimulatorCreation/i.test(name)) return ['DEVICE'];
    if (/localizableStringsDir|processArguments|clearSystemFiles/i.test(name)) return ['APP'];
    if (/printPageSourceOnFindFailure|useJSONSource|useNativeCachingStrategy/i.test(name)) return ['AX'];
    if (/pageLoadStrategy|setWindowRect/i.test(name)) return ['WEB'];
    if (/strictFileInteractability/i.test(name)) return ['INPUT'];
    if (/unhandledPromptBehavior|skipSyncUiDialogTranslation/i.test(name)) return ['DEVICE'];
    return ['SESSION'];
  }
  if (section === 'locators') return name === 'CSS selector' ? ['WEB'] : ['AX'];
  if (section === 'attributes') return ['AX'];
  if (section === 'settings') {
    if (/snapshot|accessibility|element|hittable|pageSource|XPath|firstMatch|compactResponses|customActions|useJSONSource/i.test(name)) return ['AX'];
    if (/keyboard|Typing|ClearText/i.test(name)) return ['INPUT'];
    if (/web|Inspector|nativeWebTap/i.test(name)) return ['WEB'];
    if (/mjpeg|screenshot/i.test(name)) return ['OBS'];
    if (/Alert|alert|DocumentsContainer|currentDisplayId|reduceMotion|defaultActiveApplication/i.test(name)) return ['DEVICE'];
    return ['SESSION'];
  }
  throw new Error(`Unclassified inventory section: ${section}`);
};
const row = (section, id, status, detail, context = {}) => {
  const groups = dependencyGroups(section, id, context);
  if (!groups.length || groups.some(group => !groupNames[group])) throw new Error(`Missing dependency group for ${section}: ${id}`);
  if (groups.length > 1) multiGroupRows++;
  for (const group of new Set(groups)) groupCounts[group]++;
  counts[section] ??= {total:0,L:0,P:0,U:0,'?':0};
  counts[section].total++; counts[section][status]++;
  add(`| ${id} | ${groups.join(', ')} | ${status} | ${detail} |`);
};
const table = () => add('| Identifier | Backend group | Status | Evidence / qualification |\n|---|---|---|---|');
const headingIds = (s, re) => [...s.matchAll(re)].map(m => m[1].trim());
add(`# Versioned compatibility inventory

Baseline date: 2026-12-15. Target: repository commit \`38c656d3c85b82e3ea6483abada84397affeeb1e\`, plus any subsequently changed working tree; verify with \`git status --short\`. Reference: [XCUITest 13.9.3](${upstream}) commit \`${sha}\`; locked [@appium/base-driver 11.0.2](${baseUrl}) package gitHead \`${baseSha}\` (see [package-lock](package-lock.json)). Appium 4.0.2 is a development dependency, not a guarantee of other installations.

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

The generator fetches exactly these nine files from the single pinned XCUITest commit via GitHub's contents API: [method-map.ts](${upstream}/lib/method-map.ts), [execute-method-map.ts](${upstream}/lib/execute-method-map.ts), and reference pages [commands](${upstream}/docs/reference/commands.md), [execute methods](${upstream}/docs/reference/execute-methods.md), [capabilities](${upstream}/docs/reference/capabilities.md), [locators](${upstream}/docs/reference/locator-strategies.md), [settings](${upstream}/docs/reference/settings.md), [attributes](${upstream}/docs/reference/element-attributes.md), and [BiDi](${upstream}/docs/reference/bidi.md). It reads the local locked packages @appium/base-driver, @appium/types, TypeScript and package-lock.json; [base route assembly](${baseUrl}/routes/index.ts), [base BiDi assembly](${baseUrl}/bidi-commands/index.ts), [standard capabilities](https://github.com/appium/appium/blob/${baseSha}/packages/base-driver/lib/basedriver/capabilities.ts) and [generic constraints](https://github.com/appium/appium/blob/${baseSha}/packages/types/lib/constraints.ts) identify their upstream sources. Local evidence is [COMPATIBILITY.md](COMPATIBILITY.md), [driver source](src/index.ts), and the specific linked e2e/unit files.

HTTP uses the final assembled BaseDriver map, not all shadowed intermediate definitions. XCUITest map keys and literal handlers are parsed with the TypeScript AST; unsupported map-property syntax causes generation to fail, not disappear silently. Capabilities are first-column backtick identifiers in the reference tables; settings, attributes and native locators are level-two headings; execute documentation uses level-three \`mobile:\` headings. These are bounded documentation extractions, not guarantees that undocumented, nested or dynamic surfaces have been exhausted. Documentation/map differences are reported below.

## HTTP operations

One row per distinct method/path in the *union* of the locked BaseDriver \`METHOD_MAP\`, XCUITest's static \`newMethodMap\` and XCUITest's HTTP documentation. “B” means generic server/base-driver route; “X” means XCUITest-specific static registration; “D” is the documented command name. An overlap is one row; X or D is not proof the target registers it. B includes W3C, JSONWP, MJSONWP, Appium and extension routes, not only routes actually exposed by the target. Sources: [base-driver maps](${baseUrl}/routes/index.ts), [XCUITest method-map](${upstream}/lib/method-map.ts), [XCUITest HTTP documentation](${upstream}/docs/reference/commands.md). Route dispatch, installed plugins, proxying, and handler availability are not determined by the map. Some generic routes are server-level, not driver-specific.
`);
table();
for (const key of sorted(records.keys())) {
  const r = records.get(key), handler = r.xcu || r.base;
  let status = livePaths.has(key) ? 'L' : '?';
  // A scoped lookup shares the inherited find handlers, but is explicitly rejected.
  if (r.url.includes('/element/:elementId/element')) status = 'U';
  const evidence = status === 'L' ? `${httpCases[handler]}; ${info[notes[handler]]}` : status === 'U' ? `[scoped-search rejection](src/index.ts#L220-L245), [base dispatch](https://github.com/appium/appium/blob/${baseSha}/packages/base-driver/lib/basedriver/commands/find.ts)` : 'Not audited';
  if (status === 'L' && (!httpCases[handler] || !info[notes[handler]])) throw new Error(`Missing live evidence for ${key}`);
  const labels = [r.base && `B (${r.family}): \`${r.base}\``, r.xcu && `X: \`${r.xcu}\``, r.doc && `D: \`${r.doc}\``].filter(Boolean).join('; ');
  row('HTTP', `\`${esc(key)}\``, status, `${labels}; ${evidence}`, {url:r.url, handler});
}
add(`
## XCUITest execute methods

Each static \`executeMethodMap\` key, with handler from [source](${upstream}/lib/execute-method-map.ts). The [execute documentation](${upstream}/docs/reference/execute-methods.md) is a cross-check; map entries are not HTTP endpoints and require execute dispatch. Even where a similarly named HTTP lifecycle operation is live, its \`mobile:\` counterpart is not thereby supported. All are unassessed individually.
`);
table();
const mobile = em.pairs(em.object).map(([name, obj]) => [name, commandOf(obj, em)]);
for (const [name, handler] of mobile.sort((a,b) => a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0)) row('mobile', `\`${esc(name)}\``, '?', `\`${handler}\`; not audited`);
const documented = headingIds(docs['execute-methods'], /^### (mobile: .+)$/gm);
const missingDocs = documented.filter(x => !mobile.some(([n]) => n === x));
const mapOnly = mobile.map(([n]) => n).filter(x => !documented.includes(x));
add(`\nDocumentation headings without an exact map key: ${missingDocs.length ? missingDocs.map(x => `\`${x}\``).join(', ') : 'none'}. Map keys without an exact documentation heading: ${mapOnly.length ? mapOnly.map(x => `\`${x}\``).join(', ') : 'none'}. Documentation is not the authoritative dispatch map.`);
add(`
## Capabilities

Each first-column capability identifier in the pinned [XCUITest capabilities reference](${upstream}/docs/reference/capabilities.md). This is the documented XCUITest list, not an inventory of undocumented constraints. Acceptance does not imply semantics. Generic static capability sets and the target's own extensions are listed separately below.
`);
table();
const caps = [...docs.capabilities.matchAll(/^\|\s*\x60([^\x60]+)\x60\s*\|/gm)].map(x => x[1]);
for (const line of docs.capabilities.split(/\r?\n/).filter(x => x.startsWith('|'))) {
  if (!/^\|\s*\x60[^\x60]+\x60\s*\|/.test(line) &&
      !/^\|\s*(?:<div[^>]*>Capability<\/div>|-+)/.test(line)) {
    throw new Error(`Unresolved capabilities table row: ${line.slice(0, 100)}`);
  }
}
const capNotes = {
  platformName:['L','iOS baseline; '+info.session],
  'appium:automationName':['L','Apm2xsm, not XCUITest; '+info.session],
  'appium:deviceName':['L','running x86sim name, not XCUITest selection; '+info.session],
  'appium:bundleId':['L','installed app launch only; '+info.lifecycle],
  'appium:app':['U','specified value rejected; [source](src/index.ts#L101-L107), [session e2e](tests/e2e/session-isolation.mjs#L27-L35)'],
  'appium:noReset':['U','true rejected; false/omitted does not implement reset; [source](src/index.ts#L101-L107), [baseline](COMPATIBILITY.md)'],
  'appium:fullReset':['U','true rejected; false/omitted does not implement reset; [source](src/index.ts#L101-L107), [baseline](COMPATIBILITY.md)']
};
for (const cap of sorted(new Set(caps))) {
  const [status, detail] = capNotes[cap] || ['?', 'Not individually audited'];
  row('capabilities', `\`${esc(cap)}\``, status, detail);
}
add(`
### Additional generic capability identifiers

The union of locked BaseDriver [STANDARD_CAPS](https://github.com/appium/appium/blob/${baseSha}/packages/base-driver/lib/basedriver/capabilities.ts) and locked @appium/types 3.0.0 [BASE_DESIRED_CAP_CONSTRAINTS](https://github.com/appium/appium/blob/${baseSha}/packages/types/lib/constraints.ts), plus \`appium:options\`. Names already in the XCUITest list above are not duplicated. This is not a complete list of dynamically accepted vendor capabilities; constraint registration is not behavior.
`);
table();
const generic = new Set([...STANDARD_CAPS, ...Object.keys(BASE_DESIRED_CAP_CONSTRAINTS).map(n => STANDARD_CAPS.has(n) ? n : `appium:${n}`), 'appium:options']);
for (const name of sorted(generic)) if (!caps.includes(name)) row('generic caps', `\`${name}\``, '?', 'Static identifier; not individually audited');
add('\n### Target-only extensions\n');
table();
for (const [name, status, detail] of [
  ['appium:x86simExecutable','P','local executable path; [source](src/index.ts#L115-L123), [unit tests](tests/unit/driver.test.ts#L411-L413); successful nondefault override not audited'],
  ['appium:x86simTimeoutMs','P','positive integer CLI timeout; [source](src/index.ts#L115-L123); live override not audited'],
  ['appium:x86simWebInspector','L','opt-in Safari discovery/bridge; '+info.inspector],
]) row('target caps', `\`${name}\``, status, detail);
add(`
## Locator strategies

Each native strategy heading from the [XCUITest locator reference](${upstream}/docs/reference/locator-strategies.md), plus the target's Safari CSS strategy. Scoped element searches are separately rejected; see HTTP rows.
`);
table();
const locatorStatus = {
  'Class Name':['L','only TextField and Button approximations; '+info.find],
  'Accessibility Id':['L','snapshot ID or label exact match; '+info.find],
  'Name':['U',info.code], 'Id':['U',info.code], 'Predicate String':['U',info.code],
  'Class Chain':['U',info.code], 'XPath':['U',info.code]
};
for (const name of headingIds(docs['locator-strategies'], /^## (.+)$/gm)) {
  const [status,detail] = locatorStatus[name] || ['?','Not audited'];
  row('locators', `\`${esc(name)}\``, status, detail);
}
row('locators', '`CSS selector` (Safari web)', 'L', 'attached Safari only; '+info.inspector);
add(`
## Settings

Each heading in the [XCUITest settings reference](${upstream}/docs/reference/settings.md). This is the documented settings list, not a claim that the generic Settings API honors an XCUITest setting.
`);
table();
for (const name of headingIds(docs.settings, /^## (.+)$/gm)) row('settings', `\`${esc(name)}\``, '?', 'Not individually audited');
add(`
## Native element attributes

Each heading in the [XCUITest element attributes reference](${upstream}/docs/reference/element-attributes.md). Status concerns \`getAttribute\`, not similarly named dedicated WebDriver endpoints; the latter have their own HTTP rows.
`);
table();
for (const name of headingIds(docs['element-attributes'], /^## (.+)$/gm)) row('attributes', `\`${esc(name)}\``, name === 'value' ? 'L' : 'U', name === 'value' ? 'snapshot value only; '+info.element : 'non-value name rejected; [source](src/index.ts#L328-L330)');
add(`
## BiDi command identifiers

Each command from locked BaseDriver [BIDI_COMMANDS](${baseUrl}/bidi-commands/index.ts); this is its static generic protocol map, not an XCUITest-specific completeness claim. [Baseline](COMPATIBILITY.md) says there is no target BiDi support; individual commands remain unassessed rather than inferring dispatch from their registration. Generic BaseDriver events and dynamic/plugin commands are not enumerated here; the separate XCUITest documentation surface follows.
`);
table();
for (const [module, methods] of Object.entries(BIDI_COMMANDS)) for (const [name, spec] of Object.entries(methods)) row('BiDi', `\`${module}.${name}\``, '?', `\`${spec.command}\`; not individually audited`);
const bidiSource = `${upstream}/docs/reference/bidi.md`;
// The pinned reference contains one Events section and no Commands section.
const eventText = docs.bidi.split(/^## Events\s*$/m)[1]?.split(/^## /m)[0];
if (!eventText) throw new Error('Missing BiDi Events section');
const eventParts = eventText.split(/^### /m).slice(1);
const bidiEvents = eventParts.map(part => {
  const name = part.split(/\r?\n/, 1)[0].trim();
  const method = [...part.matchAll(/^\s*method:\s*"([^"]+)"/gm)].map(m => m[1]);
  if (!name || !method.includes(name)) throw new Error(`Unresolved BiDi event heading: ${name}`);
  return name;
});
if (!bidiEvents.length || new Set(bidiEvents).size !== bidiEvents.length) throw new Error('Empty or duplicate BiDi events');
const relatedCommands = sorted(new Set([...docs.bidi.matchAll(/`(mobile: [^`]+)`/g)].map(m => m[1])));
const relatedCaps = new Set([...docs.bidi.matchAll(/\[`(appium:[^`]+)`\]\(\.\/capabilities\.md\)/g)].map(m => m[1]));
if (!docs.bidi.includes('`webSocketUrl`')) throw new Error('Missing BiDi capability webSocketUrl');
relatedCaps.add('webSocketUrl');
for (const name of relatedCommands) if (!mobile.some(([n]) => n === name)) throw new Error(`Unresolved BiDi-related execute method: ${name}`);
for (const name of relatedCaps) if (!caps.includes(name) && !generic.has(name)) throw new Error(`Unresolved BiDi-related capability: ${name}`);
const supportedTypes = eventText.split(/^#### Supported Types\s*$/m)[1]?.split(/^#### |^### /m)[0];
if (!supportedTypes) throw new Error('Missing documented BiDi log types');
const logTypes = [...supportedTypes.matchAll(/^\* `([^`]+)`/gm)].map(m => m[1]);
if (!logTypes.length || new Set(logTypes).size !== logTypes.length) throw new Error('Empty or duplicate BiDi log types');
add(`
## XCUITest BiDi documented events

The [pinned XCUITest BiDi reference](${bidiSource}) has an Events section and no separate Commands section. Rows are the level-three event headings whose CDDL \`method\` matches; \`?\` means not individually audited on apm2xsm, not that upstream event behavior is available. The CDDL declaration spells \`log.entryAded\` once; its heading and wire \`method\` are \`log.entryAdded\`, which is the identifier catalogued here. These are event IDs, separate from the generic BaseDriver command map above.
`);
table();
for (const name of bidiEvents) row('XCUITest BiDi events', `\`${name}\``, '?', `[upstream BiDi reference](${bidiSource}); not individually audited`);
add(`
### Documented log entry types

These are six \`log.entryAdded\` payload type values, not six additional event methods. They are individually unassessed; they are counted separately from event IDs.
`);
table();
for (const name of logTypes) row('XCUITest BiDi log types', `\`log.entryAdded / type=${name}\``, '?', `[upstream BiDi reference](${bidiSource}); not individually audited`);
add(`
### Related existing operations and capabilities

The BiDi page explicitly names the following execute methods and capabilities. Each is \`?\` in its existing catalog row; these links are cross-references, not new BiDi command IDs or additional counted rows. The page does not itself specify a named BiDi command beyond these execute-method references; subscription is described in prose, not as a new XCUITest command.
`);
for (const name of relatedCommands) add(`- \`${name}\` — ? — [execute-method catalog](#xcuitest-execute-methods)`);
for (const name of sorted(relatedCaps)) add(`- \`${name}\` — ? — [capability catalog](#capabilities)`);
add(`
Extraction is limited to level-three headings under \`Events\` checked against their literal CDDL \`method\`, explicitly linked \`mobile:\` execute methods, linked capability names plus \`webSocketUrl\`, and the documented top-level log type list. It does not enumerate generic BaseDriver events, wildcard/module subscriptions, arbitrary plugin or dynamically registered methods, nested CDDL payload fields and variants (including network addresses and device-dependent system-monitor attributes), dynamic context names, or events found only in code or other upstream documents. The documented \`server\` log type is not a capability; its security flag is not an event or command. No exhaustive BiDi compatibility claim follows from these rows.
`);
add('\n## Counts and regeneration\n');
add('Counts are catalog rows, not a feature-coverage percentage, compatibility score, or count of independent tests: aliases, different surface kinds and repeated underlying behavior are not comparable. Overlap HTTP registrations are counted once. Status totals include target-only and generic surface rows separately as shown. Run `node generate-compatibility-inventory.cjs` from the repository root with Node compatible with package.json (this audit used Node 22.24.0), installed dependencies matching package-lock.json, and a working GitHub CLI with access to the public GitHub API. It reads the nine remote sources in the manifest, local package metadata/compiled maps and the lockfile; it writes only this document. It does not run tests, touch a device, contact any other network source, or install dependencies. Generation aborts on dependency version mismatch, missing literal handlers or unsupported map-property syntax. Output is deterministic for identical pinned remote contents, installed package contents and generator; review baseline evidence separately when it changes.\n');
add('| Backend group | Row assignments |\n|---|---:|');
for (const [group, count] of Object.entries(groupCounts)) add(`| ${group} — ${groupNames[group]} | ${count} |`);
add(`\nTotal catalog rows: ${Object.values(counts).reduce((sum, count) => sum + count.total, 0)}; total group assignments: ${Object.values(groupCounts).reduce((sum, count) => sum + count, 0)}; rows with multiple groups: ${multiGroupRows}.`);
add('\n| Section | Rows | L | P | U | ? |\n|---|---:|---:|---:|---:|---:|');
for (const [section,c] of Object.entries(counts)) add(`| ${section} | ${c.total} | ${c.L} | ${c.P} | ${c.U} | ${c['?']} |`);
add(`\nHTTP composition: ${[...records.values()].filter(r=>r.base).length} base-map entries, ${[...records.values()].filter(r=>r.xcu).length} XCUITest-map entries, ${[...records.values()].filter(r=>r.base && r.xcu).length} B/X overlaps; ${documentedRoutes.length} HTTP documentation entries, ${[...records.values()].filter(r=>r.doc && !r.base && !r.xcu).length} documented-only. Capabilities extraction: ${caps.length} source rows, ${new Set(caps).size} unique IDs. Execute documentation headings: ${documented.length}; static map keys: ${mobile.length}.`);
add(`\nEffective BaseDriver HTTP families (each row belongs to its winning assembled map): ${families.map(([family]) => `${family} ${[...records.values()].filter(r => r.family === family).length}`).join('; ')}. These are subsets of the HTTP total, not additional operations.`);
add(`\nBiDi static modules: ${Object.entries(BIDI_COMMANDS).map(([name, commands]) => `${name} ${Object.keys(commands).length}`).join('; ')}.`);
add(`XCUITest BiDi reference: ${bidiEvents.length} event methods, ${logTypes.length} log payload type values, ${relatedCommands.length} already-catalogued execute-method references, ${relatedCaps.size} already-catalogued capability references.`);
fs.writeFileSync(path.join(__dirname, 'COMPATIBILITY-INVENTORY.md'), text, 'utf8');
