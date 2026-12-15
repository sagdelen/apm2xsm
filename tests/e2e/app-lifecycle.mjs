import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {join} from 'node:path';
import {remote} from 'webdriverio';

const bundle = 'com.example.apple-samplecode.UICatalog';
const evidence = process.env.DEMO_SCREENSHOTS_DIR;
if (evidence) await mkdir(evidence, {recursive: true});
const browser = await remote({
  hostname: '127.0.0.1',
  port: Number(process.env.APPIUM_PORT ?? '4723'),
  logLevel: 'error',
  connectionRetryCount: 0,
  capabilities: {
    platformName: 'iOS',
    'appium:automationName': 'Apm2xsm',
    'appium:deviceName': process.env.X86SIM_PHONE ?? 'apm2xsm-m2',
    'appium:bundleId': bundle,
  },
});

try {
  const alerts = '~Alert Views, AlertControllerViewController';
  await (await browser.$(alerts)).waitForDisplayed({timeout: 60_000});
  await browser.waitUntil(async () => await browser.queryAppState(bundle) === 4, {
    timeout: 60_000, timeoutMsg: 'UIKitCatalog did not report foreground state',
  });
  if (evidence) await browser.saveScreenshot(join(evidence, '09-app-foreground.png'));
  assert.equal(await browser.terminateApp(bundle), true);
  assert.equal(await browser.terminateApp(bundle), false);
  assert.equal(await browser.queryAppState(bundle), 1);
  if (evidence) await browser.saveScreenshot(join(evidence, '10-app-stopped.png'));
  assert.equal(await browser.isAppInstalled(bundle), true);
  await assert.rejects(browser.terminateApp('com.example.apm2xsm.missing'), /is not installed/);
  await assert.rejects(browser.queryAppState('com.example.apm2xsm.missing'), /is not installed/);
  await browser.activateApp(bundle);
  await (await browser.$(alerts)).waitForDisplayed({timeout: 60_000});
  assert.equal(await browser.queryAppState(bundle), 4);
  if (evidence) await browser.saveScreenshot(join(evidence, '11-app-reactivated.png'));
  console.log('Verified foreground and stopped app states, termination, missing app errors, and reactivation');
} finally {
  await browser.deleteSession();
}
