import {spawn} from 'node:child_process';
import {createHash, randomUUID} from 'node:crypto';
import {lstat, mkdir} from 'node:fs/promises';
import {homedir} from 'node:os';
import {join} from 'node:path';
import {createInterface} from 'node:readline';
import {fileURLToPath} from 'node:url';
import {errors} from '@appium/base-driver';

export interface DeviceLease {
  run(args: string[]): Promise<string>;
  close(): Promise<void>;
}

export async function acquireDeviceLease(phone: string, executable: string, timeout: number): Promise<DeviceLease> {
  const directory = join(homedir(), '.cache', 'apm2xsm', 'device-guards-v1');
  await mkdir(directory, {recursive: true, mode: 0o700});
  const info = await lstat(directory);
  if (!info.isDirectory() || info.uid !== process.getuid?.() || (info.mode & 0o077) !== 0) {
    throw new errors.SessionNotCreatedError('Device lease directory must be private and owned by the current Linux user');
  }
  const path = join(directory, `${createHash('sha256').update(phone).digest('hex')}.lock`);
  // Only flock holds the lock descriptor. --close excludes it from the guard and all backend children.
  const child = spawn('flock', ['--exclusive', '--nonblock', '--conflict-exit-code', '73', '--close', path,
    process.execPath, fileURLToPath(new URL('./device-guard.js', import.meta.url)), executable, phone, String(timeout)],
  {stdio: ['pipe', 'pipe', 'pipe']});
  const pending = new Map<string, {resolve: (output: string) => void; reject: (error: Error) => void}>();
  let failure: Error | undefined;
  let exitFailure: Error | undefined;
  let closing = false;
  let stderr = '';
  let readyResolve: () => void;
  let readyReject: (error: Error) => void;
  const ready = new Promise<void>((resolve, reject) => {
    readyResolve = resolve;
    readyReject = reject;
  });
  const fail = (error: Error) => {
    failure ??= error;
    readyReject(error);
    for (const command of pending.values()) command.reject(error);
    pending.clear();
    child.stdin.destroy();
  };
  const timer = setTimeout(() => fail(new errors.UnknownError('Device guard startup timed out')), 30_000);
  child.stderr.on('data', (data: Buffer) => { stderr = (stderr + data.toString('utf8')).slice(-4096); });
  child.stderr.on('error', (error) => fail(new errors.UnknownError(`Device guard diagnostics failed: ${error.message}`)));
  child.stdout.on('error', (error) => fail(new errors.UnknownError(`Device guard output failed: ${error.message}`)));
  child.on('error', (error) => fail(new errors.UnknownError(`Cannot start device guard: ${error.message}`)));
  child.stdin.on('error', (error) => fail(new errors.UnknownError(`Device guard input failed: ${error.message}`)));
  child.once('exit', (code, signal) => {
    if (code !== 0 || !closing) {
      const error = code === 73
        ? new errors.SessionNotCreatedError(`Device ${phone} already has an active session`)
        : new errors.UnknownError(`Device guard supervisor exited (${signal ?? code}): ${stderr.trim()}`);
      exitFailure = failure ?? error;
      fail(error);
    }
  });
  const output = createInterface({input: child.stdout, crlfDelay: Infinity});
  output.on('line', (line) => {
    let reply: unknown;
    try {
      reply = JSON.parse(line) as unknown;
    } catch {
      fail(new errors.UnknownError('Device guard returned invalid JSON'));
      return;
    }
    if (reply && typeof reply === 'object' && 'ready' in reply && reply.ready === true) {
      clearTimeout(timer);
      readyResolve();
      return;
    }
    if (!reply || typeof reply !== 'object' || !('id' in reply) || typeof reply.id !== 'string' ||
        !pending.has(reply.id)) {
      fail(new errors.UnknownError('Device guard returned an unexpected response'));
      return;
    }
    const command = pending.get(reply.id)!;
    pending.delete(reply.id);
    if ('error' in reply && typeof reply.error === 'string') {
      command.reject(new errors.UnknownError(reply.error));
    } else if ('stdout' in reply && typeof reply.stdout === 'string') {
      command.resolve(reply.stdout);
    } else {
      const error = new errors.UnknownError('Device guard returned an invalid command result');
      command.reject(error);
      fail(error);
    }
  });
  const exited = new Promise<void>((resolve) => {
    child.once('close', (code, signal) => {
      clearTimeout(timer);
      const error = code === 73
        ? new errors.SessionNotCreatedError(`Device ${phone} already has an active session`)
        : new errors.UnknownError(`Device guard exited (${signal ?? code}): ${stderr.trim()}`);
      if (code !== 0 || !closing || pending.size > 0) exitFailure = failure ?? error;
      fail(error);
      resolve();
    });
  });
  try {
    await ready;
  } catch (error) {
    await exited;
    throw error;
  }
  return {
    run: async (args) => {
      if (failure) throw failure;
      return await new Promise<string>((resolve, reject) => {
        const id = randomUUID();
        pending.set(id, {resolve, reject});
        child.stdin.write(`${JSON.stringify({id, args})}\n`);
      });
    },
    close: async () => {
      closing = true;
      child.stdin.end();
      await exited;
      if (exitFailure) throw exitFailure;
    },
  };
}
