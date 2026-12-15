import {errors} from '@appium/base-driver';
import type {SafariPage} from './web-inspector.js';

type JsonObject = Record<string, unknown>;

function object(value: unknown): JsonObject | undefined {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? value as JsonObject : undefined;
}

export interface InspectorPage {
  readSource(): Promise<string>;
  findCss(selector: string): Promise<number[]>;
  readText(nodeId: number): Promise<string>;
  close(): void;
}

class InspectorCommandError extends Error {
  constructor(readonly method: string, message: string) {
    super(message);
  }
}

export async function openInspectorPage(
  port: number, phone: string, page: SafariPage, timeout: number,
): Promise<InspectorPage> {
  const identity = /^(PID:[1-9]\d*)\/([1-9]\d*)$/.exec(page.id);
  if (!identity || identity[0] !== page.id || !phone || /[^a-zA-Z0-9_-]/.test(phone) || !URL.canParse(page.url) ||
      !['http:', 'https:'].includes(new URL(page.url).protocol)) {
    throw new errors.NoSuchContextError('The selected Safari page has no supported exact Inspector identity');
  }
  const [, app, number] = identity;
  const socket = new WebSocket(`ws://127.0.0.1:${port}/inspect-ws/${phone}/${encodeURIComponent(app)}/${number}`);
  const stale = () => new errors.NoSuchContextError('The selected Safari Inspector target is no longer available');
  let target: string | undefined;
  let failure: Error | undefined;
  let busy = false;
  let rootId: number | undefined;
  let nextId = 0;
  let pending: {id: number; method: string; resolve: (result: JsonObject) => void; reject: (error: Error) => void} | undefined;
  let readyResolve!: () => void;
  let readyReject!: (error: Error) => void;
  const ready = new Promise<void>((resolve, reject) => {
    readyResolve = resolve;
    readyReject = reject;
  });
  let timer: ReturnType<typeof setTimeout>;
  const stop = (error: Error) => {
    if (failure) return;
    failure = error;
    clearTimeout(timer);
    readyReject(error);
    pending?.reject(error);
    pending = undefined;
    socket.close();
  };
  const armTimeout = () => {
    timer = setTimeout(() => stop(new errors.UnknownError('Exact Safari Inspector request timed out')), timeout);
  };
  armTimeout();
  socket.addEventListener('error', () => stop(new errors.UnknownError('Cannot connect to the loopback x86sim Inspector bridge')));
  socket.addEventListener('close', () => stop(stale()));
  socket.addEventListener('message', ({data}) => {
    if (failure) return;
    try {
      if (typeof data !== 'string' || Buffer.byteLength(data) > 16 * 1024 * 1024) {
        throw new errors.UnknownError('Invalid or oversized Inspector message');
      }
      const message = object(JSON.parse(data));
      if (!message) throw new errors.UnknownError('Invalid Inspector message');
      const params = object(message.params);
      if (message.method === 'Target.targetCreated') {
        const info = object(params?.targetInfo);
        if (info?.type !== 'page' || info.isProvisional === true) return;
        if (typeof info.targetId !== 'string' || !info.targetId || (target && info.targetId !== target)) {
          throw stale();
        }
        if (target) return;
        target = info.targetId;
        clearTimeout(timer);
        readyResolve();
        return;
      }
      if ((target && message.method === 'Target.targetDestroyed' && params?.targetId === target) ||
          (target && message.method === 'Target.didCommitProvisionalTarget' && params?.oldTargetId === target)) {
        throw stale();
      }
      if (pending && message.id === pending.id && message.error) throw stale();
      if (message.method !== 'Target.dispatchMessageFromTarget' || !params || !target || params.targetId !== target) return;
      if (typeof params.message !== 'string') throw new errors.UnknownError('Invalid Inspector target message');
      const reply = object(JSON.parse(params.message));
      if (reply?.method === 'DOM.documentUpdated' || reply?.method === 'Page.frameNavigated') throw stale();
      if (!pending || reply?.id !== pending.id) return;
      const result = object(reply.result);
      clearTimeout(timer);
      const {resolve, reject, method} = pending;
      pending = undefined;
      if (reply.error) {
        const detail = object(reply.error);
        reject(new InspectorCommandError(method, typeof detail?.message === 'string' ? detail.message : 'Inspector command failed'));
      } else if (!result) {
        reject(new errors.UnknownError('Exact Safari Inspector returned an invalid command result'));
      } else {
        resolve(result);
      }
    } catch (error) {
      stop(error instanceof Error && !(error instanceof SyntaxError) ? error :
        new errors.UnknownError('Inspector returned invalid JSON'));
    }
  });

  await ready;
  const call = (method: string, params: JsonObject = {}) => new Promise<JsonObject>((resolve, reject) => {
    if (failure) { reject(failure); return; }
    const id = ++nextId;
    pending = {id, resolve, reject, method};
    armTimeout();
    try {
      socket.send(JSON.stringify({
        id, method: 'Target.sendMessageToTarget',
        params: {targetId: target, message: JSON.stringify({id, method, params})},
      }));
    } catch {
      stop(stale());
    }
  });
  const validId = (id: unknown): id is number =>
    typeof id === 'number' && Number.isSafeInteger(id) && id > 0;
  const documentId = async () => {
    const {frameTree} = await call('Page.getResourceTree');
    if (object(object(frameTree)?.frame)?.url !== page.url) throw stale();
    if (rootId === undefined) {
      await call('Page.enable');
      const {root} = await call('DOM.getDocument');
      const document = object(root);
      if (document?.documentURL !== page.url || document.nodeType !== 9 || !validId(document.nodeId)) throw stale();
      rootId = document.nodeId;
    }
    return rootId;
  };
  const execute = async <T>(operation: () => Promise<T>): Promise<T> => {
    if (busy) throw new errors.UnknownError('An Inspector command is already in progress');
    busy = true;
    try {
      return await operation();
    } catch (error) {
      if (!(error instanceof errors.InvalidSelectorError) && !(error instanceof errors.StaleElementReferenceError) && error instanceof Error) {
        stop(error);
      }
      throw error;
    } finally {
      busy = false;
    }
  };
  return {
    readSource: () => execute(async () => {
      const nodeId = await documentId();
      const {outerHTML} = await call('DOM.getOuterHTML', {nodeId});
      if (failure) throw failure;
      if (typeof outerHTML !== 'string' || !outerHTML) {
        throw new errors.UnknownError('Exact Safari Inspector returned invalid page source');
      }
      return outerHTML;
    }),
    findCss: (selector) => execute(async () => {
      const nodeId = await documentId();
      try {
        const result = await call('DOM.querySelectorAll', {nodeId, selector});
        if (!Array.isArray(result.nodeIds) || !result.nodeIds.every(validId)) {
          throw new errors.UnknownError('Exact Safari Inspector returned invalid CSS matches');
        }
        return result.nodeIds;
      } catch (error) {
        if (error instanceof InspectorCommandError && /syntax|invalid selector/i.test(error.message)) {
          throw new errors.InvalidSelectorError('Invalid CSS selector');
        }
        throw error;
      }
    }),
    readText: (nodeId) => execute(async () => {
      await documentId();
      let objectId: string;
      try {
        const {object: remote} = await call('DOM.resolveNode', {nodeId});
        const value = object(remote)?.objectId;
        if (typeof value !== 'string' || !value) throw new errors.UnknownError('Inspector returned an invalid DOM node');
        objectId = value;
      } catch (error) {
        if (error instanceof InspectorCommandError && /missing node|no node/i.test(error.message)) {
          throw new errors.StaleElementReferenceError('The selected web element is no longer available');
        }
        throw error;
      }
      const result = await call('Runtime.callFunctionOn', {
        objectId, functionDeclaration: 'function() { return this.isConnected ? this.innerText : null; }',
        returnByValue: true,
      });
      await call('Runtime.releaseObject', {objectId});
      if (failure) throw failure;
      if (result.wasThrown === true) throw new errors.UnknownError('Web element text read failed');
      const value = object(result.result)?.value;
      if (value === null) throw new errors.StaleElementReferenceError('The selected web element is no longer connected');
      if (typeof value !== 'string') throw new errors.UnknownError('Web element does not expose rendered text');
      return value;
    }),
    close: () => stop(stale()),
  };
}
