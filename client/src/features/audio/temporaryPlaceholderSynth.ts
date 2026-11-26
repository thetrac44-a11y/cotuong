import type { SoundEventName } from './soundConfig.ts';

/**
 * TEMPORARY PLACEHOLDER SYNTHESIZER (Only for events still missing local audio files:
 * `piece_select` and `invalid_move`).
 *
 * IMPORTANT: `check`, `checkmate_win`, and `checkmate_lose` NEVER use Web Audio
 * oscillators or sine waves — they are backed exclusively by real wooden audio files
 * under `client/public/sounds/`.
 */
export function playTemporaryPlaceholderSound(
  ctx: AudioContext,
  destination: AudioNode,
  event: SoundEventName,
  gainMultiplier: number
): void {
  // Never synthesize artificial electronic beeps for check, checkmate, move, or capture
  if (
    event === 'check' ||
    event === 'checkmate_win' ||
    event === 'checkmate_lose' ||
    event === 'piece_move' ||
    event === 'piece_capture'
  ) {
    return;
  }

  const now = ctx.currentTime;
  const master = ctx.createGain();
  master.gain.setValueAtTime(Math.max(0.0001, gainMultiplier), now);
  master.connect(destination);

  switch (event) {
    case 'piece_select': {
      // Very subtle short dry wooden tap (~28ms)
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      const filter = ctx.createBiquadFilter();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(1180, now);
      osc.frequency.exponentialRampToValueAtTime(620, now + 0.026);

      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1250, now);
      filter.Q.setValueAtTime(1.6, now);

      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(0.45, now + 0.003);
      env.gain.exponentialRampToValueAtTime(0.0001, now + 0.028);

      osc.connect(filter);
      filter.connect(env);
      env.connect(master);

      osc.start(now);
      osc.stop(now + 0.032);
      break;
    }

    case 'invalid_move': {
      // Short low-pitched damped wooden thud (~90ms)
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const env = ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(165, now);
      osc.frequency.exponentialRampToValueAtTime(112, now + 0.085);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(340, now);

      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(0.55, now + 0.005);
      env.gain.exponentialRampToValueAtTime(0.0001, now + 0.092);

      osc.connect(filter);
      filter.connect(env);
      env.connect(master);

      osc.start(now);
      osc.stop(now + 0.1);
      break;
    }
  }
}
