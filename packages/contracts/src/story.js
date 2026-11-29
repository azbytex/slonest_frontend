import { z } from 'zod';

/**
 * Kontrak HTTP AI service (apps/ai): POST /v1/story.
 * Respons berupa stream `text/plain` kata demi kata; baris terakhir diawali
 * "PERTANYAAN: " berisi pertanyaan obrolan untuk Ibu dan anak.
 */
export const storyRequestSchema = z.object({
  objectName: z.string().trim().min(1).max(80),
});

/** @typedef {z.infer<typeof storyRequestSchema>} StoryRequest */

export const STORY_QUESTION_PREFIX = 'PERTANYAAN: ';
