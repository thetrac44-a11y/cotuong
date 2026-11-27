import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CONFIG_DEFAULTS } from '@xiangqi-social/shared';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { StateNotice } from '../../components/ui/StateNotice';
import { useAuth } from './AuthContext';
import { submitRegisterForm } from './authFormControllers';
import type { RegisterFieldErrors } from './authValidation';

export function RegisterPage() {
  const navigate = useNavigate();
  const { isSubmitting, register, clearError } = useAuth();

  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<RegisterFieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [registeredUsername, setRegisteredUsername] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);
    setFieldErrors({});
    setRegisteredUsername(null);
    clearError();

    const outcome = await submitRegisterForm({
      username,
      email,
      password,
      confirmPassword,
      isBusy: isSubmitting,
      onRegister: register,
    });

    if (outcome.ok) {
      setRegisteredUsername(outcome.registeredUsername ?? username.trim());
      setPassword('');
      setConfirmPassword('');
      return;
    }

    setFieldErrors(outcome.fieldErrors);
    setFormError(outcome.formError);
  };

  return (
    <div className="mx-auto max-w-sm py-6 sm:py-10 space-y-6">
      <div className="space-y-1.5">
        <p className="text-xs font-medium uppercase tracking-[0.18em] text-[#A67C3D]">
          Tạo tài khoản
        </p>
        <h1
          className="text-2xl sm:text-3xl font-bold text-[#302820]"
          style={{ fontFamily: 'var(--font-serif)' }}
        >
          Đăng ký kỳ thủ
        </h1>
        <p className="text-sm text-[#756654]">
          Khởi đầu với {CONFIG_DEFAULTS.INITIAL_ELO} Elo và tham gia bàn cờ cùng cộng đồng.
        </p>
      </div>

      {formError && (
        <StateNotice tone="error" title="Đăng ký chưa thành công" description={formError} />
      )}

      {registeredUsername && (
        <StateNotice
          tone="success"
          title="Đăng ký tài khoản thành công"
          description={`Tài khoản @${registeredUsername} đã sẵn sàng. Vui lòng đăng nhập để bắt đầu phiên của bạn.`}
          action={
            <Button size="sm" onClick={() => navigate('/login')}>
              Đăng nhập ngay
            </Button>
          }
        />
      )}

      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4" noValidate>
        <Input
          id="register-username"
          label="Tên tài khoản (Username)"
          type="text"
          placeholder="vd: kythu_viet2026"
          value={username}
          onChange={(e) => {
            setUsername(e.target.value);
            if (fieldErrors.username) {
              setFieldErrors((prev) => ({ ...prev, username: undefined }));
            }
          }}
          error={fieldErrors.username}
          helperText="3–20 ký tự, không dấu, chỉ gồm chữ cái, số và dấu gạch dưới (_)."
          autoComplete="username"
          maxLength={CONFIG_DEFAULTS.USERNAME_MAX_LENGTH}
          disabled={isSubmitting}
          required
        />

        <Input
          id="register-email"
          label="Email"
          type="email"
          placeholder="vi-du@xiangqisocial.vn"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            if (fieldErrors.email) {
              setFieldErrors((prev) => ({ ...prev, email: undefined }));
            }
          }}
          error={fieldErrors.email}
          autoComplete="email"
          maxLength={255}
          disabled={isSubmitting}
          required
        />

        <Input
          id="register-password"
          label="Mật khẩu"
          type="password"
          placeholder="8–128 ký tự"
          value={password}
          onChange={(e) => {
            setPassword(e.target.value);
            if (fieldErrors.password) {
              setFieldErrors((prev) => ({ ...prev, password: undefined }));
            }
          }}
          error={fieldErrors.password}
          helperText="8–128 ký tự (không tự động cắt khoảng trắng)."
          autoComplete="new-password"
          maxLength={CONFIG_DEFAULTS.PASSWORD_MAX_LENGTH}
          disabled={isSubmitting}
          required
        />

        <Input
          id="register-confirm-password"
          label="Xác nhận mật khẩu"
          type="password"
          placeholder="Nhập lại mật khẩu"
          value={confirmPassword}
          onChange={(e) => {
            setConfirmPassword(e.target.value);
            if (fieldErrors.confirmPassword) {
              setFieldErrors((prev) => ({ ...prev, confirmPassword: undefined }));
            }
          }}
          error={fieldErrors.confirmPassword}
          autoComplete="new-password"
          maxLength={CONFIG_DEFAULTS.PASSWORD_MAX_LENGTH}
          disabled={isSubmitting}
          required
        />

        <Button
          type="submit"
          fullWidth
          size="lg"
          disabled={isSubmitting}
          aria-busy={isSubmitting}
        >
          {isSubmitting ? 'Đang tạo tài khoản...' : 'Tạo tài khoản'}
        </Button>
      </form>

      <p className="border-t border-[#76583A]/15 pt-4 text-center text-xs sm:text-sm text-[#756654]">
        Đã có tài khoản?{' '}
        <Link to="/login" className="font-semibold text-[#B83A2F] hover:underline">
          Đăng nhập
        </Link>
      </p>
    </div>
  );
}
