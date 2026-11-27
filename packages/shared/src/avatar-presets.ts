import { z } from 'zod';

export const AVATAR_PRESET_IDS = [
  'red_general',
  'black_general',
  'gold_cannon',
  'jade_horse',
  'amber_chariot',
] as const;

export type AvatarPreset = (typeof AVATAR_PRESET_IDS)[number];
export type AvatarTone = 'crimson' | 'slate' | 'gold' | 'jade' | 'amber';

export interface AvatarPresetMetadata {
  readonly id: AvatarPreset;
  readonly code: string;
  readonly tone: AvatarTone;
  readonly label: string;
}

export const DEFAULT_AVATAR_PRESET: AvatarPreset = 'red_general';

export const AVATAR_PRESET_METADATA: Readonly<Record<AvatarPreset, AvatarPresetMetadata>> = {
  red_general: {
    id: 'red_general',
    code: '帥',
    tone: 'crimson',
    label: 'Tướng Đỏ',
  },
  black_general: {
    id: 'black_general',
    code: '將',
    tone: 'slate',
    label: 'Tướng Đen',
  },
  gold_cannon: {
    id: 'gold_cannon',
    code: '炮',
    tone: 'gold',
    label: 'Pháo Thủ',
  },
  jade_horse: {
    id: 'jade_horse',
    code: '傌',
    tone: 'jade',
    label: 'Mã Phi',
  },
  amber_chariot: {
    id: 'amber_chariot',
    code: '俥',
    tone: 'amber',
    label: 'Xa Thần',
  },
};

export const AVATAR_PRESET_LIST: readonly AvatarPresetMetadata[] = AVATAR_PRESET_IDS.map(
  (id) => AVATAR_PRESET_METADATA[id]
);

export const avatarPresetSchema = z.enum(AVATAR_PRESET_IDS);

export function isValidAvatarPreset(value: string): value is AvatarPreset {
  return (AVATAR_PRESET_IDS as readonly string[]).includes(value);
}
