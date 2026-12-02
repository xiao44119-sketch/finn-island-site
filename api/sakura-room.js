/**
 * Lightweight zero-dependency Vercel Serverless Room Sync Relay for Sakura Longboard V4.0!
 * Supports cross-device Multiplayer Race & 90s Style/Dancing Line Battles with CORS enabled.
 */
const rooms = new Map();
const PLAYER_TTL_MS = 10000;
const EVENT_TTL_MS = 8000;

export default function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
    const roomCode = String(body.room || '')
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '')
      .slice(0, 6);
    const player = body.player;
    const incomingEvents = Array.isArray(body.events) ? body.events : [];

    if (!roomCode || !player || !player.id) {
      return res.status(400).json({ error: 'Missing room or player' });
    }

    const now = Date.now();
    let room = rooms.get(roomCode);
    if (!room) {
      room = { players: new Map(), events: [] };
      rooms.set(roomCode, room);
    }

    room.players.set(player.id, { ...player, _ts: now });
    for (const ev of incomingEvents) {
      if (ev && ev.eventId) {
        room.events.push({ ...ev, _ts: now });
      }
    }

    // Prune stale players & expired events
    for (const [pid, p] of room.players) {
      if (now - p._ts > PLAYER_TTL_MS) room.players.delete(pid);
    }
    room.events = room.events.filter((ev) => now - ev._ts <= EVENT_TTL_MS).slice(-32);

    if (room.players.size === 0) {
      rooms.delete(roomCode);
    }

    const playersOut = [];
    for (const p of room.players.values()) {
      const { _ts, ...clean } = p;
      playersOut.push(clean);
    }

    return res.status(200).json({
      room: roomCode,
      players: playersOut,
      events: room.events.map(({ _ts, ...clean }) => clean),
    });
  } catch (err) {
    return res.status(400).json({ error: String(err) });
  }
}
