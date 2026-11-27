export { GameSoundControl } from './GameSoundControl';
export {
  DEFAULT_SOUND_ASSETS,
  DEFAULT_SOUND_SETTINGS,
  SOUND_SETTINGS_STORAGE_KEY,
  type SoundAssetDefinition,
  type SoundAssetMap,
  type SoundAssetStatus,
  type SoundEventName,
} from './soundConfig';
export {
  createInitialSoundSyncTracker,
  getMoveSequenceKey,
  planGameStateSounds,
  planInteractionSound,
  type BoardInteractionOutcome,
  type PlannedSoundAction,
  type SoundPlanResult,
  type SoundSyncTracker,
} from './soundEventPlanner';
export { SoundManager, soundManager, type SoundSettings } from './SoundManager';
export { useGameSoundSync } from './useGameSoundSync';
