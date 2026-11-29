import { existsSync } from 'node:fs';
import { z } from 'zod';

const csv = z.string().transform((value) =>
  value
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean),
);

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  HOST: z.string().default('0.0.0.0'),
  PORT: z.coerce.number().int().positive().default(4000),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  /** Origin frontend yang boleh mengakses REST & Socket.IO (dipisah koma). */
  CORS_ORIGINS: csv.default(['http://localhost:3000']),
  DATABASE_URL: z.url().default('postgresql://slonest:slonest@localhost:5432/slonest'),
  /** Base URL AI service (apps/ai). */
  AI_SERVICE_URL: z.url().default('http://127.0.0.1:8000'),
});

/** @typedef {z.infer<typeof envSchema>} Env */

/**
 * Membaca `.env` (jika ada) lalu memvalidasi seluruh variabel lingkungan.
 * Melempar error dengan pesan jelas bila ada nilai yang tidak valid.
 *
 * @param {NodeJS.ProcessEnv} [source]
 * @returns {Env}
 */
export function loadEnv(source = process.env) {
  if (source === process.env && existsSync('.env')) {
    process.loadEnvFile('.env');
  }

  const parsed = envSchema.safeParse(source);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((issue) => `  - ${issue.path.join('.')}: ${issue.message}`)
      .join('\n');
    throw new Error(`Konfigurasi environment tidak valid:\n${issues}`);
  }
  return parsed.data;
}
