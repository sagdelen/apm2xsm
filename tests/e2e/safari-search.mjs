import assert from 'node:assert/strict';
import {remote} from 'webdriverio';

const expectedQuery = process.env.EXPECTED_QUERY ?? '42';
const browser = await remote({
  hostname: '127.0.0.1',
  port: Number(process.env.APPIUM_PORT ?? '4723'),
  logLevel: 'warn',
  capabilities: {
    platformName: 'iOS',
    'appium:automationName': 'Apm2xsm',
    'appium:deviceName': process.env.X86SIM_PHONE ?? 'apm2xsm-m1',
  },
});

try {
  await browser.url('https://www.google.com.tr');
  await browser.waitUntil(async () => {
    const url = new URL(await browser.getUrl());
    return /^www\.google\.com(?:\.tr)?$/.test(url.hostname) && url.pathname === '/';
  }, {timeout: 180_000, timeoutMsg: 'Google home page did not load'});
  const denyLocation = await browser.$('~Don’t Allow');
  if (await denyLocation.isExisting()) {
    await denyLocation.click();
  }
  const search = await browser.$('~tsf');
  await search.waitForExist({timeout: 180_000});
  await search.click();

  const input = await browser.$("~Google'da Ara");
  await input.waitForExist({timeout: 60_000});
  await input.setValue('42');
  await browser.keys('Enter');

  const result = await browser.$("~42 - Google'da Ara");
  await result.waitForExist({timeout: 180_000});
  let resultUrl;
  await browser.waitUntil(async () => {
    resultUrl = await browser.getUrl();
    const url = new URL(resultUrl);
    return url.pathname === '/search' && url.searchParams.has('q');
  }, {timeout: 180_000, timeoutMsg: 'Google result URL did not load'});
  assert.ok(resultUrl, 'Google result webview has no URL');
  const parsedUrl = new URL(resultUrl);
  assert.match(parsedUrl.hostname, /^www\.google\.com(?:\.tr)?$/);
  assert.equal(parsedUrl.pathname, '/search');
  assert.equal(parsedUrl.searchParams.get('q'), expectedQuery);
  console.log(`Google result verified: q=${parsedUrl.searchParams.get('q')}`);
} finally {
  await browser.deleteSession();
}
