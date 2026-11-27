import crypto from 'node:crypto';

const REFRESH_TOKEN_BYTES = 48; // 384 bits of CSPRNG entropy

export function hashRefreshToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken, 'utf8').digest('hex');
}

export function generateRefreshToken(): {
  readonly rawToken: string;
  readonly tokenHash: string;
} {
  const rawToken = crypto.randomBytes(REFRESH_TOKEN_BYTES).toString('base64url');
  return {
    rawToken,
    tokenHash: hashRefreshToken(rawToken),
  };
}
