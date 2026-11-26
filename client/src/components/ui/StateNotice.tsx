import type { ReactNode } from 'react';
import { AlertIcon, CheckIcon } from './Icons';

type NoticeTone = 'info' | 'success' | 'error' | 'empty' | 'loading';

interface StateNoticeProps {
  tone: NoticeTone;
  title: string;
  description?: string;
  action?: ReactNode;
}

const styles: Record<NoticeTone, string> = {
  info: 'bg-[#E9DDC7]/80 border-[#A67C3D]/30 text-[#302820]',
  success: 'bg-[#3D7A5A]/10 border-[#3D7A5A]/30 text-[#26543C]',
  error: 'bg-[#B83A2F]/8 border-[#B83A2F]/30 text-[#8F2A21]',
  empty: 'bg-[#E9DDC7]/55 border-[#76583A]/15 text-[#756654]',
  loading: 'bg-[#E9DDC7]/75 border-[#A67C3D]/25 text-[#302820]',
};

export function StateNotice({ tone, title, description, action }: StateNoticeProps) {
  return (
    <div
      className={[
        'rounded-lg border px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3',
        styles[tone],
      ].join(' ')}
      role={tone === 'error' ? 'alert' : 'status'}
    >
      <div className="flex items-start gap-2.5">
        {tone === 'loading' && (
          <span className="mt-0.5 h-4 w-4 shrink-0 rounded-full border-2 border-[#A67C3D]/30 border-t-[#A67C3D] animate-spin" />
        )}
        {tone === 'success' && <CheckIcon className="mt-0.5 h-4 w-4 shrink-0" />}
        {(tone === 'error' || tone === 'info' || tone === 'empty') && (
          <AlertIcon className="mt-0.5 h-4 w-4 shrink-0 opacity-80" />
        )}
        <div className="space-y-0.5">
          <p className="text-sm font-medium">{title}</p>
          {description && <p className="text-xs opacity-85 leading-relaxed">{description}</p>}
        </div>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
