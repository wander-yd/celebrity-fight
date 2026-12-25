'use strict';

// The only file that knows how devices connect: PeerJS data channels through its
// free cloud. To change the connection method, replace this file and keep its shape:
//   open({ id, onReady, onLink, onError })  waits for others under a public id
//   open({ to, onLink, onError })           connects to that id
//   returns { close() }
// A link is { send(value), close(), onData, onClose } and is handed over once open.
// Errors: 'taken' (id in use), 'missing' (nobody there), 'closed', 'service', 'other'.
const VoidTransport = (() => {
  const REASONS = { 'unavailable-id': 'taken', 'peer-unavailable': 'missing', network: 'service', 'server-error': 'service', 'socket-error': 'service', 'socket-closed': 'service' };
  function wrap(channel, onLink, onError) {
    const link = {
      onData() {}, onClose() {},
      send(value) {
        if (!channel.open) return false;
        channel.send(value);
        return true;
      },
      close: () => channel.close()
    };
    let opened = false, closed = false;
    const ready = () => {
      if (opened) return;
      opened = true;
      onLink(link);
    };
    channel.on('open', ready);
    channel.on('data', value => { ready(); link.onData(value); });
    const lost = () => {
      if (closed) return;
      closed = true;
      if (opened) link.onClose(); else onError('closed');
    };
    channel.on('close', lost);
    channel.on('error', lost);
  }
  function open({ id, to, onReady = () => {}, onLink, onError }) {
    const peer = id ? new Peer(id) : new Peer();
    let done = false, asked = false;
    const fail = reason => { if (!done) onError(reason); };
    peer.on('open', () => {
      if (done) return;
      if (!to) onReady();
      else if (!asked) {
        asked = true;
        wrap(peer.connect(to, { reliable: true }), link => { if (!done) onLink(link); }, fail);
      }
    });
    // A guest that gives up before connecting is no concern of the host.
    peer.on('connection', channel => wrap(channel, link => done ? link.close() : onLink(link), () => {}));
    peer.on('error', error => fail(REASONS[error?.type] || 'other'));
    // Phones drop the room service when the browser is in the background, for
    // example while sending the code. Open links do not need it.
    peer.on('disconnected', () => setTimeout(() => {
      if (!done && !peer.destroyed) peer.reconnect();
    }, 1000));
    return {
      close() {
        if (done) return;
        done = true;
        try { peer.destroy(); } catch (_) {}
      }
    };
  }
  return Object.freeze({ available: () => typeof Peer === 'function', open });
})();
