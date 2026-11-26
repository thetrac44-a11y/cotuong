import type { InputHTMLAttributes } from 'react';

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
  helperText?: string;
}

export function Input({
  label,
  error,
  helperText,
  id,
  className = '',
  ...props
}: InputProps) {
  const inputId = id ?? label.toLowerCase().replace(/\s+/g, '-');

  return (
    <div className="space-y-1.5">
      <label htmlFor={inputId} className="block text-xs font-medium text-[#756654]">
        {label}
      </label>
      <input
        id={inputId}
        className={[
          'w-full h-11 rounded-lg bg-[#FAF5EB] px-3.5 text-sm text-[#302820] placeholder:text-[#9A8B78]',
          'border transition-colors focus:outline-none focus:ring-2',
          error
            ? 'border-[#B83A2F]/70 focus:border-[#B83A2F] focus:ring-[#B83A2F]/15'
            : 'border-[#76583A]/22 focus:border-[#A67C3D] focus:ring-[#A67C3D]/15',
          className,
        ]
          .filter(Boolean)
          .join(' ')}
        {...props}
      />
      {error ? (
        <p className="text-xs text-[#B83A2F]" role="alert">
          {error}
        </p>
      ) : helperText ? (
        <p className="text-xs text-[#756654]">{helperText}</p>
      ) : null}
    </div>
  );
}
