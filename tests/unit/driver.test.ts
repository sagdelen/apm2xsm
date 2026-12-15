import {afterEach, describe, expect, it, vi} from 'vitest';
import {access, writeFile} from 'node:fs/promises';
import {dirname} from 'node:path';
import {errors} from '@appium/base-driver';
import {Apm2xsmDriver} from '../../src/index.js';
import {inspectorCall, safariContextName} from '../../src/web-inspector.js';
import {acquireDeviceLease} from '../../src/device-lease.js';
import {openInspectorPage} from '../../src/inspector-page.js';

vi.mock('../../src/web-inspector.js', async (importOriginal) => ({
  ...await importOriginal<typeof import('../../src/web-inspector.js')>(),
  inspectorCall: vi.fn(),
}));
vi.mock('../../src/device-lease.js', () => ({
  acquireDeviceLease: vi.fn(async () => ({run: vi.fn(), close: vi.fn()})),
}));
vi.mock('../../src/inspector-page.js', () => ({openInspectorPage: vi.fn()}));

const elementKey = 'element-6066-11e4-a52e-4f735466cecf';
const caps = {
  alwaysMatch: {platformName: 'iOS', 'appium:automationName': 'Apm2xsm', 'appium:deviceName': 'test-device'},
  firstMatch: [{}],
};
const makeSnapshot = (elements: object[]) => JSON.stringify({phone: 'test-device', screen: [400, 800], elements});
const search = {ref: 'e1', id: 'q', label: 'Search', value: '', oid: 'abc', pid: 1, frame: [0, 0, 100, 30]};

describe('Apm2xsmDriver', () => {
  const drivers: Apm2xsmDriver[] = [];
  function makeDriver() {
    const driver = new Apm2xsmDriver();
    drivers.push(driver);
    const run = vi.spyOn(driver as never, 'run').mockResolvedValue(makeSnapshot([search]) as never);
    return {driver, run};
  }
  afterEach(async () => {
    await Promise.all(drivers.splice(0).map((driver) => driver.deleteSession()));
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
    vi.mocked(inspectorCall).mockReset();
    vi.mocked(openInspectorPage).mockReset();
  });

  it('creates a session, finds exact accessibility identifiers, and reports missing elements', async () => {
    const {driver} = makeDriver();
    await driver.createSession(caps);
    expect(await driver.findElements('accessibility id', 'Search')).toHaveLength(1);
    expect(await driver.findElements('accessibility id', 'missing')).toEqual([]);
    await expect(driver.findElement('accessibility id', 'missing')).rejects.toMatchObject({error: 'no such element'});
    await expect(driver.findElement('xpath', '//*')).rejects.toMatchObject({error: 'invalid selector'});
  });

  it('releases the local reservation when cross-process lease acquisition fails', async () => {
    const first = makeDriver().driver;
    vi.mocked(acquireDeviceLease).mockRejectedValueOnce(new Error('lease unavailable'));
    await expect(first.createSession(caps)).rejects.toThrow('lease unavailable');
    const second = makeDriver().driver;
    await expect(second.createSession(caps)).resolves.toBeDefined();
  });

  it('uses the current reference and rejects a replaced or missing element', async () => {
    const {driver, run} = makeDriver();
    await driver.createSession(caps);
    const found = await driver.findElement('accessibility id', 'q');
    const id = found[elementKey];
    await driver.click(id);
    expect(run).toHaveBeenLastCalledWith('tap', '@e1');
    run.mockResolvedValue(makeSnapshot([{...search, oid: 'replacement'}]) as never);
    await expect(driver.click(id)).rejects.toMatchObject({error: 'stale element reference'});
  });

  it('sends text and return as separate CLI arguments and supports key actions', async () => {
    const {driver, run} = makeDriver();
    await driver.createSession(caps);
    const id = (await driver.findElement('accessibility id', 'q'))[elementKey];
    await driver.setValue('42\uE007', id);
    expect(run).toHaveBeenCalledWith('type', '42', '--into', '@e1');
    expect(run).toHaveBeenCalledWith('key', 'return');
    run.mockClear();
    await driver.performActions([{type: 'key', id: 'keyboard', actions: [
      {type: 'keyDown', value: '\uE007'}, {type: 'keyUp', value: '\uE007'},
    ]}]);
    expect(run).toHaveBeenCalledTimes(1);
    expect(run).toHaveBeenCalledWith('key', 'return');
    run.mockClear();
    await driver.performActions([{type: 'key', id: 'keyboard', actions: [
      {type: 'keyDown', value: '\uE003'}, {type: 'keyUp', value: '\uE003'},
    ]}]);
    expect(run).toHaveBeenCalledWith('key', 'delete');
    await expect(driver.performActions([{type: 'pointer', id: 'mouse', actions: []}])).rejects.toThrow();
  });

  it('rejects unmatched and held key actions before sending any input', async () => {
    const {driver, run} = makeDriver();
    await driver.createSession(caps);
    run.mockClear();
    for (const actions of [
      [{type: 'keyUp', value: 'a'}],
      [{type: 'keyDown', value: 'a'}],
      [{type: 'keyDown', value: 'a'}, {type: 'keyUp', value: 'b'}],
      [{type: 'keyDown', value: 'a'}, {type: 'pause', duration: 1}, {type: 'keyUp', value: 'a'}],
      [{type: 'keyDown', value: 'a'}, {type: 'keyUp', value: 'a'}, {type: 'keyUp', value: 'b'}],
    ]) {
      await expect(driver.performActions([{type: 'key', id: 'keyboard', actions}]))
        .rejects.toMatchObject({error: 'invalid argument'});
    }
    expect(run).not.toHaveBeenCalled();
  });

  it('scales a viewport touch tap and rejects unsupported pointer sequences', async () => {
    const {driver, run} = makeDriver();
    await driver.createSession(caps);
    const png = Buffer.alloc(24);
    png.writeUInt32BE(13, 8);
    png.write('IHDR', 12);
    png.writeUInt32BE(1200, 16);
    png.writeUInt32BE(2400, 20);
    const screenshot = vi.spyOn(driver, 'getScreenshot').mockResolvedValue(png.toString('base64'));
    const tap = {type: 'pointer', id: 'finger', parameters: {pointerType: 'touch'}, actions: [
      {type: 'pointerMove', origin: 'viewport', x: 50, y: 100, duration: 0},
      {type: 'pointerDown', button: 0}, {type: 'pointerUp', button: 0},
    ]};
    run.mockClear();
    await driver.performActions([tap]);
    expect(run).toHaveBeenLastCalledWith('tap', '150', '300');
    run.mockClear();
    await expect(driver.performActions([{...tap, actions: [{...tap.actions[0], duration: 1}, ...tap.actions.slice(1)]}]))
      .rejects.toThrow('single viewport touch tap');
    await expect(driver.performActions([{...tap, actions: [tap.actions[0], {...tap.actions[1], pressure: 0.5}, tap.actions[2]]}]))
      .rejects.toThrow('Additional pointer properties');
    expect(run).not.toHaveBeenCalled();
    await expect(driver.performActions([{...tap, actions: [{...tap.actions[0], x: 400}, ...tap.actions.slice(1)]}]))
      .rejects.toThrow('outside the screen');
    png.writeUInt32BE(2000, 20);
    screenshot.mockResolvedValue(png.toString('base64'));
    await expect(driver.performActions([tap])).rejects.toThrow('uniform scale');
    expect(run).not.toHaveBeenCalledWith('tap', '150', '300');
  });

  it('returns snapshot text and value and explicitly rejects unsupported attributes', async () => {
    const {driver} = makeDriver();
    await driver.createSession(caps);
    const id = (await driver.findElement('accessibility id', 'q'))[elementKey];
    expect(await driver.getText(id)).toBe('Search');
    expect(await driver.getAttribute('value', id)).toBe('');
    expect(await driver.elementDisplayed(id)).toBe(true);
    await expect(driver.getAttribute('href', id)).rejects.toThrow();
  });

  it('returns a snapshot frame and rejects invalid geometry', async () => {
    const {driver, run} = makeDriver();
    await driver.createSession(caps);
    const id = (await driver.findElement('accessibility id', 'q'))[elementKey];
    expect(await driver.getElementRect(id)).toEqual({x: 0, y: 0, width: 100, height: 30});
    run.mockResolvedValueOnce(makeSnapshot([{...search, frame: [0, 0, -1, 30]}]) as never);
    await expect(driver.getElementRect(id)).rejects.toThrow('valid element frame');
  });

  it('finds webview results by label and returns the actual snapshot URL', async () => {
    const {driver, run} = makeDriver();
    const url = 'https://www.google.com.tr/search?q=42';
    run.mockResolvedValue(makeSnapshot([{ref: 'e2', role: 'webview', label: "42 - Google'da Ara", value: url}]) as never);
    await driver.createSession(caps);
    const id = (await driver.findElement('accessibility id', "42 - Google'da Ara"))[elementKey];
    expect(await driver.getAttribute('value', id)).toBe(url);
    expect(await driver.getUrl()).toBe(url);
    run.mockResolvedValue(makeSnapshot([{ref: 'e2', role: 'webview', value: `${url}…`}]) as never);
    await expect(driver.getUrl()).rejects.toThrow('truncated');
  });

  it('navigates to valid web URLs and invalidates old elements', async () => {
    const {driver, run} = makeDriver();
    await driver.createSession(caps);
    const id = (await driver.findElement('accessibility id', 'q'))[elementKey];
    await expect(driver.setUrl('file:///etc/passwd')).rejects.toThrow();
    await driver.setUrl('https://www.google.com.tr/');
    expect(run).toHaveBeenCalledWith('open', 'https://www.google.com.tr/');
    await expect(driver.getText(id)).rejects.toMatchObject({error: 'stale element reference'});
  });

  it('only exposes the native context even when a snapshot includes a Safari webview', async () => {
    const {driver, run} = makeDriver();
    run.mockResolvedValue(makeSnapshot([{ref: 'e2', role: 'webview', value: 'https://example.com/'}]) as never);
    await driver.createSession(caps);
    run.mockClear();

    expect(await driver.getContexts()).toEqual(['NATIVE_APP']);
    await expect(driver.setContext('NATIVE_APP')).resolves.toBeUndefined();
    await expect(driver.setContext('WEBVIEW_1')).rejects.toBeInstanceOf(errors.NoSuchContextError);
    await expect(driver.setContext('')).rejects.toMatchObject({error: 'invalid argument'});
    expect(await driver.getCurrentContext()).toBe('NATIVE_APP');
    expect(run).not.toHaveBeenCalled();
  });

  it('discovers Safari contexts without allowing unsafe page-source inspection', async () => {
    vi.stubEnv('APM2XSM_INSPECTOR_PORT', undefined);
    const {driver} = makeDriver();
    await driver.createSession({...caps, alwaysMatch: {...caps.alwaysMatch, 'appium:x86simWebInspector': true}});
    const page = {id: 'PID:123/1', kind: 'web-page', bundle: 'com.apple.mobilesafari', url: 'http://127.0.0.1/'};
    const targets = {schema: 1, apps: [{pages: [page]}]};
    vi.mocked(inspectorCall).mockResolvedValueOnce(targets).mockResolvedValueOnce(targets);
    const name = safariContextName(page);
    expect(await driver.getCurrentContext()).toBe('NATIVE_APP');
    expect(await driver.getContexts()).toEqual(['NATIVE_APP', name]);
    await driver.setContext(name);
    expect(await driver.getCurrentContext()).toBe(name);
    await expect(driver.getPageSource()).rejects.toThrow('x86sim MCP is discovery only');
    await expect(driver.findElement('accessibility id', 'q')).rejects.toThrow('Only CSS selectors');
    expect(inspectorCall).toHaveBeenCalledTimes(2);
    await driver.setContext('NATIVE_APP');
    expect(await driver.getCurrentContext()).toBe('NATIVE_APP');
    await expect(driver.getPageSource()).rejects.toThrow('Native page source is not supported');
  });

  it('rejects a stale context name when the same Safari page ID reports a different URL', async () => {
    vi.stubEnv('APM2XSM_INSPECTOR_PORT', undefined);
    const {driver} = makeDriver();
    await driver.createSession({...caps, alwaysMatch: {...caps.alwaysMatch, 'appium:x86simWebInspector': true}});
    const page = {id: 'PID:123/1', kind: 'web-page', bundle: 'com.apple.mobilesafari', url: 'http://127.0.0.1/'};
    vi.mocked(inspectorCall).mockResolvedValueOnce({schema: 1, apps: [{pages: [page]}]})
      .mockResolvedValueOnce({schema: 1, apps: [{pages: [{...page, url: 'http://127.0.0.1/other'}]}]});
    const name = safariContextName(page);
    await driver.setContext(name);
    await expect(driver.setContext(name)).rejects.toBeInstanceOf(errors.NoSuchContextError);
    expect(await driver.getCurrentContext()).toBe(name);
    await driver.setContext('NATIVE_APP');
    expect(await driver.findElements('accessibility id', 'q')).toHaveLength(1);
  });

  it('keeps CSS element handles bound to their original Inspector attachment', async () => {
    vi.stubEnv('APM2XSM_INSPECTOR_PORT', '14730');
    const {driver} = makeDriver();
    await driver.createSession({...caps, alwaysMatch: {...caps.alwaysMatch, 'appium:x86simWebInspector': true}});
    const page = {id: 'PID:123/1', kind: 'web-page', bundle: 'com.apple.mobilesafari', url: 'http://127.0.0.1/'};
    vi.mocked(inspectorCall).mockResolvedValue({schema: 1, apps: [{pages: [page]}]});
    const attachment = {readSource: vi.fn(), findCss: vi.fn().mockResolvedValue([21]), readText: vi.fn().mockResolvedValue('42'), close: vi.fn()};
    vi.mocked(openInspectorPage).mockResolvedValue(attachment);
    await driver.setContext(safariContextName(page));
    const id = (await driver.findElement('css selector', '#fixture'))[elementKey];
    expect(await driver.getText(id)).toBe('42');
    expect(attachment.findCss).toHaveBeenCalledWith('#fixture');
    await driver.setContext('NATIVE_APP');
    await expect(driver.getText(id)).rejects.toBeInstanceOf(errors.StaleElementReferenceError);
    expect(attachment.close).toHaveBeenCalledOnce();
  });

  it('propagates simulator failures and frees the device when session creation fails', async () => {
    const {driver, run} = makeDriver();
    run.mockRejectedValueOnce(new Error('simulator unavailable') as never);
    await expect(driver.createSession(caps)).rejects.toThrow('simulator unavailable');
    await expect(driver.createSession(caps)).resolves.toBeDefined();
  });

  it('releases the acquired device when startup app launch fails', async () => {
    const {driver, run} = makeDriver();
    run.mockResolvedValueOnce(makeSnapshot([search]) as never)
      .mockRejectedValueOnce(new Error('launch failed') as never);
    await expect(driver.createSession({
      ...caps, alwaysMatch: {...caps.alwaysMatch, 'appium:bundleId': 'com.example.catalog'},
    })).rejects.toThrow('launch failed');
    const next = makeDriver().driver;
    await expect(next.createSession(caps)).resolves.toBeDefined();
  });

  it('prevents different names for the same snapshot phone from owning it concurrently', async () => {
    const first = makeDriver().driver;
    const second = makeDriver().driver;
    await first.createSession(caps);
    const aliasCaps = {...caps, alwaysMatch: {...caps.alwaysMatch, 'appium:deviceName': 'alias'}};
    await expect(second.createSession(aliasCaps)).rejects.toThrow('already has an active session');
    await first.deleteSession();
    await expect(second.createSession(aliasCaps)).resolves.toBeDefined();
  });

  it('rejects a snapshot without a usable phone identity', async () => {
    const {driver, run} = makeDriver();
    run.mockResolvedValueOnce(JSON.stringify({phone: ' ', elements: []}) as never);
    await expect(driver.createSession(caps)).rejects.toThrow('invalid schema');
    await expect(driver.createSession(caps)).resolves.toBeDefined();
  });

  it.each([
    ['app', '/tmp/app.app'],
    ['noReset', true],
    ['fullReset', true],
  ])('rejects unsupported %s before touching the device', async (name, value) => {
    const {driver, run} = makeDriver();
    await expect(driver.createSession({
      ...caps, alwaysMatch: {...caps.alwaysMatch, [`appium:${name}`]: value},
    })).rejects.toMatchObject({error: 'session not created'});
    expect(run).not.toHaveBeenCalled();
    await expect(driver.createSession(caps)).resolves.toBeDefined();
  });

  it('launches a bundle and invalidates handles from the previous app', async () => {
    const {driver, run} = makeDriver();
    await driver.createSession(caps);
    const id = (await driver.findElement('accessibility id', 'q'))[elementKey];
    await driver.activateApp('com.example.catalog');
    expect(run).toHaveBeenLastCalledWith('launch', 'com.example.catalog');
    await expect(driver.getText(id)).rejects.toMatchObject({error: 'stale element reference'});
  });

  it('reports installation status and rejects malformed backend results', async () => {
    const {driver, run} = makeDriver();
    await driver.createSession(caps);
    const bundle = 'com.example.catalog';
    run.mockResolvedValueOnce(JSON.stringify({apps: [{bundle_id: bundle, installed: true, running: true}]}) as never)
      .mockResolvedValueOnce(JSON.stringify({apps: [{bundle_id: bundle, installed: false, running: false}]}) as never)
      .mockResolvedValueOnce('not json' as never)
      .mockResolvedValueOnce(JSON.stringify({apps: [{bundle_id: 'com.example.other', installed: true}]}) as never);
    expect(await driver.isAppInstalled(bundle)).toBe(true);
    expect(await driver.isAppInstalled(bundle)).toBe(false);
    await expect(driver.isAppInstalled(bundle)).rejects.toThrow('invalid JSON');
    await expect(driver.isAppInstalled(bundle)).rejects.toThrow('invalid schema');
    await expect(driver.isAppInstalled('--help')).rejects.toMatchObject({error: 'invalid argument'});
  });

  it('terminates a running installed app and reports stopped or missing apps', async () => {
    const {driver, run} = makeDriver();
    await driver.createSession(caps);
    const bundle = 'com.example.catalog';
    const id = (await driver.findElement('accessibility id', 'q'))[elementKey];
    run.mockResolvedValueOnce(JSON.stringify({apps: [{bundle_id: bundle, installed: true, running: true}]}) as never)
      .mockResolvedValueOnce('' as never)
      .mockResolvedValueOnce(JSON.stringify({apps: [{bundle_id: bundle, installed: true, running: false}]}) as never)
      .mockResolvedValueOnce(JSON.stringify({apps: [{bundle_id: bundle, installed: false, running: false}]}) as never);
    expect(await driver.terminateApp(bundle)).toBe(true);
    expect(run).toHaveBeenCalledWith('terminate', bundle);
    await expect(driver.getText(id)).rejects.toMatchObject({error: 'stale element reference'});
    expect(await driver.terminateApp(bundle)).toBe(false);
    await expect(driver.terminateApp(bundle)).rejects.toThrow('is not installed');
  });

  it('maps known app states and rejects ambiguous or missing states', async () => {
    const {driver, run} = makeDriver();
    await driver.createSession(caps);
    const bundle = 'com.example.catalog';
    const result = (installed: boolean, running: boolean, state?: string) =>
      JSON.stringify({apps: [{bundle_id: bundle, installed, running, processes: state ? [{state}] : undefined}]});
    run.mockResolvedValueOnce(result(true, true, 'foreground') as never)
      .mockResolvedValueOnce(result(true, false) as never)
      .mockResolvedValueOnce(result(true, true, 'background') as never)
      .mockResolvedValueOnce(result(true, true, 'suspended') as never)
      .mockResolvedValueOnce(result(true, true, 'foreground (inactive)') as never)
      .mockResolvedValueOnce(result(true, true) as never)
      .mockResolvedValueOnce(JSON.stringify({apps: [{bundle_id: bundle, installed: true, running: true,
        processes: [{state: 'foreground'}, {state: 'background'}]}]}) as never)
      .mockResolvedValueOnce(result(true, false, 'foreground') as never)
      .mockResolvedValueOnce(result(false, false) as never);
    expect(await driver.queryAppState(bundle)).toBe(4);
    expect(await driver.queryAppState(bundle)).toBe(1);
    await expect(driver.queryAppState(bundle)).rejects.toThrow('Unsupported x86sim app state');
    await expect(driver.queryAppState(bundle)).rejects.toThrow('Unsupported x86sim app state');
    await expect(driver.queryAppState(bundle)).rejects.toThrow('Unsupported x86sim app state');
    await expect(driver.queryAppState(bundle)).rejects.toThrow('one process state');
    await expect(driver.queryAppState(bundle)).rejects.toThrow('one process state');
    await expect(driver.queryAppState(bundle)).rejects.toThrow('inconsistent stopped process data');
    await expect(driver.queryAppState(bundle)).rejects.toThrow('is not installed');
  });

  it('starts a fresh app process when a bundle is specified at session creation', async () => {
    const {driver, run} = makeDriver();
    await driver.createSession({
      ...caps, alwaysMatch: {...caps.alwaysMatch, 'appium:bundleId': 'com.example.catalog'},
    });
    expect(run).toHaveBeenLastCalledWith('launch', '--terminate-running-process', 'com.example.catalog');
  });

  it('finds supported native classes without matching other roles', async () => {
    const {driver, run} = makeDriver();
    await driver.createSession(caps);
    run.mockResolvedValue(makeSnapshot([
      search, {ref: 'e2', role: 'textfield', value: 'draft'}, {ref: 'e3', role: 'button', label: 'OK'},
    ]) as never);
    const matches = await driver.findElements('class name', 'XCUIElementTypeTextField');
    expect(matches).toHaveLength(1);
    expect(await driver.getAttribute('value', matches[0][elementKey])).toBe('draft');
    const buttons = await driver.findElements('class name', 'XCUIElementTypeButton');
    expect(buttons).toHaveLength(1);
    expect(await driver.getText(buttons[0][elementKey])).toBe('OK');
    await expect(driver.findElement('class name', 'XCUIElementTypeStaticText')).rejects.toMatchObject({error: 'invalid selector'});
  });

  it.each(['--help', 'com.example/other', ''])('rejects malformed bundle %j without executing it', async (bundle) => {
    const {driver, run} = makeDriver();
    await driver.createSession(caps);
    run.mockClear();
    await expect(driver.activateApp(bundle)).rejects.toMatchObject({error: 'invalid argument'});
    expect(run).not.toHaveBeenCalled();
  });

  it.each([true, false])('validates screenshot and removes staging directory (PNG: %s)', async (valid) => {
    const {driver, run} = makeDriver();
    await driver.createSession(caps);
    const bytes = Buffer.from(valid ? '89504e470d0a1a0a00' : '000102', 'hex');
    let path = '';
    run.mockImplementationOnce(async (_command, file) => {
      path = String(file);
      await writeFile(path, bytes);
      return '' as never;
    });
    if (valid) await expect(driver.getScreenshot()).resolves.toBe(bytes.toString('base64'));
    else await expect(driver.getScreenshot()).rejects.toThrow('did not produce a PNG');
    await expect(access(dirname(path))).rejects.toMatchObject({code: 'ENOENT'});
  });

  it('fails session creation when the executable cannot be started', async () => {
    const driver = new Apm2xsmDriver();
    drivers.push(driver);
    await expect(driver.createSession({
      ...caps,
      alwaysMatch: {...caps.alwaysMatch, 'appium:x86simExecutable': 'apm2xsm-nonexistent-executable'},
    })).rejects.toThrow(/Cannot start x86sim session/);
  });
});
