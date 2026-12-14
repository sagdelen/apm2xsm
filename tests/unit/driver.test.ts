import {afterEach, describe, expect, it, vi} from 'vitest';
import {access, writeFile} from 'node:fs/promises';
import {dirname} from 'node:path';
import {errors} from '@appium/base-driver';
import {Apm2xsmDriver} from '../../src/index.js';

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
  });

  it('creates a session, finds exact accessibility identifiers, and reports missing elements', async () => {
    const {driver} = makeDriver();
    await driver.createSession(caps);
    expect(await driver.findElements('accessibility id', 'Search')).toHaveLength(1);
    expect(await driver.findElements('accessibility id', 'missing')).toEqual([]);
    await expect(driver.findElement('accessibility id', 'missing')).rejects.toMatchObject({error: 'no such element'});
    await expect(driver.findElement('xpath', '//*')).rejects.toMatchObject({error: 'invalid selector'});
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

  it('propagates simulator failures and frees the device when session creation fails', async () => {
    const {driver, run} = makeDriver();
    run.mockRejectedValueOnce(new Error('simulator unavailable') as never);
    await expect(driver.createSession(caps)).rejects.toThrow('simulator unavailable');
    await expect(driver.createSession(caps)).resolves.toBeDefined();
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
