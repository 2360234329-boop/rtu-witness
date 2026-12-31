// SPDX-License-Identifier: Apache-2.0
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createInterface } from 'node:readline';

// A single outstanding stdio RPC at a time. No shell, sockets or host credentials.
export async function withMcp(binary, config, options, work) {
  const child = spawn(process.execPath, [binary, '--config', config], {
    ...options, stdio: ['pipe', 'pipe', 'pipe'],
  });
  let stderr = '';
  let seq = 0;
  let pending;
  const done = once(child, 'close');
  const lines = createInterface({ input: child.stdout });
  child.stderr.setEncoding('utf8').on('data', (s) => { stderr = (stderr + s).slice(-2000); });
  const stop = (reason) => pending?.reject(new Error(reason + ': ' + stderr));
  child.stdin.on('error', (e) => stop(e.message));
  lines.on('close', () => stop('MCP stream closed'));
  lines.on('line', (line) => {
    try {
      const msg = JSON.parse(line);
      if (!pending || msg.id !== pending.id) return;
      if (msg.error || msg.result?.isError) {
        stop(JSON.stringify(msg.error ?? msg.result.content));
      } else {
        pending.resolve(msg.result);
      }
    } catch (error) {
      stop('MCP: ' + error.message);
    }
  });
  const send = (message) => child.stdin.write(JSON.stringify({ jsonrpc: '2.0', ...message }) + '\n');
  async function request(method, params) {
    const id = ++seq;
    const timer = setTimeout(() => stop('MCP timeout: ' + method), 30000);
    try {
      return await new Promise((resolve, reject) => {
        pending = { id, resolve, reject };
        send({ id, method, params });
      });
    } finally {
      pending = undefined;
      clearTimeout(timer);
    }
  }
  async function call(name, args) {
    const result = await request('tools/call', { name, arguments: args });
    assert(result.structuredContent, name + ' did not return structured data');
    return result.structuredContent;
  }
  try {
    const init = await request('initialize', {
      protocolVersion: '2025-11-25', capabilities: {},
      clientInfo: { name: 'rtu-witness', version: '1.0.0' },
    });
    assert.equal(init.serverInfo.name, 'knolo');
    send({ method: 'notifications/initialized' });
    return await work(call);
  } finally {
    child.stdin.end();
    const timeout = setTimeout(() => child.kill(), 2000);
    try { await done; } finally { clearTimeout(timeout); }
  }
}
