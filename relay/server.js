/**
 * Minimal Room-Based WebSocket Relay for SiegeForge 16 Co-op.
 * Supports arbitrary rooms (?room=CODE&peer=ID) and forwards JSON messages
 * to all other peers in the same room. Scales cleanly to dedicated instances later.
 */

import http from 'node:http';
import { WebSocketServer } from 'ws';

const PORT = Number(process.env.PORT || 8080);
const rooms = new Map(); // roomCode -> Set<WebSocket>

const server = http.createServer((req, res) => {
  if (req.url === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: true, rooms: rooms.size }));
    return;
  }
  res.writeHead(200, { 'Content-Type': 'text/plain' });
  res.end('SiegeForge 16 Co-op Relay OK\n');
});

const wss = new WebSocketServer({ server });

wss.on('connection', (ws, req) => {
  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  const roomCode = (url.searchParams.get('room') || 'COOP1').trim().toUpperCase().slice(0, 24);
  const peerId = (url.searchParams.get('peer') || '').slice(0, 48);

  if (!rooms.has(roomCode)) rooms.set(roomCode, new Set());
  const peers = rooms.get(roomCode);
  peers.add(ws);
  ws._roomCode = roomCode;
  ws._peerId = peerId;

  ws.on('message', (data) => {
    const text = typeof data === 'string' ? data : data.toString('utf8');
    if (text.length > 65536) return; // guard against oversized frames
    for (const client of peers) {
      if (client !== ws && client.readyState === 1) {
        client.send(text);
      }
    }
  });

  ws.on('close', () => {
    peers.delete(ws);
    if (peers.size === 0) rooms.delete(roomCode);
  });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`[SiegeForge Relay] listening on :${PORT}`);
});
