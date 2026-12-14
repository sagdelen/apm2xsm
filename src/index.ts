import {execFile} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import {mkdtemp, readFile, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {promisify} from 'node:util';
import {BaseDriver, errors} from '@appium/base-driver';

const execFileAsync = promisify(execFile);
const ELEMENT_KEY = 'element-6066-11e4-a52e-4f735466cecf';
const NATIVE_CONTEXT = 'NATIVE_APP';
const nativeClassRoles = new Map([
  ['XCUIElementTypeTextField', 'textfield'],
  ['XCUIElementTypeButton', 'button'],
]);
const constraints = {
  deviceName: {presence: true, isString: true},
  automationName: {presence: true, isString: true},
  bundleId: {isString: true},
  x86simExecutable: {isString: true},
  x86simTimeoutMs: {isNumber: true},
} as const;

interface ElementSnapshot {
  ref: string;
  role?: string;
  id?: string;
  label?: string;
  value?: string;
  oid?: string;
  key?: string;
  pid?: number;
  frame?: number[];
}
interface Snapshot {
  phone: string;
  screen?: number[];
  elements: ElementSnapshot[];
}
interface StoredElement {
  ref: string;
  identity: string;
}
type WebElement = {[ELEMENT_KEY]: string};
interface KeyAction {
  type: string;
  value?: string;
  duration?: number;
}
interface ActionSequence {
  type: string;
  id: string;
  actions: KeyAction[];
}

const activeDevices = new Set<string>();

function identity(element: ElementSnapshot): string {
  return JSON.stringify([element.ref, element.oid ?? null, element.key ?? null, element.pid ?? null]);
}

function validateBundleId(bundleId: string): void {
  if (typeof bundleId !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9-]*(?:\.[A-Za-z0-9][A-Za-z0-9-]*)+$/.test(bundleId)) {
    throw new errors.InvalidArgumentError('Expected an iOS bundle identifier');
  }
}

export class Apm2xsmDriver extends BaseDriver<typeof constraints> {
  desiredCapConstraints = constraints;
  locatorStrategies = ['accessibility id', 'class name'];
  private device = '';
  private executable = 'x86sim';
  private commandTimeout = 30_000;
  private elements = new Map<string, StoredElement>();
  private ownsDevice = false;
  private deviceKey = '';

  async createSession(caps: Parameters<BaseDriver<typeof constraints>['createSession']>[0]) {
    const result = await super.createSession(caps);
    try {
      const {deviceName, automationName, bundleId, x86simExecutable, x86simTimeoutMs, app, noReset, fullReset} = this.caps;
      if (app !== undefined) {
        throw new errors.SessionNotCreatedError('appium:app installation is not supported; install the app separately');
      }
      if (noReset === true || fullReset === true) {
        throw new errors.SessionNotCreatedError('appium:noReset and appium:fullReset semantics are not supported');
      }
      if (bundleId !== undefined) validateBundleId(bundleId);
      if (!deviceName.trim()) {
        throw new errors.SessionNotCreatedError('appium:deviceName must name an x86sim device');
      }
      if (automationName.toLowerCase() !== 'apm2xsm') {
        throw new errors.SessionNotCreatedError('appium:automationName must be Apm2xsm');
      }
      if (x86simTimeoutMs !== undefined && (!Number.isInteger(x86simTimeoutMs) || x86simTimeoutMs < 1)) {
        throw new errors.SessionNotCreatedError('appium:x86simTimeoutMs must be a positive integer');
      }
      if (x86simExecutable !== undefined && !x86simExecutable.trim()) {
        throw new errors.SessionNotCreatedError('appium:x86simExecutable cannot be empty');
      }
      this.device = deviceName;
      this.executable = x86simExecutable ?? this.executable;
      this.commandTimeout = x86simTimeoutMs ?? this.commandTimeout;
      const {phone} = await this.snapshot();
      if (activeDevices.has(phone)) {
        throw new errors.SessionNotCreatedError(`Device ${this.device} already has an active session`);
      }
      activeDevices.add(phone);
      this.deviceKey = phone;
      this.ownsDevice = true;
      if (bundleId !== undefined) await this.run('launch', '--terminate-running-process', bundleId);
      return result;
    } catch (error) {
      await this.deleteSession();
      if (error instanceof errors.SessionNotCreatedError) throw error;
      throw new errors.SessionNotCreatedError(`Cannot start x86sim session: ${String(error)}`);
    }
  }

  async deleteSession(sessionId?: string | null): Promise<void> {
    if (this.ownsDevice) activeDevices.delete(this.deviceKey);
    this.ownsDevice = false;
    this.deviceKey = '';
    this.elements.clear();
    await super.deleteSession(sessionId);
  }

  private async run(...args: string[]): Promise<string> {
    try {
      const {stdout} = await execFileAsync(this.executable, ['--phone', this.device, ...args], {
        timeout: this.commandTimeout,
        maxBuffer: 16 * 1024 * 1024,
        encoding: 'utf8',
      });
      return stdout;
    } catch (error) {
      const e = error as Error & {stderr?: string; killed?: boolean};
      throw new errors.UnknownError(`x86sim ${args[0]} failed${e.killed ? ' (timeout)' : ''}: ${e.stderr?.trim() || e.message}`);
    }
  }

  private async snapshot(): Promise<Snapshot> {
    const output = await this.run('snapshot', '--json');
    let data: unknown;
    try {
      data = JSON.parse(output);
    } catch {
      throw new errors.UnknownError('x86sim snapshot returned invalid JSON');
    }
    if (!data || typeof data !== 'object' || !Array.isArray((data as Snapshot).elements) ||
        typeof (data as Snapshot).phone !== 'string' || !(data as Snapshot).phone.trim() ||
        !(data as Snapshot).elements.every((el) => el && typeof el.ref === 'string' && /^e\d+$/.test(el.ref))) {
      throw new errors.UnknownError('x86sim snapshot has an invalid schema');
    }
    return data as Snapshot;
  }

  private async resolveWithSnapshot(elementId: string): Promise<{element: ElementSnapshot; snapshot: Snapshot}> {
    const stored = this.elements.get(elementId);
    if (!stored) throw new errors.StaleElementReferenceError(`Unknown element ${elementId}`);
    const snapshot = await this.snapshot();
    const element = snapshot.elements.find((item) => identity(item) === stored.identity);
    if (!element) {
      this.elements.delete(elementId);
      throw new errors.StaleElementReferenceError(`Element ${elementId} is no longer present`);
    }
    return {element, snapshot};
  }

  private async resolve(elementId: string): Promise<ElementSnapshot> {
    return (await this.resolveWithSnapshot(elementId)).element;
  }

  async findElOrEls(strategy: string, selector: string, multiple: true, context?: unknown): Promise<WebElement[]>;
  async findElOrEls(strategy: string, selector: string, multiple: false, context?: unknown): Promise<WebElement>;
  async findElOrEls(strategy: string, selector: string, multiple: boolean, context?: unknown): Promise<WebElement | WebElement[]>;
  async findElOrEls(strategy: string, selector: string, multiple: boolean, context?: unknown): Promise<WebElement | WebElement[]> {
    if (context !== undefined) throw new errors.NotYetImplementedError('Scoped element searches are not supported');
    if (strategy !== 'accessibility id' && strategy !== 'class name') {
      throw new errors.InvalidSelectorError(`Unsupported locator strategy: ${strategy}`);
    }
    if (typeof selector !== 'string') throw new errors.InvalidSelectorError('Selector must be a string');
    const classRole = nativeClassRoles.get(selector);
    if (strategy === 'class name' && classRole === undefined) {
      throw new errors.InvalidSelectorError(`Unsupported native class: ${selector}`);
    }
    const deadline = Date.now() + (this.implicitWaitMs ?? 0);
    let matches: ElementSnapshot[];
    do {
      matches = (await this.snapshot()).elements.filter((el) => strategy === 'class name'
        ? el.role === classRole
        : el.id === selector || el.label === selector);
      if (matches.length || Date.now() >= deadline) break;
      await new Promise((resolve) => setTimeout(resolve, Math.min(250, deadline - Date.now())));
    } while (true);
    if (!matches.length && !multiple) throw new errors.NoSuchElementError(`No accessibility element matching ${JSON.stringify(selector)}`);
    const found = (multiple ? matches : matches.slice(0, 1)).map((el) => {
      const id = randomUUID();
      this.elements.set(id, {ref: el.ref, identity: identity(el)});
      return {[ELEMENT_KEY]: id};
    });
    return multiple ? found : found[0];
  }

  async click(elementId: string): Promise<void> {
    const element = await this.resolve(elementId);
    await this.run('tap', `@${element.ref}`);
  }

  async clear(elementId: string): Promise<void> {
    const element = await this.resolve(elementId);
    await this.run('tap', `@${element.ref}`);
    await this.run('key', 'cmd+a');
    await this.run('key', 'delete');
  }

  async setValue(text: string, elementId: string): Promise<void> {
    if (typeof text !== 'string') throw new errors.InvalidArgumentError('Text must be a string');
    if (/[\uE000-\uE005\uE008-\uF8FF]/u.test(text)) {
      throw new errors.InvalidArgumentError('Unsupported WebDriver special key');
    }
    if (text.split(/[\uE006\uE007\r\n]/).some((piece) => piece.startsWith('--'))) {
      throw new errors.InvalidArgumentError('Text beginning with -- is not supported by the x86sim CLI');
    }
    const element = await this.resolve(elementId);
    const pieces = text.split(/(\uE006|\uE007|\r\n|\r|\n)/);
    let focused = false;
    for (const piece of pieces) {
      if (!piece) continue;
      if (/^(?:\uE006|\uE007|\r\n|\r|\n)$/.test(piece)) {
        if (!focused) {
          await this.run('tap', `@${element.ref}`);
          focused = true;
        }
        await this.run('key', 'return');
      } else {
        await this.run('type', piece, ...(focused ? [] : ['--into', `@${element.ref}`]));
        focused = true;
      }
    }
  }

  async getText(elementId: string): Promise<string> {
    const element = await this.resolve(elementId);
    return element.label ?? element.value ?? '';
  }

  async getAttribute(name: string, elementId: string): Promise<string | null> {
    if (name !== 'value') throw new errors.NotYetImplementedError(`Attribute ${name} is not supported`);
    return (await this.resolve(elementId)).value ?? null;
  }

  async getElementRect(elementId: string): Promise<{x: number; y: number; width: number; height: number}> {
    const {frame} = await this.resolve(elementId);
    if (!Array.isArray(frame) || frame.length !== 4 || !frame.every(Number.isFinite) || frame[2] < 0 || frame[3] < 0) {
      throw new errors.UnknownError('Snapshot does not contain a valid element frame');
    }
    return {x: frame[0], y: frame[1], width: frame[2], height: frame[3]};
  }

  async elementDisplayed(elementId: string): Promise<boolean> {
    const {element: {frame}, snapshot: {screen}} = await this.resolveWithSnapshot(elementId);
    if (!Array.isArray(frame) || frame.length !== 4 || !frame.every(Number.isFinite)) {
      throw new errors.UnknownError('Snapshot does not contain a valid element frame');
    }
    if (!Array.isArray(screen) || screen.length !== 2 || !screen.every(Number.isFinite)) {
      throw new errors.UnknownError('Snapshot does not contain valid screen dimensions');
    }
    return frame[2] > 0 && frame[3] > 0 && frame[0] < screen[0] && frame[1] < screen[1] &&
      frame[0] + frame[2] > 0 && frame[1] + frame[3] > 0;
  }

  async setUrl(url: string): Promise<void> {
    let parsed: URL;
    try { parsed = new URL(url); } catch { throw new errors.InvalidArgumentError('Invalid URL'); }
    if (!['http:', 'https:'].includes(parsed.protocol)) {
      throw new errors.InvalidArgumentError('Only HTTP and HTTPS navigation is supported');
    }
    this.elements.clear();
    await this.run('open', url);
  }

  async getUrl(): Promise<string> {
    const webview = (await this.snapshot()).elements.find((el) => el.role === 'webview' && typeof el.value === 'string');
    if (!webview?.value) throw new errors.UnknownError('No Safari webview URL in snapshot');
    if (webview.value.endsWith('…')) throw new errors.UnknownError('x86sim truncated the Safari webview URL');
    return webview.value;
  }

  async getContexts(): Promise<string[]> {
    return [NATIVE_CONTEXT];
  }

  async getCurrentContext(): Promise<string> {
    return NATIVE_CONTEXT;
  }

  async setContext(name: string): Promise<void> {
    if (typeof name !== 'string' || !name.trim()) {
      throw new errors.InvalidArgumentError('Context name must be a non-empty string');
    }
    if (name !== NATIVE_CONTEXT) {
      throw new errors.NoSuchContextError(`No such context: ${JSON.stringify(name)}; only ${NATIVE_CONTEXT} is available`);
    }
  }

  async activateApp(bundleId: string): Promise<void> {
    validateBundleId(bundleId);
    this.elements.clear();
    await this.run('launch', bundleId);
  }

  private async appStatus(bundleId: string): Promise<{installed: boolean; running: boolean}> {
    validateBundleId(bundleId);
    const output = await this.run('app-state', bundleId, '--json');
    let data: unknown;
    try {
      data = JSON.parse(output);
    } catch {
      throw new errors.UnknownError('x86sim app-state returned invalid JSON');
    }
    if (!data || typeof data !== 'object' || !('apps' in data) || !Array.isArray(data.apps) ||
        data.apps.length !== 1 || data.apps[0]?.bundle_id !== bundleId ||
        typeof data.apps[0]?.installed !== 'boolean' || typeof data.apps[0]?.running !== 'boolean') {
      throw new errors.UnknownError('x86sim app-state has an invalid schema');
    }
    return {installed: data.apps[0].installed, running: data.apps[0].running};
  }

  async isAppInstalled(bundleId: string): Promise<boolean> {
    return (await this.appStatus(bundleId)).installed;
  }

  async terminateApp(bundleId: string): Promise<boolean> {
    const {installed, running} = await this.appStatus(bundleId);
    if (!installed) throw new errors.UnknownError(`App ${bundleId} is not installed`);
    if (!running) return false;
    await this.run('terminate', bundleId);
    this.elements.clear();
    return true;
  }

  async getScreenshot(): Promise<string> {
    const directory = await mkdtemp(join(tmpdir(), 'apm2xsm-'));
    try {
      const path = join(directory, 'screen.png');
      await this.run('screenshot', path);
      const png = await readFile(path);
      if (png.length <= 8 || !png.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'))) {
        throw new errors.UnknownError('x86sim did not produce a PNG screenshot');
      }
      return png.toString('base64');
    } finally {
      await rm(directory, {recursive: true});
    }
  }

  async performActions(sequences: ActionSequence[]): Promise<void> {
    if (!Array.isArray(sequences) || sequences.length !== 1 || sequences[0]?.type !== 'key' ||
        !Array.isArray(sequences[0].actions)) {
      throw new errors.InvalidArgumentError('Only a single key input source is supported');
    }
    const actions = sequences[0].actions;
    let pressed: string | undefined;
    for (const action of actions) {
      if (action.type === 'pause' && Number.isFinite(action.duration ?? 0) && (action.duration ?? 0) >= 0) {
        if (pressed !== undefined && (action.duration ?? 0) > 0) {
          throw new errors.InvalidArgumentError('Held keys are not supported');
        }
        continue;
      }
      if (!['keyDown', 'keyUp'].includes(action.type) || typeof action.value !== 'string' ||
          [...action.value].length !== 1 || (/[\uE000-\uF8FF]/u.test(action.value) && !['\uE006', '\uE007'].includes(action.value))) {
        throw new errors.InvalidArgumentError('Unsupported key action');
      }
      if (action.type === 'keyDown') {
        if (pressed !== undefined) throw new errors.InvalidArgumentError('Held keys are not supported');
        pressed = action.value;
      } else {
        if (pressed !== action.value) throw new errors.InvalidArgumentError('Key up must match a preceding key down');
        pressed = undefined;
      }
    }
    if (pressed !== undefined) throw new errors.InvalidArgumentError('Held keys are not supported');
    for (const action of actions) {
      if (action.type === 'pause') {
        if (action.duration) await new Promise((resolve) => setTimeout(resolve, action.duration));
      } else if (action.type === 'keyDown') {
        if (['\uE006', '\uE007', '\r', '\n'].includes(action.value!)) {
          await this.run('key', 'return');
        } else {
          await this.run('type', action.value!);
        }
      }
    }
  }

  async releaseActions(): Promise<void> {
    // Key down events are sent as complete keystrokes; no key remains held.
  }
}

export default Apm2xsmDriver;
