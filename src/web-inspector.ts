import {execFile} from 'node:child_process';
import {createHash} from 'node:crypto';
import {errors} from '@appium/base-driver';

type JsonObject = Record<string, unknown>;
export interface SafariPage {
  id: string;
  url: string;
}

export function safariContextName(page: SafariPage): string {
  const document = createHash('sha256').update(page.url).digest('hex');
  return `WEBVIEW_${encodeURIComponent(page.id)}_${document}`;
}

function object(value: unknown): JsonObject | undefined {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? value as JsonObject : undefined;
}

export function parseInspectorResponse(output: string): JsonObject {
  let replies: unknown[];
  try {
    replies = output.trim().split('\n').map((line) => JSON.parse(line) as unknown);
  } catch {
    throw new errors.UnknownError('x86sim Inspector returned invalid JSON');
  }
  const initializations = replies.filter((item) => object(item)?.id === 1);
  const responses = replies.filter((item) => object(item)?.id === 2);
  if (initializations.length !== 1 || responses.length !== 1) {
    throw new errors.UnknownError('x86sim Inspector returned missing or duplicate replies');
  }
  const initialization = object(initializations[0]);
  const serverInfo = object(object(initialization?.result)?.serverInfo);
  if (initialization?.error || initialization?.jsonrpc !== '2.0' ||
      object(initialization?.result)?.protocolVersion !== '2025-03-26' ||
      serverInfo?.name !== 'x86sim' || serverInfo.version !== '0.12.8') {
    throw new errors.UnknownError('x86sim Inspector requires MCP server version 0.12.8');
  }
  const reply = object(responses[0]);
  const result = object(reply?.result);
  if (reply?.error || result?.isError === true) {
    throw new errors.UnknownError(`x86sim Inspector request failed: ${JSON.stringify(reply?.error ?? result?.content)}`);
  }
  const content = object(result?.structuredContent);
  if (reply?.jsonrpc !== '2.0' || !content || content.schema !== 1) {
    throw new errors.UnknownError('x86sim Inspector returned an invalid structured result');
  }
  return content;
}

export async function inspectorCall(
  executable: string, phone: string, timeout: number, name: 'web_targets',
): Promise<JsonObject> {
  const messages = [
    {jsonrpc: '2.0', id: 1, method: 'initialize', params: {
      protocolVersion: '2025-03-26', capabilities: {}, clientInfo: {name: 'apm2xsm', version: '0.0.0'},
    }},
    {jsonrpc: '2.0', method: 'notifications/initialized'},
    {jsonrpc: '2.0', id: 2, method: 'tools/call', params: {name, arguments: {phone}}},
  ];
  return await new Promise<JsonObject>((resolve, reject) => {
    const child = execFile(executable, ['mcp'], {timeout, maxBuffer: 16 * 1024 * 1024, encoding: 'utf8'},
      (error, stdout, stderr) => {
        if (error) {
          reject(new errors.UnknownError(`x86sim Inspector failed: ${stderr.trim() || error.message}`));
          return;
        }
        try {
          resolve(parseInspectorResponse(stdout));
        } catch (parseError) {
          reject(parseError);
        }
      });
    if (!child.stdin) {
      reject(new errors.UnknownError('x86sim Inspector has no input stream'));
      return;
    }
    child.stdin.on('error', (error) => reject(new errors.UnknownError(`x86sim Inspector input failed: ${error.message}`)));
    child.stdin.end(`${messages.map((message) => JSON.stringify(message)).join('\n')}\n`);
  });
}

export function safariPages(result: JsonObject): SafariPage[] {
  if (!Array.isArray(result.apps)) throw new errors.UnknownError('x86sim Inspector returned invalid applications');
  const pages: SafariPage[] = [];
  for (const app of result.apps) {
    const appData = object(app);
    if (!appData || !Array.isArray(appData.pages)) {
      throw new errors.UnknownError('x86sim Inspector returned invalid pages');
    }
    for (const page of appData.pages) {
      const data = object(page);
      if (!data || typeof data.id !== 'string' || !data.id || typeof data.kind !== 'string' ||
          typeof data.bundle !== 'string' || typeof data.url !== 'string') {
        throw new errors.UnknownError('x86sim Inspector returned an invalid page');
      }
      if (data.kind === 'web-page' && data.bundle === 'com.apple.mobilesafari') {
        if (pages.some((existing) => existing.id === data.id)) {
          throw new errors.UnknownError('x86sim Inspector returned duplicate page identities');
        }
        pages.push({id: data.id, url: data.url});
      }
    }
  }
  return pages;
}
