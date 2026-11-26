import type { MockPlayer } from '../../data/mockData';

interface AvatarProps {
  code: string;
  tone?: MockPlayer['avatarTone'];
  size?: 'sm' | 'md' | 'lg';
  online?: boolean;
  label?: string;
}

const toneStyles: Record<MockPlayer['avatarTone'], string> = {
  crimson: 'bg-[#FAF3E6] text-[#B83A2F] border-[#B83A2F]/65',
  gold: 'bg-[#FAF3E6] text-[#8A642B] border-[#A67C3D]/65',
  jade: 'bg-[#F5F2E9] text-[#2F6248] border-[#3D7A5A]/55',
  slate: 'bg-[#F5EFE4] text-[#302820] border-[#76583A]/55',
  amber: 'bg-[#FAF3E6] text-[#8C5523] border-[#A67C3D]/55',
};

const sizeStyles = {
  sm: 'h-8 w-8 text-sm',
  md: 'h-10 w-10 text-base',
  lg: 'h-14 w-14 text-2xl',
};

export function Avatar({
  code,
  tone = 'crimson',
  size = 'md',
  online,
  label,
}: AvatarProps) {
  return (
    <div className="relative inline-flex shrink-0" aria-label={label}>
      <div
        className={[
          'flex items-center justify-center rounded-full border font-bold select-none',
          toneStyles[tone],
          sizeStyles[size],
        ].join(' ')}
        style={{ fontFamily: 'var(--font-xiangqi)' }}
      >
        {code}
      </div>
      {typeof online === 'boolean' && (
        <span
          className={[
            'absolute bottom-0 right-0 block h-2.5 w-2.5 rounded-full ring-2 ring-[#F3EBDD]',
            online ? 'bg-[#3D7A5A]' : 'bg-[#B3A48F]',
          ].join(' ')}
          title={online ? 'Đang trực tuyến' : 'Ngoại tuyến'}
        />
      )}
    </div>
  );
}
