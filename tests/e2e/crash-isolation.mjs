import assert from 'node:assert/strict';
import {fork} from 'node:child_process';
import {mkdtemp, rm, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
import {remote} from 'webdriverio';

const port = Number(process.env.APPIUM_CRASH_PORT ?? '4725');
const replacementPort = Number(process.env.APPIUM_SECOND_PORT ?? '4724');
if (!Number.isInteger(port) || port < 1 || port > 65535 || port === replacementPort) {
  throw new Error('APPIUM_CRASH_PORT must be a dedicated Appium port different from APPIUM_SECOND_PORT');
}
const directory = await mkdtemp(join(tmpdir(), 'apm2xsm-owner-exit-'));
const ownerFile = join(directory, 'appium-owner.mjs');
let owner;
let ownerExit;
let replacement;
const connect = (serverPort) => remote({
  hostname: '127.0.0.1', port: serverPort, logLevel: 'error', connectionRetryCount: 0,
  capabilities: {
    platformName: 'iOS', 'appium:automationName': 'Apm2xsm',
    'appium:deviceName': process.env.X86SIM_PHONE ?? 'apm2xsm-m2',
  },
});
try {
  await writeFile(ownerFile, `
process.on('message', (message) => { if (message === 'exit') process.exit(79); });
const {main} = await import(${JSON.stringify(import.meta.resolve('appium'))});
await main({address: '127.0.0.1', port: ${port}, loglevel: 'error'});
process.send('ready');
`);
  owner = fork(ownerFile, [], {stdio: ['ignore', 'ignore', 'inherit', 'ipc']});
  ownerExit = new Promise((resolve, reject) => {
    owner.once('error', reject);
    owner.once('exit', (code) => code === 79 ? resolve() : reject(new Error(`Unexpected Appium owner exit ${code}`)));
  });
  const ready = new Promise((resolve, reject) => {
    owner.once('message', (message) => message === 'ready' ? resolve() : reject(new Error('Invalid Appium readiness')));
    owner.once('error', reject);
    owner.once('exit', () => reject(new Error('Appium owner exited before readiness')));
  });
  await Promise.race([ready, delay(60_000, undefined, {ref: false}).then(() => {
    throw new Error('Appium owner readiness timed out');
  })]);
  const first = await connect(port);
  assert.equal(Buffer.from(await first.takeScreenshot(), 'base64').subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
  owner.send('exit');
  await ownerExit;
  for (let attempt = 0; attempt < 30 && !replacement; attempt++) {
    try {
      replacement = await connect(replacementPort);
    } catch (error) {
      if (!/already has an active session/.test(String(error))) throw error;
      await delay(100);
    }
  }
  assert.ok(replacement, 'Device ownership was not released after the Appium owner exited');
  assert.equal(Buffer.from(await replacement.takeScreenshot(), 'base64').subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
  console.log('Verified real WDIO/Appium/x86sim reacquisition after controlled abrupt Appium owner exit without session deletion (not SIGKILL or in-flight simulator crash evidence)');
} finally {
  try {
    if (owner?.connected) owner.send('exit');
    if (ownerExit) await ownerExit;
  } finally {
    try {
      if (replacement) await replacement.deleteSession();
    } finally {
      await rm(directory, {recursive: true, force: true});
    }
  }
}
