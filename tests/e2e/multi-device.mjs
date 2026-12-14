import assert from 'node:assert/strict';
import {remote} from 'webdriverio';

const firstPhone = process.env.X86SIM_PHONE ?? 'apm2xsm-m2';
const secondPhone = process.env.X86SIM_SECOND_PHONE;
if (!secondPhone || secondPhone === firstPhone) {
  throw new Error('X86SIM_SECOND_PHONE must name a different dedicated device');
}
const firstPort = Number(process.env.APPIUM_PORT ?? '4723');
const secondPort = Number(process.env.APPIUM_SECOND_PORT ?? firstPort);
const bundle = 'com.example.apple-samplecode.UICatalog';
const connect = (port, phone) => remote({
  hostname: '127.0.0.1', port, logLevel: 'error', connectionRetryCount: 0,
  capabilities: {
    platformName: 'iOS',
    'appium:automationName': 'Apm2xsm',
    'appium:deviceName': phone,
  },
});

let first = await connect(firstPort, firstPhone);
let second;
try {
  second = await connect(secondPort, secondPhone);
  assert.equal(await first.isAppInstalled(bundle), true, 'UIKitCatalog must be installed on the first device');
  assert.equal(await second.isAppInstalled(bundle), false, 'UIKitCatalog must be absent on the second device');
  await first.deleteSession();
  first = undefined;
  assert.equal(await second.isAppInstalled(bundle), false);
  console.log('Verified concurrent sessions on separate devices and independent deletion');
} finally {
  try {
    if (second) await second.deleteSession();
  } finally {
    if (first) await first.deleteSession();
  }
}
