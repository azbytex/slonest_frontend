/**
 * Nama event Socket.IO (lihat dokumen konsep Tabel 4.3).
 * Nama dan payload diambil dari apps/frontend/server.mjs yang sudah berjalan.
 *
 * Arah event:
 * - Klien -> server : roomCreate, roomJoin, roomSync, roomSettings, roomReset, phaseKetuk,
 *                     ketukNego, phaseReda, emergencyDark, emergencyAck, phaseBeralih,
 *                     storyPreview, storySynced, memoryDelete, memoryClear
 * - Server -> klien : roomCreated, roomJoined, roomSettings, roomState, phaseKetuk, ketukNego,
 *                     negoTick, phaseReda, redaTick, emergencyDark, phaseBeralih,
 *                     storyPreview, storySynced, memoriesSync
 */
export const SOCKET_EVENTS = Object.freeze({
  roomCreate: 'room:create',
  roomCreated: 'room:created',
  roomJoin: 'room:join',
  roomJoined: 'room:joined',
  roomSync: 'room:sync',
  roomSettings: 'room:settings',
  roomState: 'room:state',
  roomReset: 'room:reset',
  phaseKetuk: 'phase:ketuk',
  ketukNego: 'ketuk:nego',
  negoTick: 'nego:tick',
  phaseReda: 'phase:reda',
  redaTick: 'reda:tick',
  emergencyDark: 'emergency:dark',
  emergencyAck: 'emergency:ack',
  phaseBeralih: 'phase:beralih',
  storyPreview: 'story:preview',
  storySynced: 'story:synced',
  memoryDelete: 'memory:delete',
  memoryClear: 'memory:clear',
  memoriesSync: 'memories:sync',
});

/**
 * Bentuk balasan (acknowledgement) Socket.IO.
 *
 * @template [T={}]
 * @typedef {({ ok: true } & T) | { ok: false, error: string }} Ack
 */

/**
 * Data yang ditempel server pada setiap socket (`socket.data`).
 *
 * @typedef {object} SocketData
 * @property {string} [roomCode]
 * @property {import('./room.js').Role} [role]
 */
