import {execFile} from 'node:child_process';
import {createInterface} from 'node:readline';
import {promisify} from 'node:util';

const [executable, phone, timeoutValue] = process.argv.slice(2);
const timeout = Number(timeoutValue);
if (!executable || !phone || !Number.isSafeInteger(timeout) || timeout < 1) {
  throw new Error('Invalid device guard configuration');
}
const execute = promisify(execFile);
let disconnected = false;
process.stdin.on('end', () => { disconnected = true; });
process.stdout.on('error', () => {
  disconnected = true;
  process.exitCode = 1;
});
const input = createInterface({input: process.stdin, crlfDelay: Infinity});
const send = (reply: object) => {
  if (!disconnected) process.stdout.write(`${JSON.stringify(reply)}\n`);
};
send({ready: true});
for await (const line of input) {
  if (disconnected) break;
  let request: unknown;
  try {
    request = JSON.parse(line) as unknown;
  } catch {
    send({error: 'Device guard received invalid JSON'});
    break;
  }
  if (!request || typeof request !== 'object' || !('id' in request) || typeof request.id !== 'string' ||
      !('args' in request) || !Array.isArray(request.args) || !request.args.every((arg) => typeof arg === 'string')) {
    send({error: 'Device guard received an invalid command'});
    break;
  }
  const {id, args} = request;
  try {
    const {stdout} = await execute(executable, ['--phone', phone, ...args], {
      timeout, maxBuffer: 16 * 1024 * 1024, encoding: 'utf8',
    });
    send({id, stdout});
  } catch (error) {
    const cause = error as Error & {stderr?: string; killed?: boolean};
    send({id, error: `x86sim ${args[0]} failed${cause.killed ? ' (timeout)' : ''}: ${cause.stderr?.trim() || cause.message}`});
  }
}
