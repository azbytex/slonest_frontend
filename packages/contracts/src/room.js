import { z } from 'zod';

/** Fase alur 2 layar (lihat dokumen konsep §3.2). */
export const PHASES = /** @type {const} */ ([
  'pairing',
  'connected',
  'ketuk',
  'nego',
  'reda',
  'beralih',
  'simpan',
  'emergency_dark',
]);

export const ROLES = /** @type {const} */ (['ibu', 'anak']);

/** @typedef {(typeof PHASES)[number]} Phase */
/** @typedef {(typeof ROLES)[number]} Role */

export const phaseSchema = z.enum(PHASES);
export const roleSchema = z.enum(ROLES);

/** Kode room 4 digit, contoh: "4821". */
export const roomCodeSchema = z.string().regex(/^\d{4}$/, 'Kode room harus 4 digit');

export const roomSettingsSchema = z.object({
  redaDurationMin: z.number().int().min(1).max(3),
  negoAllowed: z.boolean(),
  localDetectionEnabled: z.boolean(),
});

export const storySchema = z.object({
  id: z.string().min(1),
  roomCode: z.string(),
  objectName: z.string().min(1),
  photoDataUrl: z.string(),
  storyText: z.string(),
  chatQuestion: z.string(),
  createdAt: z.iso.datetime(),
});

/** @typedef {z.infer<typeof roomSettingsSchema>} RoomSettings */
/** @typedef {z.infer<typeof storySchema>} Story */

/**
 * Snapshot state room yang disiarkan server lewat event `room:state`.
 *
 * @typedef {object} RoomState
 * @property {string} code
 * @property {Phase} phase
 * @property {boolean} ibuConnected
 * @property {boolean} anakConnected
 * @property {boolean} darkModeActive
 * @property {boolean} darkAcked
 * @property {boolean} negoUsed
 * @property {number} negoRemainingSec
 * @property {number} redaRemainingSec
 * @property {RoomSettings} settings
 * @property {string} parentNote
 * @property {string} lastEvent
 * @property {Story | null} currentStory
 * @property {Story[]} memories
 */
