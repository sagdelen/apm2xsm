import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {join} from 'node:path';
import {remote} from 'webdriverio';

const text = 'apm2xsm M2';
const title = 'A Short Title Is Best';
const alerts = 'Alert Views, AlertControllerViewController';
const bundle = 'com.example.apple-samplecode.UICatalog';
const evidence = process.env.DEMO_SCREENSHOTS_DIR;
if (evidence) await mkdir(evidence, {recursive: true});

const browser = await remote({
  hostname: '127.0.0.1',
  port: Number(process.env.APPIUM_PORT ?? '4723'),
  logLevel: 'warn',
  capabilities: {
    platformName: 'iOS',
    'appium:automationName': 'Apm2xsm',
    'appium:deviceName': process.env.X86SIM_PHONE ?? 'apm2xsm-m2',
    'appium:bundleId': bundle,
  },
});

async function visible(selector) {
  const element = await browser.$(selector);
  await element.waitForDisplayed({timeout: 60_000});
  return element;
}

async function step(name) {
  if (evidence) await browser.saveScreenshot(join(evidence, `${name}.png`));
  console.log(`Verified ${name}`);
}

try {
  assert.equal(await browser.isAppInstalled(bundle), true);
  assert.equal(await browser.isAppInstalled('com.example.apm2xsm.missing'), false);
  await assert.rejects(browser.isAppInstalled('--help'), /Expected an iOS bundle identifier/);
  await visible(`~${alerts}`);
  await step('01-catalog');

  await (await visible(`~${alerts}`)).click();
  await visible('~Text Entry');
  await step('02-alert-views');

  await (await visible('~Text Entry')).click();
  await visible(`~${title}`);
  assert.equal(await (await visible('XCUIElementTypeTextField')).getAttribute('value') ?? '', '');
  await step('03-empty-modal');

  await (await visible('XCUIElementTypeTextField')).setValue(text);
  const field = await visible('XCUIElementTypeTextField');
  await browser.waitUntil(async () => await field.getAttribute('value') === text, {
    timeout: 60_000, timeoutMsg: 'The alert field did not contain the typed text',
  });
  await step('04-text-entered');

  await (await visible('~OK')).click();
  await (await browser.$(`~${title}`)).waitForExist({reverse: true, timeout: 60_000});
  await visible('~Text Entry');
  await step('05-modal-closed');

  await (await visible('~BackButton')).click();
  await visible(`~${alerts}`);
  const actualTitle = await (await visible('~UIKitCatalog')).getText();
  assert.equal(actualTitle, process.env.EXPECTED_CATALOG_TITLE ?? 'UIKitCatalog', 'Final catalog title');
  await step('06-back-to-catalog');
} finally {
  await browser.deleteSession();
}
