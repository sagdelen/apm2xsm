import assert from 'node:assert/strict';
import {remote} from 'webdriverio';

const phone = process.env.X86SIM_PHONE ?? 'apm2xsm-m2';
const options = {
  hostname: '127.0.0.1',
  port: Number(process.env.APPIUM_PORT ?? '4723'),
  logLevel: 'error',
  connectionRetryCount: 0,
};
const capabilities = {
  platformName: 'iOS',
  'appium:automationName': 'Apm2xsm',
  'appium:deviceName': phone,
};
const sessions = [];
async function create(extra = {}) {
  const session = await remote({...options, capabilities: {...capabilities, ...extra}});
  sessions.push(session);
  return session;
}
async function close(session) {
  await session.deleteSession();
  sessions.splice(sessions.indexOf(session), 1);
}

try {
  for (const [extra, expected] of [
    [{'appium:app': '/nonexistent/fixture.app'}, /appium:app installation is not supported/],
    [{'appium:noReset': true}, /semantics are not supported/],
    [{'appium:fullReset': true}, /semantics are not supported/],
    [{'appium:x86simExecutable': '/nonexistent/apm2xsm-x86sim'}, /Cannot start x86sim session/],
    [{'appium:bundleId': 'com.example.apm2xsm.missing'}, /Cannot start x86sim session/],
  ]) {
    await assert.rejects(create(extra), expected);
    await close(await create());
  }
  const first = await create();
  await assert.rejects(create(), /already has an active session/);
  const alias = process.env.X86SIM_PHONE_ALIAS;
  if (alias) {
    assert.notEqual(alias, phone, 'X86SIM_PHONE_ALIAS must be a different name for the same device');
    await assert.rejects(create({'appium:deviceName': alias}), /already has an active session/);
  }
  assert.equal(await first.getAppiumContext(), 'NATIVE_APP');
  assert.equal(Buffer.from(await first.takeScreenshot(), 'base64').subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
  await close(first);
  await close(await create());
  if (alias) await close(await create({'appium:deviceName': alias}));
  console.log('Verified unsupported capability rejection, failure cleanup and same-process device ownership');
} finally {
  for (const session of sessions) await session.deleteSession();
}
