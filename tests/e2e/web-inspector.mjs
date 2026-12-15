import assert from 'node:assert/strict';
import {execFile} from 'node:child_process';
import {createHash} from 'node:crypto';
import {mkdir} from 'node:fs/promises';
import {createServer} from 'node:http';
import {join} from 'node:path';
import {promisify} from 'node:util';
import {remote} from 'webdriverio';

const execFileAsync = promisify(execFile);
const phone = process.env.X86SIM_PHONE ?? 'apm2xsm-m2';
const executable = process.env.X86SIM_EXECUTABLE ?? 'x86sim';
const evidence = process.env.DEMO_SCREENSHOTS_DIR;
if (evidence) await mkdir(evidence, {recursive: true});
const title = 'apm2xsm Inspector Fixture';
const path = '/apm2xsm-inspector-fixture';
const changedPath = `${path}/changed`;
const eventsPath = `${path}/events`;
const subscribers = new Set();
let command = '';
let documentLoads = 0;
const server = createServer((request, response) => {
  if (request.url === eventsPath) {
    response.writeHead(200, {'content-type': 'text/event-stream', 'cache-control': 'no-store'});
    if (command) {
      response.end(`data: ${command}\n\n`);
    } else {
      response.write(': ready\n\n');
      subscribers.add(response);
      response.once('close', () => subscribers.delete(response));
    }
    return;
  }
  if (request.url === changedPath) {
    response.writeHead(200, {'content-type': 'text/html'}).end('<title>Changed Inspector Fixture</title><main>Different document</main>');
    return;
  }
  if (request.url !== path) {
    response.writeHead(404).end();
    return;
  }
  if (command === 'reload') command = '';
  documentLoads++;
  response.writeHead(200, {'content-type': 'text/html; charset=utf-8'});
  response.end(`<!doctype html><title>${title}</title><main id="fixture"></main><span class="item">first</span><span class="item">second</span>
    <script>
      document.getElementById('fixture').textContent = 'Inspector fixture ' + (6 * 7);
      const events = new EventSource('${eventsPath}');
      events.onerror = () => events.close();
      events.onmessage = (event) => {
        events.close();
        if (event.data === 'reload') location.reload();
        else location.assign('${changedPath}');
      };
    </script>`);
});

function findFixtureTarget(url) {
  const messages = [
    {jsonrpc: '2.0', id: 1, method: 'initialize', params: {
      protocolVersion: '2025-03-26', capabilities: {}, clientInfo: {name: 'apm2xsm-inspector-probe', version: '1'},
    }},
    {jsonrpc: '2.0', method: 'notifications/initialized'},
    {jsonrpc: '2.0', id: 2, method: 'tools/call', params: {
      name: 'web_targets',
      arguments: {phone},
    }},
  ];
  return new Promise((resolve, reject) => {
    const child = execFile(executable, ['mcp'], {timeout: 30_000}, (error, stdout) => {
      if (error) return reject(error);
      try {
        const reply = stdout.trim().split('\n').map((line) => JSON.parse(line)).find((item) => item.id === 2);
        assert.ok(reply && !reply.error && !reply.result?.isError, `Inspector discovery failed: ${JSON.stringify(reply)}`);
        const pages = reply.result.structuredContent.apps.flatMap((app) => app.pages)
          .filter((page) => page.bundle === 'com.apple.mobilesafari' && page.kind === 'web-page' && page.url === url);
        assert.equal(pages.length, 1, 'Expected exactly one Safari fixture target');
        resolve(pages[0].id);
      } catch (parseError) {
        reject(parseError);
      }
    });
    child.stdin.on('error', reject);
    child.stdin.end(`${messages.map((message) => JSON.stringify(message)).join('\n')}\n`);
  });
}

await new Promise((resolve, reject) => {
  server.once('error', reject);
  server.listen(0, '127.0.0.1', resolve);
});

let browser;
try {
  const origin = `http://127.0.0.1:${server.address().port}`;
  const url = `${origin}${path}`;
  browser = await remote({
    hostname: '127.0.0.1',
    port: Number(process.env.APPIUM_PORT ?? '4723'),
    logLevel: 'error',
    connectionRetryCount: 0,
    capabilities: {
      platformName: 'iOS',
      'appium:automationName': 'Apm2xsm',
      'appium:deviceName': phone,
      'appium:x86simExecutable': executable,
      'appium:x86simWebInspector': true,
    },
  });
  await browser.url(url);
  let targets = '';
  await browser.waitUntil(async () => {
    const result = await execFileAsync(executable, [
      'inspect', phone, '--list',
    ], {timeout: 30_000});
    targets = result.stdout;
    return targets.includes(url) && targets.includes(title);
  }, {timeout: 120_000, interval: 2_000, timeoutMsg: 'Inspector did not list the local fixture'});
  const pageId = await findFixtureTarget(url);
  const context = `WEBVIEW_${encodeURIComponent(pageId)}_${createHash('sha256').update(url).digest('hex')}`;
  assert.equal(await browser.getAppiumContext(), 'NATIVE_APP');
  assert.ok((await browser.getAppiumContexts()).includes(context), 'Fixture context not exposed by Appium');
  await browser.switchAppiumContext(context);
  assert.equal(await browser.getAppiumContext(), context);
  await assert.rejects(browser.findElement('accessibility id', 'fixture'), /Only CSS selectors/);
  if (process.env.APM2XSM_INSPECTOR_PORT) {
    assert.match(await browser.getPageSource(), /<main id="fixture">Inspector fixture 42<\/main>/);
    const element = await browser.findElement('css selector', 'main#fixture');
    const elementId = element['element-6066-11e4-a52e-4f735466cecf'];
    assert.equal(await browser.getElementText(elementId), 'Inspector fixture 42');
    const items = await browser.findElements('css selector', 'span.item');
    assert.equal(items.length, 2);
    assert.equal(await browser.getElementText(items[1]['element-6066-11e4-a52e-4f735466cecf']), 'second');
    assert.deepEqual(await browser.findElements('css selector', '.not-present'), []);
    assert.equal((await browser.findElement('css selector', '.not-present')).error, 'no such element');
    if (evidence) await browser.saveScreenshot(join(evidence, '12-safari-fixture.png'));
    command = 'reload';
    for (const response of subscribers) response.end('data: reload\n\n');
    await browser.waitUntil(() => documentLoads >= 2, {timeout: 60_000, timeoutMsg: 'Fixture did not reload'});
    command = '';
    await assert.rejects(browser.getElementText(elementId), /stale document|no longer available/);
    const reloadedId = await findFixtureTarget(url);
    const reloadedContext = `WEBVIEW_${encodeURIComponent(reloadedId)}_${createHash('sha256').update(url).digest('hex')}`;
    await browser.switchAppiumContext(reloadedContext);
    await assert.rejects(browser.getElementText(elementId), /no longer available/);
    await browser.switchAppiumContext('NATIVE_APP');
    assert.equal(await browser.getAppiumContext(), 'NATIVE_APP');
    assert.equal(await browser.getUrl(), url);
    await browser.switchAppiumContext(reloadedContext);
    const attachedElement = await browser.findElement('css selector', 'main#fixture');
    const attachedId = attachedElement['element-6066-11e4-a52e-4f735466cecf'];
    assert.equal(await browser.getElementText(attachedId), 'Inspector fixture 42');
    if (evidence) await browser.saveScreenshot(join(evidence, '13-safari-reloaded.png'));
    command = 'navigate';
    for (const response of subscribers) response.end('data: navigate\n\n');
    const changedDocument = createHash('sha256').update(`${origin}${changedPath}`).digest('hex');
    let changedContext;
    await browser.waitUntil(async () => {
      const contexts = await browser.getAppiumContexts();
      changedContext = contexts.find((name) => name.endsWith(`_${changedDocument}`));
      return !contexts.includes(reloadedContext) && Boolean(changedContext);
    }, {
      timeout: 60_000, timeoutMsg: 'Inspector context discovery did not show the replacement document',
    });
    await assert.rejects(browser.getPageSource(), /selected Safari Inspector target is no longer available/);
    await assert.rejects(browser.getElementText(attachedId), /stale document|no longer available/);
    await assert.rejects(browser.switchAppiumContext(reloadedContext), /No such context/);
    await browser.switchAppiumContext(changedContext);
    const changedElement = await browser.findElement('css selector', 'main');
    assert.equal(await browser.getElementText(changedElement['element-6066-11e4-a52e-4f735466cecf']), 'Different document');
    if (evidence) await browser.saveScreenshot(join(evidence, '14-safari-changed-document.png'));
    console.log('Verified exact-context CSS, rendered text, native switch-back and stale handles after reload and navigation');
  } else {
    await assert.rejects(browser.getPageSource(), /x86sim MCP is discovery only/);
    console.log('Verified Safari context bookkeeping without a configured exact-target bridge');
  }
  await browser.switchAppiumContext('NATIVE_APP');
  assert.equal(await browser.getAppiumContext(), 'NATIVE_APP');
} finally {
  try {
    if (browser) await browser.deleteSession();
  } finally {
    for (const response of subscribers) response.end();
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  }
}
