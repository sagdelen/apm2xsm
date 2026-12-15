import {execFile} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import {mkdtemp, readFile, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {promisify} from 'node:util';
import {BaseDriver, errors} from '@appium/base-driver';
import {inspectorCall, safariContextName, safariPages} from './web-inspector.js';
import {acquireDeviceLease, type DeviceLease} from './device-lease.js';
import {openInspectorPage, type InspectorPage} from './inspector-page.js';

const execFileAsync = promisify(execFile);
const ELEMENT_KEY = 'element-6066-11e4-a52e-4f735466cecf';
const NATIVE_CONTEXT = 'NATIVE_APP';
const nativeClassRoles = new Map([
  ['XCUIElementTypeTextField', 'textfield'],
  ['XCUIElementTypeButton', 'button'],
]);
const actionKeys = new Map([
  ['\uE003', 'delete'],
  ['\uE006', 'return'],
  ['\uE007', 'return'],
]);
const constraints = {
  deviceName: {presence: true, isString: true},
  automationName: {presence: true, isString: true},
  bundleId: {isString: true},
  x86simExecutable: {isString: true},
  x86simTimeoutMs: {isNumber: true},
  x86simWebInspector: {isBoolean: true},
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
interface InputAction {
  type: string;
  value?: string;
  duration?: number;
  x?: number;
  y?: number;
  origin?: string;
  button?: number;
}
interface ActionSequence {
  type: string;
  id: string;
  parameters?: {pointerType?: string};
  actions: InputAction[];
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
  locatorStrategies = ['accessibility id', 'class name', 'css selector'];
  private device = '';
  private executable = 'x86sim';
  private commandTimeout = 30_000;
  private elements = new Map<string, StoredElement>();
  private webElements = new Map<string, {page: InspectorPage; nodeId: number}>();
  private ownsDevice = false;
  private deviceKey = '';
  private deviceLease?: DeviceLease;
  private webInspector = false;
  private currentContext = NATIVE_CONTEXT;
  private inspectorPort?: number;
  private inspectorPage?: InspectorPage;

  async createSession(caps: Parameters<BaseDriver<typeof constraints>['createSession']>[0]) {
    const result = await super.createSession(caps);
    try {
      const {deviceName, automationName, bundleId, x86simExecutable, x86simTimeoutMs, x86simWebInspector, app, noReset, fullReset} = this.caps;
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
      this.webInspector = x86simWebInspector === true;
      this.currentContext = NATIVE_CONTEXT;
      const inspectorPort = this.webInspector ? process.env.APM2XSM_INSPECTOR_PORT : undefined;
      if (inspectorPort !== undefined && (!/^[1-9]\d{0,4}$/.test(inspectorPort) || Number(inspectorPort) > 65535)) {
        throw new errors.SessionNotCreatedError('APM2XSM_INSPECTOR_PORT must be a loopback TCP port number');
      }
      this.inspectorPort = inspectorPort === undefined ? undefined : Number(inspectorPort);
      const {phone} = await this.snapshot();
      if (activeDevices.has(phone)) {
        throw new errors.SessionNotCreatedError(`Device ${this.device} already has an active session`);
      }
      activeDevices.add(phone);
      this.deviceKey = phone;
      this.ownsDevice = true;
      this.deviceLease = await acquireDeviceLease(phone, this.executable, this.commandTimeout);
      if (bundleId !== undefined) await this.run('launch', '--terminate-running-process', bundleId);
      return result;
    } catch (error) {
      await this.deleteSession();
      if (error instanceof errors.SessionNotCreatedError) throw error;
      throw new errors.SessionNotCreatedError(`Cannot start x86sim session: ${String(error)}`);
    }
  }

  async deleteSession(sessionId?: string | null): Promise<void> {
    this.inspectorPage?.close();
    this.inspectorPage = undefined;
    try {
      await this.deviceLease?.close();
    } finally {
      this.deviceLease = undefined;
      if (this.ownsDevice) activeDevices.delete(this.deviceKey);
      this.ownsDevice = false;
      this.deviceKey = '';
      this.elements.clear();
      this.webElements.clear();
      this.currentContext = NATIVE_CONTEXT;
      this.inspectorPort = undefined;
      this.webInspector = false;
      await super.deleteSession(sessionId);
    }
  }

  private async run(...args: string[]): Promise<string> {
    if (this.deviceLease) return await this.deviceLease.run(args);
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
    this.requireNativeContext();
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
    if (this.currentContext !== NATIVE_CONTEXT) {
      if (context !== undefined) throw new errors.NotYetImplementedError('Scoped element searches are not supported');
      if (strategy !== 'css selector') throw new errors.InvalidSelectorError('Only CSS selectors are supported in a web context');
      if (typeof selector !== 'string') throw new errors.InvalidSelectorError('Selector must be a string');
      const page = this.inspectorPage;
      if (!page) throw new errors.NotYetImplementedError('Web CSS lookup requires APM2XSM_INSPECTOR_PORT');
      const deadline = Date.now() + (this.implicitWaitMs ?? 0);
      let matches: number[];
      do {
        matches = await page.findCss(selector);
        if (this.inspectorPage !== page || this.currentContext === NATIVE_CONTEXT) {
          throw new errors.NoSuchContextError('The selected web context is no longer active');
        }
        if (matches.length || Date.now() >= deadline) break;
        await new Promise((resolve) => setTimeout(resolve, Math.min(250, deadline - Date.now())));
      } while (true);
      if (!matches.length && !multiple) throw new errors.NoSuchElementError('No matching web element');
      const found = (multiple ? matches : matches.slice(0, 1)).map((nodeId) => {
        const id = randomUUID();
        this.webElements.set(id, {page, nodeId});
        return {[ELEMENT_KEY]: id};
      });
      return multiple ? found : found[0];
    }
    this.requireNativeContext();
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
    const webElement = this.webElements.get(elementId);
    if (webElement || this.currentContext !== NATIVE_CONTEXT) {
      if (!webElement || this.inspectorPage !== webElement.page || this.currentContext === NATIVE_CONTEXT) {
        throw new errors.StaleElementReferenceError('The selected web element is no longer available');
      }
      try {
        return await webElement.page.readText(webElement.nodeId);
      } catch (error) {
        if (error instanceof errors.NoSuchContextError) {
          throw new errors.StaleElementReferenceError('The selected web element belongs to a stale document');
        }
        throw error;
      }
    }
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
    this.requireNativeContext();
    let parsed: URL;
    try { parsed = new URL(url); } catch { throw new errors.InvalidArgumentError('Invalid URL'); }
    if (!['http:', 'https:'].includes(parsed.protocol)) {
      throw new errors.InvalidArgumentError('Only HTTP and HTTPS navigation is supported');
    }
    this.elements.clear();
    await this.run('open', url);
  }

  async getUrl(): Promise<string> {
    this.requireNativeContext();
    const webview = (await this.snapshot()).elements.find((el) => el.role === 'webview' && typeof el.value === 'string');
    if (!webview?.value) throw new errors.UnknownError('No Safari webview URL in snapshot');
    if (webview.value.endsWith('…')) throw new errors.UnknownError('x86sim truncated the Safari webview URL');
    return webview.value;
  }

  async getContexts(): Promise<string[]> {
    if (!this.webInspector) return [NATIVE_CONTEXT];
    const result = await inspectorCall(this.executable, this.deviceKey, this.commandTimeout, 'web_targets');
    return [NATIVE_CONTEXT, ...safariPages(result).map(safariContextName)];
  }

  async getCurrentContext(): Promise<string> {
    return this.currentContext;
  }

  async setContext(name: string): Promise<void> {
    if (typeof name !== 'string' || !name.trim()) {
      throw new errors.InvalidArgumentError('Context name must be a non-empty string');
    }
    if (name === NATIVE_CONTEXT) {
      if (this.currentContext !== name) this.elements.clear();
      this.inspectorPage?.close();
      this.inspectorPage = undefined;
      this.currentContext = name;
      return;
    }
    if (!this.webInspector) throw new errors.NoSuchContextError(`No such context: ${JSON.stringify(name)}; only ${NATIVE_CONTEXT} is available`);
    const sessionId = this.sessionId;
    const phone = this.deviceKey;
    const port = this.inspectorPort;
    const result = await inspectorCall(this.executable, phone, this.commandTimeout, 'web_targets');
    if (!sessionId || this.sessionId !== sessionId) throw new errors.NoSuchDriverError();
    const page = safariPages(result).find((item) => safariContextName(item) === name);
    if (!page) throw new errors.NoSuchContextError(`No such context: ${JSON.stringify(name)}`);
    const attachment = port === undefined ? undefined : await openInspectorPage(port, phone, page, this.commandTimeout);
    if (this.sessionId !== sessionId) {
      attachment?.close();
      throw new errors.NoSuchDriverError();
    }
    this.inspectorPage?.close();
    this.inspectorPage = attachment;
    this.elements.clear();
    this.currentContext = name;
  }

  private requireNativeContext(): void {
    if (this.currentContext !== NATIVE_CONTEXT) {
      throw new errors.NotYetImplementedError('This command is not supported in a web context');
    }
  }

  async getPageSource(): Promise<string> {
    if (this.currentContext === NATIVE_CONTEXT) throw new errors.NotYetImplementedError('Native page source is not supported');
    if (!this.inspectorPage) {
      throw new errors.NotYetImplementedError('Web page source requires APM2XSM_INSPECTOR_PORT; x86sim MCP is discovery only');
    }
    return await this.inspectorPage.readSource();
  }

  async activateApp(bundleId: string): Promise<void> {
    validateBundleId(bundleId);
    this.elements.clear();
    await this.run('launch', bundleId);
  }

  private async appStatus(bundleId: string): Promise<{installed: boolean; running: boolean; processes: unknown}> {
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
    return {installed: data.apps[0].installed, running: data.apps[0].running, processes: data.apps[0].processes};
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

  async queryAppState(bundleId: string): Promise<number> {
    const {installed, running, processes} = await this.appStatus(bundleId);
    if (!installed) throw new errors.UnknownError(`App ${bundleId} is not installed`);
    if (!running) {
      if (processes !== undefined && (!Array.isArray(processes) || processes.length !== 0)) {
        throw new errors.UnknownError('x86sim app-state has inconsistent stopped process data');
      }
      return 1;
    }
    if (!Array.isArray(processes) || processes.length !== 1 || typeof processes[0]?.state !== 'string') {
      throw new errors.UnknownError('x86sim app-state does not contain one process state');
    }
    if (processes[0].state !== 'foreground') {
      throw new errors.UnknownError(`Unsupported x86sim app state: ${processes[0].state}`);
    }
    return 4;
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
    this.requireNativeContext();
    if (Array.isArray(sequences) && sequences.length === 1 && sequences[0]?.type === 'pointer') {
      await this.performPointerTap(sequences[0]);
      return;
    }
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
          [...action.value].length !== 1 || (/[\uE000-\uF8FF]/u.test(action.value) && !actionKeys.has(action.value))) {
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
        const key = actionKeys.get(action.value!) ?? (['\r', '\n'].includes(action.value!) ? 'return' : undefined);
        if (key) {
          await this.run('key', key);
        } else {
          await this.run('type', action.value!);
        }
      }
    }
  }

  private async performPointerTap(sequence: ActionSequence): Promise<void> {
    const actions = sequence.actions;
    if (sequence.parameters?.pointerType !== 'touch' || Object.keys(sequence.parameters).some((key) => key !== 'pointerType') ||
        !Array.isArray(actions) || actions.length !== 3 ||
        actions[0]?.type !== 'pointerMove' || (actions[0].origin !== undefined && actions[0].origin !== 'viewport') ||
        (actions[0].duration !== undefined && actions[0].duration !== 0) ||
        !Number.isInteger(actions[0].x) || !Number.isInteger(actions[0].y) ||
        actions[1]?.type !== 'pointerDown' || actions[1].button !== 0 ||
        actions[2]?.type !== 'pointerUp' || actions[2].button !== 0) {
      throw new errors.InvalidArgumentError('Only a single viewport touch tap is supported');
    }
    const allowed = [
      new Set(['type', 'duration', 'origin', 'x', 'y']),
      new Set(['type', 'button']),
      new Set(['type', 'button']),
    ];
    if (actions.some((action, index) => Object.keys(action).some((key) => !allowed[index].has(key)))) {
      throw new errors.InvalidArgumentError('Additional pointer properties are not supported');
    }
    const {x, y} = actions[0];
    if (x === undefined || y === undefined) throw new errors.InvalidArgumentError('Tap coordinates are required');
    const {screen} = await this.snapshot();
    if (!Array.isArray(screen) || screen.length !== 2 || !screen.every(Number.isFinite) ||
        screen[0] <= 0 || screen[1] <= 0) {
      throw new errors.UnknownError('Snapshot does not contain valid screen dimensions');
    }
    if (x < 0 || y < 0 || x >= screen[0] || y >= screen[1]) {
      throw new errors.InvalidArgumentError('Tap coordinates are outside the screen');
    }
    const png = Buffer.from(await this.getScreenshot(), 'base64');
    if (png.length < 24 || png.readUInt32BE(8) !== 13 || png.toString('ascii', 12, 16) !== 'IHDR') {
      throw new errors.UnknownError('Screenshot does not contain PNG dimensions');
    }
    const width = png.readUInt32BE(16);
    const height = png.readUInt32BE(20);
    const scaleX = width / screen[0];
    const scaleY = height / screen[1];
    if (!width || !height || Math.abs(scaleX - scaleY) > 0.001) {
      throw new errors.UnknownError('Screenshot and screen dimensions do not have a uniform scale');
    }
    await this.run('tap', String(Math.floor(x * scaleX)), String(Math.floor(y * scaleY)));
  }

  async releaseActions(): Promise<void> {
    this.requireNativeContext();
    // Supported key and touch actions complete within one request.
  }
}

export default Apm2xsmDriver;
