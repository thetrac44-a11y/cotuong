import type { LoginRequestInput, RegisterRequestInput } from '@xiangqi-social/shared';
import {
  mapAuthApiError,
  validateLoginForm,
  validateRegisterForm,
  type LoginFieldErrors,
  type RegisterFieldErrors,
} from './authValidation.ts';

export interface LoginSubmissionOutcome {
  readonly ok: boolean;
  readonly fieldErrors: LoginFieldErrors;
  readonly formError: string | null;
}

export interface RegisterSubmissionOutcome {
  readonly ok: boolean;
  readonly registeredUsername?: string;
  readonly fieldErrors: RegisterFieldErrors;
  readonly formError: string | null;
}

/**
 * Pure UI submission helper for LoginPage — validates against shared loginRequestSchema,
 * prevents duplicate calls while busy, and maps backend/network errors cleanly.
 */
export async function submitLoginForm(params: {
  readonly email: string;
  readonly password: string;
  readonly isBusy: boolean;
  readonly onLogin: (input: LoginRequestInput) => Promise<unknown>;
}): Promise<LoginSubmissionOutcome> {
  if (params.isBusy) {
    return { ok: false, fieldErrors: {}, formError: null };
  }

  const validation = validateLoginForm({
    email: params.email,
    password: params.password,
  });

  if (!validation.ok) {
    return {
      ok: false,
      fieldErrors: validation.fieldErrors,
      formError: null,
    };
  }

  try {
    await params.onLogin(validation.data);
    return { ok: true, fieldErrors: {}, formError: null };
  } catch (error) {
    const mapped = mapAuthApiError(error);
    return {
      ok: false,
      fieldErrors: {
        email: mapped.fieldErrors?.email,
        password: mapped.fieldErrors?.password,
      },
      formError: mapped.message,
    };
  }
}

/**
 * Pure UI submission helper for RegisterPage — validates against shared registerRequestSchema,
 * preserves untrimmed passwords, prevents duplicate calls, and reports field/duplicate errors cleanly.
 */
export async function submitRegisterForm(params: {
  readonly username: string;
  readonly email: string;
  readonly password: string;
  readonly confirmPassword?: string;
  readonly isBusy: boolean;
  readonly onRegister: (input: RegisterRequestInput) => Promise<{ readonly user: { readonly username: string } }>;
}): Promise<RegisterSubmissionOutcome> {
  if (params.isBusy) {
    return { ok: false, fieldErrors: {}, formError: null };
  }

  const validation = validateRegisterForm({
    username: params.username,
    email: params.email,
    password: params.password,
    confirmPassword: params.confirmPassword,
  });

  if (!validation.ok) {
    return {
      ok: false,
      fieldErrors: validation.fieldErrors,
      formError: null,
    };
  }

  try {
    const result = await params.onRegister(validation.data);
    return {
      ok: true,
      registeredUsername: result.user.username,
      fieldErrors: {},
      formError: null,
    };
  } catch (error) {
    const mapped = mapAuthApiError(error);
    return {
      ok: false,
      fieldErrors: {
        username: mapped.fieldErrors?.username,
        email: mapped.fieldErrors?.email,
        password: mapped.fieldErrors?.password,
        confirmPassword: mapped.fieldErrors?.confirmPassword,
      },
      formError: mapped.message,
    };
  }
}
