import crypto from 'node:crypto';
import jwt, { type JwtPayload } from 'jsonwebtoken';
import type { ServerEnv } from '../config/env.ts';

export const JWT_SIGNING_ALGORITHM = 'HS256' as const;
export const JWT_ISSUER = 'xiangqi-social';
export const JWT_AUDIENCE = 'xiangqi-social-api';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface AccessTokenIdentity {
  readonly userId: string;
  readonly username: string;
}

export interface VerifiedAccessToken {
  readonly sub: string;
  readonly username: string;
  readonly type: 'access';
  readonly jti: string;
  readonly iat: number;
  readonly exp: number;
  readonly iss: string;
  readonly aud: string;
}

export function signAccessToken(
  identity: AccessTokenIdentity,
  env: Pick<ServerEnv, 'jwtAccessSecret' | 'jwtAccessExpiresInSeconds'>
): { readonly token: string; readonly expiresInSeconds: number } {
  const token = jwt.sign(
    {
      username: identity.username,
      type: 'access',
    },
    env.jwtAccessSecret,
    {
      algorithm: JWT_SIGNING_ALGORITHM,
      subject: identity.userId,
      issuer: JWT_ISSUER,
      audience: JWT_AUDIENCE,
      expiresIn: env.jwtAccessExpiresInSeconds,
      jwtid: crypto.randomUUID(),
    }
  );

  return {
    token,
    expiresInSeconds: env.jwtAccessExpiresInSeconds,
  };
}

export function verifyAccessToken(
  token: string,
  env: Pick<ServerEnv, 'jwtAccessSecret'>
): VerifiedAccessToken {
  const decoded = jwt.verify(token, env.jwtAccessSecret, {
    algorithms: [JWT_SIGNING_ALGORITHM],
    issuer: JWT_ISSUER,
    audience: JWT_AUDIENCE,
  });

  if (typeof decoded === 'string') {
    throw new Error('Invalid JWT payload type.');
  }

  const payload = decoded as JwtPayload & { username?: unknown; type?: unknown };
  if (
    typeof payload.sub !== 'string' ||
    !UUID_PATTERN.test(payload.sub) ||
    typeof payload.username !== 'string' ||
    payload.type !== 'access' ||
    typeof payload.jti !== 'string' ||
    typeof payload.iat !== 'number' ||
    typeof payload.exp !== 'number' ||
    payload.iss !== JWT_ISSUER ||
    payload.aud !== JWT_AUDIENCE
  ) {
    throw new Error('Invalid JWT claims.');
  }

  return {
    sub: payload.sub,
    username: payload.username,
    type: 'access',
    jti: payload.jti,
    iat: payload.iat,
    exp: payload.exp,
    iss: payload.iss,
    aud: payload.aud,
  };
}
