import assert from 'node:assert/strict';
import {fork} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import {mkdtemp, readFile, rm, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
import {acquireDeviceLease} from '../../dist/device-lease.js';

const directory = await mkdtemp(join(tmpdir(), 'apm2xsm-guard-test-'));
const executable = join(directory, 'fake-x86sim');
const phone = `apm2xsm-guard-test-${randomUUID()}`;
const ownerFile = join(directory, 'owner.mjs');
const marker = join(directory, 'started');
const done = join(directory, 'done');
const leases = [];
let owner;
let ownerExit;
const acquire = async (timeout = 5_000) => {
  const lease = await acquireDeviceLease(phone, executable, timeout);
  leases.push(lease);
  return lease;
};
async function waitForFile(path) {
  for (let attempt = 0; attempt < 100; attempt++) {
    try {
      return await readFile(path, 'utf8');
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
      await delay(50);
    }
  }
  throw new Error(`Timed out waiting for fixture ${path}`);
}

try {
  await writeFile(executable, `#!/usr/bin/env node
import {readdir, readlink, writeFile} from 'node:fs/promises';
import {setTimeout as delay} from 'node:timers/promises';
const [, phone, command, marker, done] = process.argv.slice(2);
if (command === 'delay') {
  await writeFile(marker, 'started');
  await delay(1500);
  await writeFile(done, 'done');
}
const descriptors = [];
for (const fd of await readdir('/proc/self/fd')) {
  try { descriptors.push(await readlink('/proc/self/fd/' + fd)); }
  catch (error) { if (error.code !== 'ENOENT') throw error; }
}
console.log(JSON.stringify({phone, descriptors}));
`, {mode: 0o700});
  const first = await acquire();
  await assert.rejects(acquire(), /already has an active session/);
  const output = JSON.parse(await first.run(['snapshot']));
  assert.equal(output.phone, phone);
  assert.ok(output.descriptors.every((path) => !path.includes('device-guards-v1')), 'Backend inherited the lease descriptor');
  await first.close();
  await (await acquire()).close();

  const leaseModule = new URL('../../dist/device-lease.js', import.meta.url).href;
  await writeFile(ownerFile, `
import {acquireDeviceLease} from ${JSON.stringify(leaseModule)};
const lease = await acquireDeviceLease(${JSON.stringify(phone)}, ${JSON.stringify(executable)}, 5000);
process.on('message', (message) => {
  if (message === 'run') void lease.run(['delay', ${JSON.stringify(marker)}, ${JSON.stringify(done)}]);
  if (message === 'exit') process.exit(79);
});
process.send('ready');
`);
  owner = fork(ownerFile, [], {stdio: ['ignore', 'ignore', 'inherit', 'ipc']});
  ownerExit = new Promise((resolve, reject) => {
    owner.once('error', reject);
    owner.once('exit', (code) => code === 79 ? resolve() : reject(new Error(`Unexpected fixture owner exit ${code}`)));
  });
  const ready = new Promise((resolve, reject) => {
    owner.once('message', (message) => message === 'ready' ? resolve() : reject(new Error('Invalid owner readiness')));
    owner.once('error', reject);
    owner.once('exit', () => reject(new Error('Owner exited before readiness')));
  });
  await Promise.race([ready, delay(30_000, undefined, {ref: false}).then(() => {
    throw new Error('Fixture owner readiness timed out');
  })]);
  owner.send('run');
  await waitForFile(marker);
  owner.send('exit');
  await ownerExit;
  await assert.rejects(acquire(), /already has an active session/);
  await waitForFile(done);
  let reacquired;
  for (let attempt = 0; attempt < 50 && !reacquired; attempt++) {
    try {
      reacquired = await acquire();
    } catch (error) {
      if (!/already has an active session/.test(String(error))) throw error;
      await delay(50);
    }
  }
  assert.ok(reacquired, 'Guard did not release after the in-flight backend completed');
  await reacquired.close();
  const bounded = await acquire(300);
  await assert.rejects(bounded.run(['delay', marker, done]), /\(timeout\)/);
  await bounded.close();
  await (await acquire()).close();
  console.log('Process-fixture checks passed: contention, no inherited lock descriptor, owner exit with in-flight work, timeout and reacquisition (not simulator evidence)');
} finally {
  try {
    if (owner?.connected) owner.send('exit');
    if (ownerExit) await ownerExit;
  } finally {
    try {
      await Promise.all(leases.map((lease) => lease.close()));
    } finally {
      await rm(directory, {recursive: true, force: true});
    }
  }
}
