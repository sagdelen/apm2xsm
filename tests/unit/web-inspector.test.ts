import {describe, expect, it} from 'vitest';
import {parseInspectorResponse, safariPages} from '../../src/web-inspector.js';

const initialize = {jsonrpc: '2.0', id: 1, result: {
  protocolVersion: '2025-03-26', serverInfo: {name: 'x86sim', version: '0.12.8'},
}};
const reply = (content: unknown) => JSON.stringify(initialize) + '\n' +
  JSON.stringify({jsonrpc: '2.0', id: 2, result: {structuredContent: content}});

describe('x86sim Inspector responses', () => {
  it('selects Safari web pages and rejects duplicate or malformed identities', () => {
    const page = {id: 'PID:1/1', kind: 'web-page', bundle: 'com.apple.mobilesafari', url: 'http://localhost/'};
    const data = parseInspectorResponse(reply({schema: 1, apps: [{pages: [page,
      {...page, id: 'PID:2/1', bundle: 'com.example.other'}]}]}));
    expect(safariPages(data)).toEqual([{id: page.id, url: page.url}]);
    expect(() => safariPages({apps: [{pages: [page, page]}]})).toThrow('duplicate page identities');
    expect(() => safariPages({apps: [{pages: [{...page, id: null}]}]})).toThrow('invalid page');
  });

  it('rejects protocol errors, incompatible versions and malformed responses', () => {
    expect(() => parseInspectorResponse('bad json')).toThrow('invalid JSON');
    expect(() => parseInspectorResponse(JSON.stringify({...initialize, result: {
      ...initialize.result, serverInfo: {name: 'x86sim', version: '0.12.7'},
    }}) + '\n' + JSON.stringify({jsonrpc: '2.0', id: 2, result: {}})))
      .toThrow('version 0.12.8');
    expect(() => parseInspectorResponse(JSON.stringify(initialize) + '\n' +
      JSON.stringify({jsonrpc: '2.0', id: 2, result: {isError: true, content: [{text: 'failed'}]}})))
      .toThrow('Inspector request failed');
    expect(() => parseInspectorResponse(reply({schema: 2}))).toThrow('invalid structured result');
    expect(() => parseInspectorResponse(reply({schema: 1}) + '\n' +
      JSON.stringify({jsonrpc: '2.0', id: 2, result: {structuredContent: {schema: 1}}})))
      .toThrow('missing or duplicate replies');
  });
});
