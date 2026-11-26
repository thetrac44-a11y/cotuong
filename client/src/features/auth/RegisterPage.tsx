import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { StateNotice } from '../../components/ui/StateNotice';

interface RegisterErrors {
  username?: string;
  email?: string;
  password?: string;
  confirmPassword?: string;
}

export function RegisterPage() {
  const navigate = useNavigate();
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errors, setErrors] = useState<RegisterErrors>({});
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const nextErrors: RegisterErrors = {};

    if (!/^[a-zA-Z0-9_]{3,20}$/.test(username.trim())) {
      nextErrors.username = 'Username dài 3–20 ký tự, chỉ gồm chữ, số và dấu gạch dưới (_).';
    }
    if (!email.trim() || !email.includes('@')) {
      nextErrors.email = 'Vui lòng nhập địa chỉ email hợp lệ.';
    }
    if (password.length < 8) {
      nextErrors.password = 'Mật khẩu cần tối thiểu 8 ký tự.';
    }
    if (confirmPassword !== password || !confirmPassword) {
      nextErrors.confirmPassword = 'Mật khẩu xác nhận chưa trùng khớp.';
    }

    setErrors(nextErrors);
    setSubmitted(Object.keys(nextErrors).length === 0);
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
          Khởi đầu với 1000 Elo và tham gia bàn cờ cùng cộng đồng.
        </p>
      </div>

      {submitted && (
        <StateNotice
          tone="success"
          title="Đăng ký mô phỏng thành công"
          description="Dữ liệu hợp lệ. Lưu tài khoản thật sẽ triển khai ở milestone backend."
          action={
            <Button size="sm" onClick={() => navigate('/lobby')}>
              Đến Sảnh chơi
            </Button>
          }
        />
      )}

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <Input
          label="Tên tài khoản (Username)"
          placeholder="vd: kythu_viet2026"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          error={errors.username}
          helperText="3–20 ký tự, không dấu, cho phép dấu gạch dưới (_)."
        />

        <Input
          label="Email"
          type="email"
          placeholder="vi-du@xiangqisocial.vn"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={errors.email}
        />

        <Input
          label="Mật khẩu"
          type="password"
          placeholder="Tối thiểu 8 ký tự"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={errors.password}
        />

        <Input
          label="Xác nhận mật khẩu"
          type="password"
          placeholder="Nhập lại mật khẩu"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          error={errors.confirmPassword}
        />

        <Button type="submit" fullWidth size="lg">
          Tạo tài khoản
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
