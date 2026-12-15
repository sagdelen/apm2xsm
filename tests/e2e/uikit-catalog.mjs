import assert from 'node:assert/strict';
import {execFile} from 'node:child_process';
import {mkdir} from 'node:fs/promises';
import {join} from 'node:path';
import {promisify} from 'node:util';
import {remote} from 'webdriverio';

const execFileAsync = promisify(execFile);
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
  const buttons = await browser.$$('XCUIElementTypeButton');
  let foundAlerts = false;
  for (const button of buttons) {
    if (await button.getText() === alerts) {
      foundAlerts = true;
      break;
    }
  }
  assert.ok(foundAlerts, 'Button class did not include Alert Views');
  await step('01-catalog');

  const alertButton = await visible(`~${alerts}`);
  const buttonRect = await browser.getElementRect(alertButton.elementId);
  await assert.rejects(browser.performActions([{type: 'pointer', id: 'finger', parameters: {pointerType: 'touch'}, actions: [
    {type: 'pointerMove', duration: 0, origin: 'viewport',
      x: Math.floor(buttonRect.x + buttonRect.width / 2), y: Math.floor(buttonRect.y + buttonRect.height / 2)},
    {type: 'pointerDown', button: 0}, {type: 'pause', duration: 100}, {type: 'pointerUp', button: 0},
  ]}]), /Only a single viewport touch tap is supported/);
  assert.equal(await alertButton.isDisplayed(), true);
  await browser.performActions([{type: 'pointer', id: 'finger', parameters: {pointerType: 'touch'}, actions: [
    {type: 'pointerMove', duration: 0, origin: 'viewport',
      x: Math.floor(buttonRect.x + buttonRect.width / 2), y: Math.floor(buttonRect.y + buttonRect.height / 2)},
    {type: 'pointerDown', button: 0}, {type: 'pointerUp', button: 0},
  ]}]);
  await browser.releaseActions();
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
  const {stdout} = await execFileAsync(process.env.X86SIM_EXECUTABLE ?? 'x86sim', [
    '--phone', process.env.X86SIM_PHONE ?? 'apm2xsm-m2', 'snapshot', '--json',
  ], {timeout: 30_000});
  const snapshot = JSON.parse(stdout);
  const input = snapshot.elements.find((element) => element.role === 'textfield' && element.value === text);
  assert.ok(input && Array.isArray(input.frame), 'Snapshot has no matching text field frame');
  const [x, y, width, height] = input.frame;
  assert.deepEqual(await browser.getElementRect(field.elementId), {x, y, width, height});
  await step('04-text-entered');

  await field.clearValue();
  await browser.waitUntil(async () => (await field.getAttribute('value') ?? '') === '', {
    timeout: 60_000, timeoutMsg: 'The alert field did not clear',
  });
  await step('05-cleared');
  await field.click();
  await browser.performActions([{type: 'key', id: 'keyboard', actions: [
    {type: 'keyDown', value: '4'}, {type: 'keyUp', value: '4'},
    {type: 'keyDown', value: '2'}, {type: 'keyUp', value: '2'},
  ]}]);
  await browser.releaseActions();
  await browser.waitUntil(async () => await field.getAttribute('value') === '42', {
    timeout: 60_000, timeoutMsg: 'Key actions did not enter 42',
  });
  await browser.performActions([{type: 'key', id: 'keyboard', actions: [
    {type: 'keyDown', value: '\uE003'}, {type: 'keyUp', value: '\uE003'},
  ]}]);
  await browser.waitUntil(async () => await field.getAttribute('value') === '4', {
    timeout: 60_000, timeoutMsg: 'Backspace did not delete the final character',
  });
  await browser.performActions([{type: 'key', id: 'keyboard', actions: [
    {type: 'keyDown', value: '2'}, {type: 'keyUp', value: '2'},
  ]}]);
  await browser.waitUntil(async () => await field.getAttribute('value') === '42', {
    timeout: 60_000, timeoutMsg: 'Key actions did not restore 42',
  });
  await assert.rejects(browser.performActions([{type: 'pointer', id: 'touch', parameters: {pointerType: 'touch'}, actions: []}]),
    /Only a single viewport touch tap is supported/);
  await assert.rejects(browser.performActions([{type: 'key', id: 'keyboard', actions: [{type: 'keyUp', value: 'z'}]}]),
    /Key up must match a preceding key down/);
  await assert.rejects(browser.performActions([{type: 'key', id: 'keyboard', actions: [
    {type: 'keyDown', value: 'x'}, {type: 'keyUp', value: 'x'}, {type: 'keyDown', value: 'y'},
  ]}]), /Held keys are not supported/);
  assert.equal(await field.getAttribute('value'), '42');
  await step('06-key-actions');

  await (await visible('~OK')).click();
  await (await browser.$(`~${title}`)).waitForExist({reverse: true, timeout: 60_000});
  await visible('~Text Entry');
  await step('07-modal-closed');

  await (await visible('~BackButton')).click();
  await visible(`~${alerts}`);
  const actualTitle = await (await visible('~UIKitCatalog')).getText();
  assert.equal(actualTitle, process.env.EXPECTED_CATALOG_TITLE ?? 'UIKitCatalog', 'Final catalog title');
  await step('08-back-to-catalog');
} finally {
  await browser.deleteSession();
}
