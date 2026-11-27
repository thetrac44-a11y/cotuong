import {
  ERROR_CODES,
  loginRequestSchema,
  registerRequestSchema,
  type ErrorCode,
  type LoginRequestDto,
  type RegisterRequestDto,
} from '@xiangqi-social/shared';
import { ApiClientError } from '../../services/apiClient.ts';

export interface LoginFieldErrors {
  email?: string;
  password?: string;
}

export interface RegisterFieldErrors {
  username?: string;
  email?: string;
  password?: string;
  confirmPassword?: string;
}

export interface AuthErrorInfo {
  readonly code: ErrorCode;
  readonly message: string;
  readonly fieldErrors?: Readonly<Record<string, string>>;
}

export type ValidationOutcome<TData, TErrors> =
  | { readonly ok: true; readonly data: TData }
  | { readonly ok: false; readonly fieldErrors: TErrors };

function localizeUsernameError(message: string): string {
  const lower = message.toLowerCase();
  if (lower.includes('at least') || lower.includes('at most')) {
    return 'Tên tài khoản cần dài từ 3 đến 20 ký tự.';
  }
  return 'Tên tài khoản chỉ gồm chữ cái không dấu, số và dấu gạch dưới (_).';
}

function localizeEmailError(message: string): string {
  if (message.toLowerCase().includes('at most')) {
    return 'Email không được vượt quá 255 ký tự.';
  }
  return 'Vui lòng nhập địa chỉ email hợp lệ.';
}

function localizePasswordError(message: string, isLogin: boolean): string {
  const lower = message.toLowerCase();
  if (isLogin && lower.includes('required')) {
    return 'Vui lòng nhập mật khẩu.';
  }
  if (lower.includes('at most')) {
    return 'Mật khẩu không được vượt quá 128 ký tự.';
  }
  return 'Mật khẩu cần dài từ 8 đến 128 ký tự.';
}

export function validateLoginForm(input: {
  readonly email: string;
  readonly password: string;
}): ValidationOutcome<LoginRequestDto, LoginFieldErrors> {
  const parsed = loginRequestSchema.safeParse(input);
  if (parsed.success) {
    return { ok: true, data: parsed.data };
  }

  const fieldErrors: LoginFieldErrors = {};
  for (const issue of parsed.error.issues) {
    const field = issue.path[0];
    if (field === 'email' && !fieldErrors.email) {
      fieldErrors.email = localizeEmailError(issue.message);
    } else if (field === 'password' && !fieldErrors.password) {
      fieldErrors.password = localizePasswordError(issue.message, true);
    }
  }

  return { ok: false, fieldErrors };
}

export function validateRegisterForm(input: {
  readonly username: string;
  readonly email: string;
  readonly password: string;
  readonly confirmPassword?: string;
}): ValidationOutcome<RegisterRequestDto, RegisterFieldErrors> {
  // Password is intentionally NOT trimmed to match shared Zod contract
  const payload =
    input.confirmPassword !== undefined
      ? {
          username: input.username,
          email: input.email,
          password: input.password,
          confirmPassword: input.confirmPassword,
        }
      : {
          username: input.username,
          email: input.email,
          password: input.password,
        };

  const parsed = registerRequestSchema.safeParse(payload);
  if (parsed.success) {
    return { ok: true, data: parsed.data };
  }

  const fieldErrors: RegisterFieldErrors = {};
  for (const issue of parsed.error.issues) {
    const field = issue.path[0];
    if (field === 'username' && !fieldErrors.username) {
      fieldErrors.username = localizeUsernameError(issue.message);
    } else if (field === 'email' && !fieldErrors.email) {
      fieldErrors.email = localizeEmailError(issue.message);
    } else if (field === 'password' && !fieldErrors.password) {
      fieldErrors.password = localizePasswordError(issue.message, false);
    } else if (field === 'confirmPassword' && !fieldErrors.confirmPassword) {
      fieldErrors.confirmPassword = 'Mật khẩu xác nhận chưa trùng khớp.';
    }
  }

  // Zod object-level .refine() is skipped when inner fields fail; still report mismatch immediately for UX
  if (
    input.confirmPassword !== undefined &&
    input.confirmPassword !== input.password &&
    !fieldErrors.confirmPassword
  ) {
    fieldErrors.confirmPassword = 'Mật khẩu xác nhận chưa trùng khớp.';
  }

  return { ok: false, fieldErrors };
}

export function mapAuthApiError(error: unknown): AuthErrorInfo {
  if (!(error instanceof ApiClientError)) {
    return {
      code: ERROR_CODES.NETWORK_001,
      message: 'Đã xảy ra lỗi không mong muốn. Vui lòng thử lại sau.',
    };
  }

  if (error.kind === 'network') {
    return {
      code: ERROR_CODES.NETWORK_001,
      message: 'Không thể kết nối đến máy chủ. Vui lòng kiểm tra mạng và thử lại.',
    };
  }

  if (error.status === 429) {
    return {
      code: ERROR_CODES.VALIDATION_001,
      message: 'Bạn thao tác quá nhiều lần. Vui lòng đợi một chút rồi thử lại.',
    };
  }

  if (error.code === ERROR_CODES.AUTH_001) {
    return {
      code: ERROR_CODES.AUTH_001,
      message: 'Email hoặc mật khẩu không chính xác.',
    };
  }

  if (error.code === ERROR_CODES.AUTH_002) {
    return {
      code: ERROR_CODES.AUTH_002,
      message: 'Email này đã được đăng ký.',
      fieldErrors: { email: 'Email này đã được đăng ký.' },
    };
  }

  if (error.code === ERROR_CODES.AUTH_003) {
    return {
      code: ERROR_CODES.AUTH_003,
      message: 'Tên tài khoản này đã tồn tại.',
      fieldErrors: { username: 'Tên tài khoản này đã tồn tại.' },
    };
  }

  if (error.code === ERROR_CODES.AUTH_004) {
    return {
      code: ERROR_CODES.AUTH_004,
      message: 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn.',
    };
  }

  if (error.code === ERROR_CODES.VALIDATION_001 && error.details) {
    const fieldErrors: Record<string, string> = {};
    for (const [key, messages] of Object.entries(error.details)) {
      const first = messages[0];
      if (!first) continue;
      if (key === 'username') fieldErrors.username = localizeUsernameError(first);
      else if (key === 'email') fieldErrors.email = localizeEmailError(first);
      else if (key === 'password') fieldErrors.password = localizePasswordError(first, false);
      else if (key === 'confirmPassword') {
        fieldErrors.confirmPassword = 'Mật khẩu xác nhận chưa trùng khớp.';
      }
    }

    return {
      code: ERROR_CODES.VALIDATION_001,
      message: 'Dữ liệu gửi lên chưa hợp lệ. Vui lòng kiểm tra lại các trường nhập.',
      fieldErrors: Object.keys(fieldErrors).length > 0 ? fieldErrors : undefined,
    };
  }

  return {
    code: error.code,
    message: 'Không thể hoàn tất yêu cầu lúc này. Vui lòng thử lại sau.',
  };
}
