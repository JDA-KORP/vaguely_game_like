/**
 * Host-Authoritative Co-op Session Controller (2-4 players).
 * Cleanly separates network sync from ArenaEngine so the same protocol works
 * over BroadcastChannel (local), WebRTC, or a dedicated WebSocket instance server.
 */

import { createCoopTransport } from './transport.js';

export const DEFAULT_COOP_WS_URL = 'wss://coop-relay-production-bb1ce51b.up.railway.app';

export const COOP_MSG = Object.freeze({
  JOIN: 'coop_join',
  LEAVE: 'coop_leave',
  PLAYER_STATE: 'coop_player_state',
  SNAPSHOT: 'coop_snapshot',
  INTENT: 'coop_intent',
});

export class CoopSession {
  constructor({ role = 'host', roomCode = 'COOP1', wsUrl = DEFAULT_COOP_WS_URL, peerId = null, onRemoteUpdate = null, onSnapshot = null, onPeerChange = null }) {
    this.role = role; // 'host' | 'guest'
    this.roomCode = String(roomCode || 'COOP1').trim().toUpperCase();
    this.wsUrl = wsUrl === '' ? '' : (wsUrl || DEFAULT_COOP_WS_URL);
    this.peerId = peerId || `p-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    this.remotePlayers = new Map();
    this._onRemoteUpdate = onRemoteUpdate;
    this._onSnapshot = onSnapshot;
    this._onPeerChange = onPeerChange;
    this._syncAccum = 0;
    this._transport = createCoopTransport({ roomCode: this.roomCode, peerId: this.peerId, wsUrl: this.wsUrl });

    this._transport.onMessage((msg) => this._handleMessage(msg));
    this._transport.send({ type: COOP_MSG.JOIN, role: this.role });
  }

  _handleMessage(msg) {
    if (!msg || !msg.senderId) return;
    if (msg.type === COOP_MSG.JOIN) {
      if (!this.remotePlayers.has(msg.senderId)) {
        this.remotePlayers.set(msg.senderId, {
          id: msg.senderId,
          name: msg.name || 'Ally',
          classId: msg.classId || 'warrior',
          x: 0,
          y: 0,
          hp: 100,
          maxHp: 100,
          facingDir: 'front',
          flip: false,
          lastSeen: Date.now(),
        });
        this._onPeerChange?.(this.remotePlayers.size);
      }
      return;
    }
    if (msg.type === COOP_MSG.LEAVE) {
      if (this.remotePlayers.delete(msg.senderId)) {
        this._onPeerChange?.(this.remotePlayers.size);
      }
      return;
    }
    if (msg.type === COOP_MSG.PLAYER_STATE && msg.player) {
      const prev = this.remotePlayers.get(msg.senderId);
      const next = {
        ...(prev || {}),
        ...msg.player,
        id: msg.senderId,
        lastSeen: Date.now(),
      };
      this.remotePlayers.set(msg.senderId, next);
      if (!prev) this._onPeerChange?.(this.remotePlayers.size);
      this._onRemoteUpdate?.(next);
      return;
    }
    if (msg.type === COOP_MSG.SNAPSHOT && this.role === 'guest') {
      this._onSnapshot?.(msg.snapshot);
    }
  }

  tick(dt, localPlayer, engine) {
    this._syncAccum += dt;
    if (this._syncAccum < 0.065) return; // ~15 Hz sync
    this._syncAccum = 0;

    if (localPlayer) {
      this._transport.send({
        type: COOP_MSG.PLAYER_STATE,
        player: {
          name: engine?.heroName || 'Hero',
          classId: engine?.classId || 'warrior',
          zoneId: engine?.currentZoneId || 'prontera_hub',
          x: Number((localPlayer.x || 0).toFixed(2)),
          y: Number((localPlayer.y || 0).toFixed(2)),
          hp: Math.round(localPlayer.hp || 0),
          maxHp: Math.round(localPlayer.maxHp || 100),
          facingDir: localPlayer.facingDir || 'front',
          flip: Boolean(localPlayer.flip),
          level: localPlayer.level || 1,
        },
      });
    }

    // Host broadcasts authoritative zone & enemy summary for guests
    if (this.role === 'host' && engine) {
      const enemies = (engine.enemies || []).slice(0, 60).map((e) => ({
        id: e.id,
        x: Number((e.x || 0).toFixed(2)),
        y: Number((e.y || 0).toFixed(2)),
        hp: Math.round(e.hp || 0),
        maxHp: Math.round(e.maxHp || 1),
      }));
      this._transport.send({
        type: COOP_MSG.SNAPSHOT,
        snapshot: {
          zoneId: engine.currentZoneId,
          enemies,
        },
      });
    }

    // Prune stale peers (> 8s silent)
    const now = Date.now();
    for (const [id, rp] of this.remotePlayers.entries()) {
      if (now - (rp.lastSeen || 0) > 8000) {
        this.remotePlayers.delete(id);
        this._onPeerChange?.(this.remotePlayers.size);
      }
    }
  }

  sendIntent(intent) {
    this._transport.send({ type: COOP_MSG.INTENT, intent });
  }

  close() {
    this._transport.send({ type: COOP_MSG.LEAVE });
    this._transport.close();
    this.remotePlayers.clear();
  }
}
