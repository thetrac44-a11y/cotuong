import type { ButtonHTMLAttributes, ReactNode } from 'react';

type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
  children: ReactNode;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    'bg-[#B83A2F] hover:bg-[#9F3026] active:bg-[#8A2920] text-[#FDF8F0] border border-[#B83A2F]',
  secondary:
    'bg-[#E9DDC7] hover:bg-[#DFD0B4] active:bg-[#D5C3A2] text-[#302820] border border-[#76583A]/20',
  outline:
    'bg-transparent hover:bg-[#E9DDC7]/75 text-[#302820] border border-[#76583A]/30',
  ghost:
    'bg-transparent hover:bg-[#E9DDC7]/65 text-[#756654] hover:text-[#302820] border border-transparent',
  danger:
    'bg-transparent hover:bg-[#B83A2F]/10 text-[#B83A2F] border border-[#B83A2F]/35',
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: 'h-9 px-3.5 text-xs gap-1.5 rounded-lg',
  md: 'h-10 px-5 text-sm gap-2 rounded-lg',
  lg: 'h-11 px-6 text-sm sm:text-[15px] gap-2 rounded-lg',
};

export function Button({
  variant = 'primary',
  size = 'md',
  fullWidth = false,
  className = '',
  type = 'button',
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={[
        'inline-flex items-center justify-center font-medium transition-colors duration-150 cursor-pointer',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A67C3D]/60',
        'disabled:opacity-45 disabled:pointer-events-none',
        variantClasses[variant],
        sizeClasses[size],
        fullWidth ? 'w-full' : '',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      {...props}
    >
      {children}
    </button>
  );
}
