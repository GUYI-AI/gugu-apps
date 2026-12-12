// A real child process speaking the retained daemon/proxy protocol. Never loads a driver.
import net from 'node:net';
import readline from 'node:readline';

const { mode, socket, phase } = JSON.parse(process.argv[2]);
const sockets = new Set();
const event = (type, extra = {}) => process.send?.({ type, ...extra });
const answer = (connection, result) => connection.write(JSON.stringify({ ok: true, result }) + '\n');
let stopping = false;
function stop() {
  if (stopping) return;
  stopping = true;
  // A real daemon exit closes its owner sockets. Let this fixture report those
  // close events before exiting, rather than losing their IPC messages to exit().
  const closed = [...sockets].map(socket => new Promise(resolve => {
    socket.once('close', resolve);
    socket.destroy();
  }));
  void Promise.all(closed).then(() => {
    if (process.connected) process.send({ type: 'retired' }, () => process.exit(0));
    else process.exit(0);
  });
}
process.on('SIGTERM', stop);
process.stdin.on('end', stop);
if (mode === 'serve') {
  event('serve-start');
  if (phase === 'socket') { process.stdin.resume(); }
  else {
    let owners = 0, revived = false;
    const server = net.createServer(connection => {
      sockets.add(connection);
      let owner;
      connection.once('close', () => { sockets.delete(connection); event('connection-closed', { owner }); });
      readline.createInterface({ input: connection }).on('line', line => {
        const request = JSON.parse(line);
        if (request.method === 'metadata') {
          event('metadata');
          if (phase !== 'metadata') answer(connection, { embedded: true, driver_version: '0.36.0' });
        } else if (request.method === 'session_begin') {
          owner = request.session_id; event('session-begin', { owner });
          if (phase !== 'session' && !(phase === 'first-session' && owners++ === 0)) answer(connection, { session_begin: true });
        } else if (request.method === 'call') {
          event('call', { name: request.name });
          if (phase === 'stale-revision' && request.name === 'click') {
            answer(connection, { isError: true, content: [{ type: 'text', text: 'Re-read the changed window.' }], structuredContent: { refusal: { code: 'stale_revision', reason: 'changed' } } });
          } else if (phase === 'session-ended-once' && !revived && request.name !== 'start_session') {
            answer(connection, { isError: true, structuredContent: { refusal: { code: 'session_ended' } } });
          } else if (phase === 'session-ended-once' && request.name === 'start_session') {
            revived = true;
            answer(connection, { structuredContent: { ok: true } });
          } else if (phase.startsWith('session-refusal:') && request.name === 'click') {
            answer(connection, { isError: true, content: [{ type: 'text', text: 'session has ended (fixture ownership text)' }], structuredContent: { refusal: { code: phase.split(':')[1] } } });
          } else answer(connection, { content: [], structuredContent: { ok: true } });
        }
      });
    });
    server.listen(socket, () => event('listening'));
  }
} else {
  event('proxy-start');
  readline.createInterface({ input: process.stdin }).on('line', line => {
    const request = JSON.parse(line);
    event(request.method);
    if (request.id && !(phase === 'initialize' && request.method === 'initialize')) {
      process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id: request.id, result: { content: [], structuredContent: { ok: true } } }) + '\n');
    }
  });
}
