import {afterEach, describe, expect, it, vi} from 'vitest';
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

  it('returns snapshot text and value and explicitly rejects unsupported attributes', async () => {
    const {driver} = makeDriver();
    await driver.createSession(caps);
    const id = (await driver.findElement('accessibility id', 'q'))[elementKey];
    expect(await driver.getText(id)).toBe('Search');
    expect(await driver.getAttribute('value', id)).toBe('');
    expect(await driver.elementDisplayed(id)).toBe(true);
    await expect(driver.getAttribute('href', id)).rejects.toThrow();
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

  it('propagates simulator failures and frees the device when session creation fails', async () => {
    const {driver, run} = makeDriver();
    run.mockRejectedValueOnce(new Error('simulator unavailable') as never);
    await expect(driver.createSession(caps)).rejects.toThrow('simulator unavailable');
    await expect(driver.createSession(caps)).resolves.toBeDefined();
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
