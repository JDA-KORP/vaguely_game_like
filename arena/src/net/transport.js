/**
 * Transport-agnostic Co-op messaging layer.
 * - BroadcastChannelTransport: zero-server local multi-tab testing in the browser.
 * - WebSocketTransport: drop-in relay / dedicated instance server transport (Cloudflare DO / Railway / Node).
 */

export class BroadcastChannelTransport {
  constructor(roomCode, peerId) {
    this.roomCode = String(roomCode || 'default').trim().toUpperCase();
    this.peerId = peerId;
    this._onMessage = null;
    this._channel = typeof BroadcastChannel !== 'undefined'
      ? new BroadcastChannel(`siegeforge16_coop_${this.roomCode}`)
      : null;
    if (this._channel) {
      this._channel.onmessage = (ev) => {
        const msg = ev?.data;
        if (!msg || msg.senderId === this.peerId) return;
        this._onMessage?.(msg);
      };
    }
  }

  onMessage(cb) {
    this._onMessage = cb;
  }

  send(payload) {
    if (!this._channel) return;
    this._channel.postMessage({ ...payload, senderId: this.peerId, roomCode: this.roomCode });
  }

  close() {
    if (this._channel) {
      this._channel.close();
      this._channel = null;
    }
  }
}

export class WebSocketTransport {
  constructor(wsUrl, roomCode, peerId) {
    this.wsUrl = wsUrl;
    this.roomCode = String(roomCode || 'default').trim().toUpperCase();
    this.peerId = peerId;
    this._onMessage = null;
    this._queue = [];
    this._ws = typeof WebSocket !== 'undefined'
      ? new WebSocket(`${wsUrl}${wsUrl.includes('?') ? '&' : '?'}room=${encodeURIComponent(this.roomCode)}&peer=${encodeURIComponent(peerId)}`)
      : null;
    if (this._ws) {
      this._ws.onopen = () => {
        while (this._queue.length > 0) {
          this._ws.send(this._queue.shift());
        }
      };
      this._ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(ev.data);
          if (!msg || msg.senderId === this.peerId) return;
          this._onMessage?.(msg);
        } catch (_) {
          // Ignore malformed frames
        }
      };
    }
  }

  onMessage(cb) {
    this._onMessage = cb;
  }

  send(payload) {
    if (!this._ws) return;
    const raw = JSON.stringify({ ...payload, senderId: this.peerId, roomCode: this.roomCode });
    if (this._ws.readyState === 1) {
      this._ws.send(raw);
    } else if (this._ws.readyState === 0 && this._queue.length < 32) {
      this._queue.push(raw);
    }
  }

  close() {
    if (this._ws) {
      try { this._ws.close(); } catch (_) {}
      this._ws = null;
    }
  }
}

export function createCoopTransport({ roomCode, peerId, wsUrl = '' }) {
  if (wsUrl && /^wss?:\/\//i.test(wsUrl.trim())) {
    return new WebSocketTransport(wsUrl.trim(), roomCode, peerId);
  }
  return new BroadcastChannelTransport(roomCode, peerId);
}
