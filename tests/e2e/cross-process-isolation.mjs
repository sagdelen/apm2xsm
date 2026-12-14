import {remote} from 'webdriverio';

const firstPort = Number(process.env.APPIUM_PORT ?? '4723');
const secondPort = Number(process.env.APPIUM_SECOND_PORT);
if (!Number.isInteger(secondPort) || secondPort < 1 || secondPort > 65535 || secondPort === firstPort) {
  throw new Error('APPIUM_SECOND_PORT must name a different Appium server port');
}
const capabilities = {
  platformName: 'iOS',
  'appium:automationName': 'Apm2xsm',
  'appium:deviceName': process.env.X86SIM_PHONE ?? 'apm2xsm-m2',
};
const connect = (port) => remote({
  hostname: '127.0.0.1', port, logLevel: 'error', connectionRetryCount: 0, capabilities,
});

const first = await connect(firstPort);
let second;
try {
  try {
    second = await connect(secondPort);
  } catch (error) {
    if (!/already has an active session/.test(String(error))) throw error;
    console.log('The second Appium process rejected the active device');
  }
  if (second) throw new Error('Cross-process isolation failed: both Appium servers acquired the same device');
} finally {
  try {
    if (second) await second.deleteSession();
  } finally {
    await first.deleteSession();
  }
}
