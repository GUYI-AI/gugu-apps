import { appendFileSync, readFileSync } from 'node:fs';
import { startComputerStdio } from '../app/program/program-core.mjs';
const record = event => appendFileSync(process.env.CU_TEST_REPORT, JSON.stringify(event) + '\n');
const active = await startComputerStdio({ version: 'test', platform: 'darwin',
  specs: JSON.parse(readFileSync(new URL('../app/program/tool-specs.json', import.meta.url))).tools,
  protectedHost: () => ({ pids: new Set([10]), names: new Set(['gugu']) }), settings: { openSettings() { throw new Error('No real settings in a protocol fixture.'); } },
  native: { async callTool(name, args, options) {
    if (name === 'check_permissions') return { content: [], structuredContent: { accessibility: true, screen_recording: true } };
    record({ event: 'native', tool: name, pid: args.pid, window_id: args.window_id, lane: options.lane });
    if (name === 'click') return new Promise((_, reject) => options.signal.addEventListener('abort', () => { record({ event: 'cancelled', pid: args.pid }); reject(new Error('cancelled')); }, { once: true }));
    return { content: [{ type: 'image', mimeType: 'image/png', data: 'iVBORw0KGgo=' }], structuredContent: { fixture: true, pid: args.pid, window_id: args.window_id } };
  }, dispose() { record({ event: 'disposed' }); } } });
if (process.env.CU_TEST_STREAM_END) {
  const [stream, event] = process.env.CU_TEST_STREAM_END.split(':');
  process[stream].emit(event, Object.assign(new Error('test stream ended'), { code: 'EPIPE' }));
}
