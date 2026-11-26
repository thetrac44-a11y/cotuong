import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { StateNotice } from '../../components/ui/StateNotice';
import { vi } from '../../locales/vi';

export function LoginPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [status, setStatus] = useState<'idle' | 'error' | 'success'>('idle');
  const [errorMessage, setErrorMessage] = useState('');

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!email.trim() || !email.includes('@') || password.length < 8) {
      setStatus('error');
      setErrorMessage(
        'Thông tin đăng nhập chưa hợp lệ (AUTH_001). Nhập email đúng định dạng và mật khẩu tối thiểu 8 ký tự.'
      );
      return;
    }

    setStatus('success');
    setErrorMessage('');
  };

  const fillDemoAccount = () => {
    setEmail('hoanganh@xiangqisocial.vn');
    setPassword('MatKhauMau123');
    setStatus('idle');
    setErrorMessage('');
  };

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

      {status === 'error' && (
        <StateNotice tone="error" title="Đăng nhập chưa thành công" description={errorMessage} />
      )}

      {status === 'success' && (
        <StateNotice
          tone="success"
          title="Đăng nhập mô phỏng thành công"
          description="Chưa kết nối backend ở Milestone 1."
          action={
            <Button size="sm" onClick={() => navigate('/lobby')}>
              Vào Sảnh chơi
            </Button>
          }
        />
      )}

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <Input
          label="Email"
          type="email"
          placeholder="vi-du@xiangqisocial.vn"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          autoComplete="email"
        />

        <Input
          label="Mật khẩu"
          type="password"
          placeholder="Tối thiểu 8 ký tự"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete="current-password"
        />

        <div className="flex justify-end">
          <button
            type="button"
            onClick={fillDemoAccount}
            className="text-xs font-medium text-[#A67C3D] hover:underline cursor-pointer"
          >
            Điền dữ liệu mẫu
          </button>
        </div>

        <Button type="submit" fullWidth size="lg">
          Đăng nhập
        </Button>
      </form>

      <p className="border-t border-[#76583A]/15 pt-4 text-center text-xs sm:text-sm text-[#756654]">
        Chưa có tài khoản?{' '}
        <Link to="/register" className="font-semibold text-[#B83A2F] hover:underline">
          Đăng ký ngay
        </Link>
      </p>
    </div>
  );
}
