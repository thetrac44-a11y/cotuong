import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CONFIG_DEFAULTS } from '@xiangqi-social/shared';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { StateNotice } from '../../components/ui/StateNotice';
import { vi } from '../../locales/vi';
import { useAuth } from './AuthContext';
import { submitLoginForm } from './authFormControllers';
import type { LoginFieldErrors } from './authValidation';

export function LoginPage() {
  const navigate = useNavigate();
  const { user, isAuthenticated, isInitializing, isSubmitting, error: authError, login, logout, clearError } =
    useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<LoginFieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [loginJustSucceeded, setLoginJustSucceeded] = useState(false);

  const isFormDisabled = isInitializing || isSubmitting;

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);
    setFieldErrors({});
    clearError();

    const outcome = await submitLoginForm({
      email,
      password,
      isBusy: isFormDisabled,
      onLogin: login,
    });

    if (outcome.ok) {
      setPassword('');
      setLoginJustSucceeded(true);
      return;
    }

    setFieldErrors(outcome.fieldErrors);
    setFormError(outcome.formError);
  };

  const visibleError = formError ?? (!isAuthenticated && authError ? authError.message : null);

  return (
    <div className="mx-auto max-w-sm py-6 sm:py-10 space-y-6">
      <div className="space-y-1.5">
        <p className="text-xs font-medium uppercase tracking-[0.18em] text-[#A67C3D]">
          {vi.brand.name}
        </p>
        <h1
          className="text-2xl sm:text-3xl font-bold text-[#302820]"
          style={{ fontFamily: 'var(--font-serif)' }}
        >
          Đăng nhập
        </h1>
        <p className="text-sm text-[#756654]">
          Tiếp tục hành trình thi đấu và giao lưu cờ tướng.
        </p>
      </div>

      {isInitializing && (
        <StateNotice
          tone="loading"
          title="Đang khôi phục phiên đăng nhập..."
          description="Hệ thống đang kiểm tra phiên hiện tại."
        />
      )}

      {visibleError && (
        <StateNotice
          tone="error"
          title="Đăng nhập chưa thành công"
          description={visibleError}
        />
      )}

      {isAuthenticated && user ? (
        <StateNotice
          tone="success"
          title={loginJustSucceeded ? 'Đăng nhập thành công' : 'Bạn đang đăng nhập'}
          description={`Tài khoản: ${user.displayName} (@${user.username}) · Elo ${user.playerStats.elo}`}
          action={
            <div className="flex items-center gap-2">
              <Button size="sm" onClick={() => navigate('/lobby')}>
                Vào Sảnh chơi
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setLoginJustSucceeded(false);
                  void logout();
                }}
                disabled={isSubmitting}
              >
                {isSubmitting ? 'Đang xử lý...' : vi.nav.logout}
              </Button>
            </div>
          }
        />
      ) : (
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4" noValidate>
          <Input
            id="login-email"
            label="Email"
            type="email"
            placeholder="vi-du@xiangqisocial.vn"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (fieldErrors.email) setFieldErrors((prev) => ({ ...prev, email: undefined }));
            }}
            error={fieldErrors.email}
            autoComplete="email"
            disabled={isFormDisabled}
            required
          />

          <Input
            id="login-password"
            label="Mật khẩu"
            type="password"
            placeholder="Nhập mật khẩu của bạn"
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              if (fieldErrors.password) {
                setFieldErrors((prev) => ({ ...prev, password: undefined }));
              }
            }}
            error={fieldErrors.password}
            autoComplete="current-password"
            maxLength={CONFIG_DEFAULTS.PASSWORD_MAX_LENGTH}
            disabled={isFormDisabled}
            required
          />

          <Button
            type="submit"
            fullWidth
            size="lg"
            disabled={isFormDisabled}
            aria-busy={isSubmitting}
          >
            {isSubmitting ? 'Đang đăng nhập...' : 'Đăng nhập'}
          </Button>
        </form>
      )}

      <p className="border-t border-[#76583A]/15 pt-4 text-center text-xs sm:text-sm text-[#756654]">
        Chưa có tài khoản?{' '}
        <Link to="/register" className="font-semibold text-[#B83A2F] hover:underline">
          Đăng ký ngay
        </Link>
      </p>
    </div>
  );
}
