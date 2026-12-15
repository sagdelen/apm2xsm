import assert from 'node:assert/strict';
import {setTimeout as delay} from 'node:timers/promises';

const [phone, port, fixturePid, appPath, inspectorBundle = 'org.apm2xsm.backend-probe'] = process.argv.slice(2);
assert.match(phone ?? '', /^apm2xsm-probe-[\w-]+$/);
assert.ok(Number.isInteger(Number(port)) && +port > 0 && +port < 65536);
assert.match(fixturePid ?? '', /^[1-9]\d*$/, 'Pass the foreground fixture PID from app-state');
assert.match(appPath ?? '', /^\/.*\/BackendProbe\.app$/, 'Pass the installed fixture bundle path');
let appSummary;
async function discover() {
  const response = await fetch(`http://127.0.0.1:${port}/api/web/${phone}`, {
    signal: AbortSignal.timeout(35000),
  });
  assert.ok(response.ok, `Discovery failed: HTTP ${response.status}`);
  const data = await response.json();
  appSummary = data.apps.map(({id, name, pid, bundle, pages}) => ({
    id, name, pid, bundle, count: pages.length,
  }));
  const apps = data.apps.filter((app) => app.id === `PID:${fixturePid}` && app.pid === Number(fixturePid));
  assert.ok(apps.length <= 1, 'Ambiguous fixture app');
  const [discovered] = apps;
  if (discovered) assert.equal(discovered.bundle, inspectorBundle, 'Unexpected Inspector bundle');
  const discoveredPages = discovered?.pages.filter((page) => {
    if (page.kind !== 'web-page' || !page.url.startsWith('file:')) return false;
    return decodeURIComponent(new URL(page.url).pathname).endsWith(`${appPath}/probe.html`);
  }) ?? [];
  assert.ok(discoveredPages.length <= 2, 'Ambiguous fixture pages');
  return {app: discovered, pages: discoveredPages};
}

const readyBy = Date.now() + 25000;
let discovery = await discover();
while (discovery.pages.length !== 2 && Date.now() < readyBy) {
  await delay(500);
  discovery = await discover();
}
const {app, pages} = discovery;
assert.ok(app, `No fixture PID before discovery deadline: ${JSON.stringify(appSummary)}`);
assert.ok(Number.isSafeInteger(app.pid) && app.id === `PID:${app.pid}`);
assert.equal(pages.length, 2, 'Expected two fixture pages');
assert.equal(pages[0].url, pages[1].url, 'Fixture pages must share one URL');
assert.equal(new Set(pages.map(({id}) => id)).size, 2);
for (const page of pages) {
  assert.ok(page.bundle === inspectorBundle && page.app_id === app.id);
  assert.ok(Number.isSafeInteger(page.page) && page.page > 0);
  assert.equal(page.id, `${app.id}/${page.page}`);
}

async function attach(page) {
  const ws = new WebSocket(
    `ws://127.0.0.1:${port}/inspect-ws/${phone}/${encodeURIComponent(app.id)}/${page.page}`,
  );
  const events = [];
  const pending = new Map();
  let sequence = 0;
  let target;
  let resolveTarget;
  let rejectTarget;
  const targetReady = new Promise((resolve, reject) => {
    resolveTarget = resolve;
    rejectTarget = reject;
  });
  const connectionTimer = setTimeout(() => rejectTarget(new Error(`No target for ${page.id}`)), 25000);
  const fail = () => {
    const error = new Error(`Inspector disconnected for ${page.id}`);
    rejectTarget(error);
    for (const {reject, timer} of pending.values()) {
      clearTimeout(timer);
      reject(error);
    }
    pending.clear();
  };
  ws.addEventListener('close', fail);
  ws.addEventListener('error', fail);
  ws.addEventListener('message', ({data}) => {
    const message = JSON.parse(data);
    const info = message.params?.targetInfo;
    if (!target && message.method === 'Target.targetCreated' && info?.type === 'page' && !info.isProvisional) {
      target = info.targetId;
      resolveTarget();
    }
    let reply = message;
    if (message.method === 'Target.dispatchMessageFromTarget') {
      if (message.params?.targetId !== target) return;
      reply = JSON.parse(message.params.message);
    }
    if (reply.method) events.push(reply);
    const request = pending.get(reply.id);
    if (!request || (!reply.error && (!reply.result || reply === message))) return;
    pending.delete(reply.id);
    clearTimeout(request.timer);
    if (reply.error) request.reject(new Error(JSON.stringify(reply.error)));
    else request.resolve(reply.result);
  });
  try {
    await targetReady;
  } catch (error) {
    ws.close();
    throw error;
  } finally {
    clearTimeout(connectionTimer);
  }
  return {
    target,
    events,
    close: () => ws.close(),
    call(method, params = {}) {
      return new Promise((resolve, reject) => {
        const id = ++sequence;
        const timer = setTimeout(() => {
          pending.delete(id);
          reject(new Error(`${page.id} ${method} timed out`));
        }, 10000);
        pending.set(id, {resolve, reject, timer});
        ws.send(JSON.stringify({
          id, method: 'Target.sendMessageToTarget',
          params: {targetId: target, message: JSON.stringify({id, method, params})},
        }));
      });
    },
  };
}

async function inspect(connection, page) {
  const {root} = await connection.call('DOM.getDocument');
  assert.equal(root.documentURL, page.url);
  const {outerHTML} = await connection.call('DOM.getOuterHTML', {nodeId: root.nodeId});
  const marker = outerHTML.match(/id="marker">(fixture-[AB])</)?.[1];
  assert.ok(marker, 'Expected initialized fixture marker');
  return {nodeId: root.nodeId, marker};
}

const sockets = [];
try {
  for (const page of pages) sockets.push(await attach(page));
  const [a, b] = sockets;
  const before = await Promise.all(sockets.map((socket, index) => inspect(socket, pages[index])));
  assert.deepEqual(before.map(({marker}) => marker).sort(), ['fixture-A', 'fixture-B']);
  console.log('Same URL, distinct exact pages', JSON.stringify(pages.map(({id}, i) => ({
    id, target: sockets[i].target, ...before[i],
  }))));
  await Promise.all(sockets.map((socket) => socket.call('Page.enable')));
  const initial = a.events.length;
  await a.call('Page.reload');
  const deadline = Date.now() + 15000;
  while (Date.now() < deadline && !a.events.slice(initial).some(({method}) => method === 'DOM.documentUpdated')) {
    await delay(150);
  }
  assert.ok(a.events.slice(initial).some(({method}) => method === 'DOM.documentUpdated'), 'Expected document invalidation');
  await assert.rejects(a.call('DOM.getOuterHTML', {nodeId: before[0].nodeId}), /Missing node for given nodeId/);
  const unchanged = await b.call('DOM.getOuterHTML', {nodeId: before[1].nodeId});
  assert.match(unchanged.outerHTML, new RegExp(`id="marker">${before[1].marker}<`));
  let fresh;
  while (Date.now() < deadline) {
    try {
      fresh = await inspect(a, pages[0]);
      break;
    } catch (error) {
      if (Date.now() + 150 >= deadline) throw error;
      await delay(150);
    }
  }
  assert.equal(fresh?.marker, before[0].marker, 'Reload must remain on the same bound view');
  console.log('Reload invalidated only the selected view; sibling DOM node remained addressable');
} finally {
  sockets.forEach((socket) => socket.close());
}
