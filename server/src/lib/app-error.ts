import type { ErrorCode } from '@xiangqi-social/shared';

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: ErrorCode;
  public readonly details?: Readonly<Record<string, readonly string[]>>;

  constructor(
    statusCode: number,
    code: ErrorCode,
    message: string,
    details?: Readonly<Record<string, readonly string[]>>
  ) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}
