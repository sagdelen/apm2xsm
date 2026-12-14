import assert from 'node:assert/strict';
import {execFile} from 'node:child_process';
import {createServer} from 'node:http';
import {promisify} from 'node:util';
import {remote} from 'webdriverio';

const execFileAsync = promisify(execFile);
const phone = process.env.X86SIM_PHONE ?? 'apm2xsm-m2';
const executable = process.env.X86SIM_EXECUTABLE ?? 'x86sim';
const title = 'apm2xsm Inspector Fixture';
const path = '/apm2xsm-inspector-fixture';
const server = createServer((request, response) => {
  if (request.url !== path) {
    response.writeHead(404).end();
    return;
  }
  response.writeHead(200, {'content-type': 'text/html; charset=utf-8'});
  response.end(`<!doctype html><title>${title}</title><main id="fixture">Inspector fixture 42</main>`);
});

function evaluateFixture(url) {
  const messages = [
    {jsonrpc: '2.0', id: 1, method: 'initialize', params: {
      protocolVersion: '2025-03-26', capabilities: {}, clientInfo: {name: 'apm2xsm-inspector-probe', version: '1'},
    }},
    {jsonrpc: '2.0', method: 'notifications/initialized'},
    {jsonrpc: '2.0', id: 2, method: 'tools/call', params: {
      name: 'web_eval',
      arguments: {phone, target: url, expression: "document.querySelector('#fixture').textContent"},
    }},
  ];
  return new Promise((resolve, reject) => {
    const child = execFile(executable, ['mcp'], {timeout: 30_000}, (error, stdout) => {
      if (error) return reject(error);
      try {
        const reply = stdout.trim().split('\n').map((line) => JSON.parse(line)).find((item) => item.id === 2);
        assert.ok(reply && !reply.error && !reply.result?.isError, `Inspector evaluation failed: ${JSON.stringify(reply)}`);
        assert.equal(reply.result.structuredContent.url, url);
        assert.equal(reply.result.structuredContent.value, 'Inspector fixture 42');
        resolve();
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
  const url = `http://127.0.0.1:${server.address().port}${path}`;
  browser = await remote({
    hostname: '127.0.0.1',
    port: Number(process.env.APPIUM_PORT ?? '4723'),
    logLevel: 'error',
    connectionRetryCount: 0,
    capabilities: {
      platformName: 'iOS',
      'appium:automationName': 'Apm2xsm',
      'appium:deviceName': phone,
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
  await evaluateFixture(url);
  assert.deepEqual(await browser.getAppiumContexts(), ['NATIVE_APP']);
  console.log(`Inspector discovered and evaluated ${title} at ${url}; Appium still exposes only NATIVE_APP`);
} finally {
  try {
    if (browser) await browser.deleteSession();
  } finally {
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  }
}
