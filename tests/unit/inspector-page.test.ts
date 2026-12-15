import {afterEach, describe, expect, it, vi} from 'vitest';
import {openInspectorPage} from '../../src/inspector-page.js';

const page = {id: 'PID:123/4', url: 'http://127.0.0.1/fixture'};
const html = '<main>Inspector fixture 42</main>';

class InspectorSocket extends EventTarget {
  static latest: InspectorSocket;
  readonly send = vi.fn<(text: string) => void>();
  readonly close = vi.fn();

  constructor(readonly url: string) {
    super();
    InspectorSocket.latest = this;
  }

  message(data: object) {
    this.dispatchEvent(new MessageEvent('message', {data: JSON.stringify(data)}));
  }

  targetMessage(targetId: string, message: object) {
    this.message({method: 'Target.dispatchMessageFromTarget', params: {targetId, message: JSON.stringify(message)}});
  }
}

async function attach() {
  vi.stubGlobal('WebSocket', InspectorSocket);
  const opened = openInspectorPage(14730, 'test-device', page, 1000);
  const socket = InspectorSocket.latest;
  socket.message({method: 'Target.targetCreated', params: {targetInfo: {targetId: 'target-1', type: 'page'}}});
  return {connection: await opened, socket};
}

afterEach(() => vi.unstubAllGlobals());

describe('exact Safari Inspector source', () => {
  it('uses the exact bridge route and reads only the document node on the bound target', async () => {
    const {connection, socket} = await attach();
    expect(socket.url).toBe('ws://127.0.0.1:14730/inspect-ws/test-device/PID%3A123/4');
    const methods: string[] = [];
    socket.send.mockImplementation((text) => {
      const request = JSON.parse(text);
      expect(request.params.targetId).toBe('target-1');
      const {id, method, params} = JSON.parse(request.params.message);
      methods.push(method);
      const reply = (result: object) => socket.targetMessage('target-1', {id, result});
      if (method === 'Page.getResourceTree') {
        socket.targetMessage('other-target', {id, result: {frameTree: {frame: {url: 'http://unselected.test/'}}}});
        reply({frameTree: {frame: {url: page.url}}});
      } else if (method === 'Page.enable') {
        reply({});
      } else if (method === 'DOM.getDocument') {
        reply({root: {documentURL: page.url, nodeType: 9, nodeId: 7}});
      } else {
        expect(params).toEqual({nodeId: 7});
        reply({outerHTML: html});
      }
    });
    await expect(connection.readSource()).resolves.toBe(html);
    expect(methods).toEqual(['Page.getResourceTree', 'Page.enable', 'DOM.getDocument', 'DOM.getOuterHTML']);
    connection.close();
    expect(socket.close).toHaveBeenCalledOnce();
  });

  it('passes CSS as structured data and preserves handles across page-source reads', async () => {
    const {connection, socket} = await attach();
    const calls: {method: string; params: Record<string, unknown>}[] = [];
    socket.send.mockImplementation((text) => {
      const {id, method, params} = JSON.parse(JSON.parse(text).params.message);
      calls.push({method, params});
      const reply = (result: object) => socket.targetMessage('target-1', {id, result});
      if (method === 'Page.getResourceTree') reply({frameTree: {frame: {url: page.url}}});
      else if (method === 'Page.enable' || method === 'Runtime.releaseObject') reply({});
      else if (method === 'DOM.getDocument') reply({root: {documentURL: page.url, nodeType: 9, nodeId: 7}});
      else if (method === 'DOM.querySelectorAll') reply({nodeIds: params.selector === '#fixture' ? [21] : []});
      else if (method === 'DOM.getOuterHTML') reply({outerHTML: html});
      else if (method === 'DOM.resolveNode') reply({object: {objectId: 'obj-21'}});
      else if (method === 'Runtime.callFunctionOn') reply({result: {value: 'Inspector fixture 42'}});
      else throw new Error(`Unexpected command ${method}`);
    });
    expect(await connection.findCss('#fixture')).toEqual([21]);
    expect(await connection.findCss('.missing')).toEqual([]);
    expect(await connection.readSource()).toBe(html);
    expect(await connection.readText(21)).toBe('Inspector fixture 42');
    expect(calls.filter(({method}) => method === 'DOM.getDocument')).toHaveLength(1);
    expect(calls.filter(({method}) => method === 'DOM.querySelectorAll').map(({params}) => params.selector))
      .toEqual(['#fixture', '.missing']);
    expect(calls.find(({method}) => method === 'Runtime.callFunctionOn')?.params.functionDeclaration)
      .toBe('function() { return this.isConnected ? this.innerText : null; }');
    connection.close();
  });

  it('does not rebind a node after document invalidation', async () => {
    const {connection, socket} = await attach();
    socket.targetMessage('target-1', {method: 'DOM.documentUpdated'});
    await expect(connection.readText(21)).rejects.toThrow('no longer available');
    expect(socket.send).not.toHaveBeenCalled();
  });

  it('rejects invalid CSS and keeps the attachment usable', async () => {
    const {connection, socket} = await attach();
    socket.send.mockImplementation((text) => {
      const {id, method, params} = JSON.parse(JSON.parse(text).params.message);
      if (method === 'DOM.querySelectorAll' && params.selector === '[') {
        socket.targetMessage('target-1', {id, error: {message: 'SyntaxError: invalid selector'}});
        return;
      }
      const result = method === 'Page.getResourceTree' ? {frameTree: {frame: {url: page.url}}}
        : method === 'DOM.getDocument' ? {root: {documentURL: page.url, nodeType: 9, nodeId: 7}}
          : method === 'DOM.querySelectorAll' ? {nodeIds: [21]} : {};
      socket.targetMessage('target-1', {id, result});
    });
    await expect(connection.findCss('[')).rejects.toThrow('Invalid CSS selector');
    expect(await connection.findCss('#fixture')).toEqual([21]);
    connection.close();
  });

  it('rejects detached nodes rather than looking them up again by selector', async () => {
    const {connection, socket} = await attach();
    socket.send.mockImplementation((text) => {
      const {id, method} = JSON.parse(JSON.parse(text).params.message);
      if (method === 'DOM.resolveNode') {
        socket.targetMessage('target-1', {id, error: {message: 'Missing node for given nodeId'}});
        return;
      }
      const result = method === 'Page.getResourceTree' ? {frameTree: {frame: {url: page.url}}}
        : method === 'DOM.getDocument' ? {root: {documentURL: page.url, nodeType: 9, nodeId: 7}} : {};
      socket.targetMessage('target-1', {id, result});
    });
    await expect(connection.readText(21)).rejects.toThrow('no longer available');
    expect(socket.send.mock.calls.map(([text]) => JSON.parse(JSON.parse(text).params.message).method))
      .not.toContain('DOM.querySelectorAll');
    connection.close();
  });

  it('rejects a changed URL without making a DOM request or reconnecting', async () => {
    const {connection, socket} = await attach();
    socket.send.mockImplementation((text) => {
      const {id} = JSON.parse(JSON.parse(text).params.message);
      socket.targetMessage('target-1', {id, result: {frameTree: {frame: {url: 'http://unselected.test/'}}}});
    });
    for (let i = 0; i < 2; i++) {
      await expect(connection.readSource()).rejects.toThrow('no longer available');
    }
    expect(socket.send).toHaveBeenCalledOnce();
    expect(JSON.parse(JSON.parse(socket.send.mock.calls[0][0]).params.message).method).toBe('Page.getResourceTree');
    expect(InspectorSocket.latest).toBe(socket);
  });

  it('invalidates an idle attachment on a WebKit target swap instead of following the new target', async () => {
    const {connection, socket} = await attach();
    socket.message({method: 'Target.didCommitProvisionalTarget', params: {oldTargetId: 'target-1', newTargetId: 'target-2'}});
    await expect(connection.readSource()).rejects.toThrow('no longer available');
    expect(socket.send).not.toHaveBeenCalled();
    expect(socket.close).toHaveBeenCalledOnce();
  });
});
