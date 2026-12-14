import assert from 'node:assert/strict';
import {remote} from 'webdriverio';

const bundle = 'com.example.apple-samplecode.UICatalog';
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
  assert.equal(await browser.terminateApp(bundle), true);
  assert.equal(await browser.terminateApp(bundle), false);
  assert.equal(await browser.isAppInstalled(bundle), true);
  await assert.rejects(browser.terminateApp('com.example.apm2xsm.missing'), /is not installed/);
  await browser.activateApp(bundle);
  await (await browser.$(alerts)).waitForDisplayed({timeout: 60_000});
  console.log('Verified running and stopped termination, missing app error, and reactivation');
} finally {
  await browser.deleteSession();
}
