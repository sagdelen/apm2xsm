import assert from 'node:assert/strict';
import {remote} from 'webdriverio';

const browser = await remote({
  hostname: '127.0.0.1',
  port: Number(process.env.APPIUM_PORT ?? '4723'),
  logLevel: 'error',
  connectionRetryCount: 0,
  capabilities: {
    platformName: 'iOS',
    'appium:automationName': 'Apm2xsm',
    'appium:deviceName': process.env.X86SIM_PHONE ?? 'apm2xsm-m2',
  },
});

try {
  assert.deepEqual(await browser.getAppiumContexts(), ['NATIVE_APP']);
  assert.equal(await browser.getAppiumContext(), 'NATIVE_APP');
  await browser.switchAppiumContext('NATIVE_APP');
  await assert.rejects(
    browser.switchAppiumContext('WEBVIEW_missing'),
    /No such context: "WEBVIEW_missing"/,
  );
  assert.equal(await browser.getAppiumContext(), 'NATIVE_APP');
  console.log('Verified native context list, current context, idempotent switch, and missing web context error');
} finally {
  await browser.deleteSession();
}
