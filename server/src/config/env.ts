import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { z } from 'zod';

export type NodeEnv = 'development' | 'test' | 'production';
export type CookieSameSite = 'lax' | 'strict' | 'none';

export interface ServerEnv {
  readonly nodeEnv: NodeEnv;
  readonly port: number;
  readonly databaseUrl: string;
  readonly corsOrigins: readonly string[];
  readonly jwtAccessSecret: string;
  readonly jwtAccessExpiresIn: string;
  readonly jwtAccessExpiresInSeconds: number;
  readonly refreshTokenTtlDays: number;
  readonly cookieSecure: boolean;
  readonly cookieSameSite: CookieSameSite;
  readonly rateLimitAuthWindowMs: number;
  readonly rateLimitAuthMax: number;
}

export class EnvValidationError extends Error {
  public readonly issues: readonly string[];

  constructor(issues: readonly string[]) {
    super(`Environment configuration is invalid:\n- ${issues.join('\n- ')}`);
    this.name = 'EnvValidationError';
    this.issues = issues;
  }
}

const booleanFlagSchema = z
  .string()
  .trim()
  .toLowerCase()
  .refine((val) => val === 'true' || val === 'false', {
    message: 'must be "true" or "false"',
  })
  .transform((val) => val === 'true');

const corsOriginSchema = z
  .string()
  .trim()
  .min(1, 'is required')
  .transform((raw) =>
    raw
      .split(',')
      .map((entry) => entry.trim())
      .filter((entry) => entry.length > 0)
  )
  .superRefine((origins, ctx) => {
    if (origins.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'must include at least one valid origin',
      });
      return;
    }

    for (const origin of origins) {
      if (origin === '*' || origin.includes('*')) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'wildcard "*" is not allowed when credentials are enabled',
        });
        return;
      }

      try {
        const parsed = new URL(origin);
        if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: 'must use http:// or https:// protocol',
          });
          return;
        }
        if (parsed.origin !== origin) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: 'must be a bare origin without trailing slash, path, or query',
          });
          return;
        }
      } catch {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'must contain valid URL origins',
        });
        return;
      }
    }
  });

const databaseUrlSchema = z
  .string()
  .trim()
  .min(1, 'is required')
  .refine(
    (val) => {
      try {
        const parsed = new URL(val);
        return parsed.protocol === 'postgresql:' || parsed.protocol === 'postgres:';
      } catch {
        return false;
      }
    },
    { message: 'must be a valid postgresql:// or postgres:// connection URL' }
  );

const jwtSecretSchema = z
  .string()
  .trim()
  .min(32, 'must be at least 32 characters long')
  .refine(
    (val) => {
      const lower = val.toLowerCase();
      return !lower.includes('replace-with') && !val.includes('<') && !val.includes('>');
    },
    { message: 'must not use an example placeholder value' }
  );

const DURATION_MULTIPLIERS: Readonly<Record<string, number>> = {
  s: 1,
  m: 60,
  h: 3600,
  d: 86400,
};

export function parseDurationToSeconds(raw: string): number | null {
  const match = /^(\d+)([smhd])$/.exec(raw.trim());
  if (!match) return null;
  const amount = Number(match[1]);
  const unit = match[2];
  if (!unit || !Number.isFinite(amount) || amount <= 0) return null;
  const multiplier = DURATION_MULTIPLIERS[unit];
  if (!multiplier) return null;
  return amount * multiplier;
}

const MAX_ACCESS_TOKEN_TTL_SECONDS = 3600; // Access tokens must stay short-lived (<= 1 hour)

const rawEnvSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(4000),
    DATABASE_URL: databaseUrlSchema,
    CORS_ORIGIN: corsOriginSchema,
    JWT_ACCESS_SECRET: jwtSecretSchema,
    JWT_ACCESS_EXPIRES_IN: z
      .string()
      .trim()
      .default('15m')
      .refine(
        (val) => {
          const seconds = parseDurationToSeconds(val);
          return seconds !== null && seconds >= 1 && seconds <= MAX_ACCESS_TOKEN_TTL_SECONDS;
        },
        {
          message: `must be a valid short-lived duration between 1s and ${MAX_ACCESS_TOKEN_TTL_SECONDS}s (e.g. 15m)`,
        }
      ),
    REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().min(1).max(30).default(7),
    COOKIE_SECURE: booleanFlagSchema.optional(),
    COOKIE_SAME_SITE: z.enum(['lax', 'strict', 'none']).default('lax'),
    RATE_LIMIT_AUTH_WINDOW_MS: z.coerce.number().int().positive().default(900000),
    RATE_LIMIT_AUTH_MAX: z.coerce.number().int().positive().default(20),
  })
  .superRefine((data, ctx) => {
    const effectiveCookieSecure =
      data.COOKIE_SECURE ?? (data.NODE_ENV === 'production' ? undefined : false);

    if (data.NODE_ENV === 'production' && effectiveCookieSecure !== true) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['COOKIE_SECURE'],
        message: 'must be "true" when NODE_ENV is "production"',
      });
    }

    if (data.COOKIE_SAME_SITE === 'none' && effectiveCookieSecure !== true) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['COOKIE_SECURE'],
        message: 'must be "true" when COOKIE_SAME_SITE is "none"',
      });
    }
  });

/**
 * Validates raw environment variables strictly with Zod.
 * Never includes raw variable or secret values in thrown errors.
 */
export function parseEnv(rawEnv: Readonly<Record<string, string | undefined>>): ServerEnv {
  const result = rawEnvSchema.safeParse(rawEnv);
  if (!result.success) {
    const issues = result.error.issues.map((issue) => {
      const key = issue.path.length > 0 ? issue.path.join('.') : 'ENV';
      const sanitizedMessage =
        issue.code === z.ZodIssueCode.invalid_type && issue.received === 'undefined'
          ? 'is required'
          : issue.message;
      return `${key}: ${sanitizedMessage}`;
    });
    throw new EnvValidationError(issues);
  }

  const parsed = result.data;
  const cookieSecure = parsed.COOKIE_SECURE ?? false;
  const jwtAccessExpiresInSeconds = parseDurationToSeconds(parsed.JWT_ACCESS_EXPIRES_IN);
  if (jwtAccessExpiresInSeconds === null) {
    throw new EnvValidationError(['JWT_ACCESS_EXPIRES_IN: must be a valid short-lived duration']);
  }

  return {
    nodeEnv: parsed.NODE_ENV,
    port: parsed.PORT,
    databaseUrl: parsed.DATABASE_URL,
    corsOrigins: parsed.CORS_ORIGIN,
    jwtAccessSecret: parsed.JWT_ACCESS_SECRET,
    jwtAccessExpiresIn: parsed.JWT_ACCESS_EXPIRES_IN,
    jwtAccessExpiresInSeconds,
    refreshTokenTtlDays: parsed.REFRESH_TOKEN_TTL_DAYS,
    cookieSecure,
    cookieSameSite: parsed.COOKIE_SAME_SITE,
    rateLimitAuthWindowMs: parsed.RATE_LIMIT_AUTH_WINDOW_MS,
    rateLimitAuthMax: parsed.RATE_LIMIT_AUTH_MAX,
  };
}

/**
 * Loads .env files (without overriding explicit process.env values) and validates configuration.
 */
export function loadEnv(): ServerEnv {
  const currentDir = path.dirname(fileURLToPath(import.meta.url));
  const candidatePaths = [
    path.resolve(currentDir, '../../.env'),
    path.resolve(currentDir, '../../../.env'),
  ];

  for (const envPath of candidatePaths) {
    if (existsSync(envPath)) {
      dotenv.config({ path: envPath, override: false });
    }
  }

  return parseEnv(process.env);
}
