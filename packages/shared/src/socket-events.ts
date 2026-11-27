import type { ErrorCode } from './error-codes.ts';

export type GameMode = 'RANKED' | 'CASUAL';
export type HostColorPreference = 'RED' | 'BLACK' | 'RANDOM';
export type PlayerSide = 'RED' | 'BLACK';

export interface BoardCoordPayload {
  readonly row: number;
  readonly col: number;
}

/**
 * Shared Socket.IO contract types (used starting in M4–M8; zero runtime socket dependency).
 */
export interface ClientToServerEvents {
  'room:create': (payload: {
    readonly timeControlSeconds: number | null;
    readonly hostColor: HostColorPreference;
  }) => void;
  'room:join': (payload: { readonly roomCode: string }) => void;
  'room:ready': (payload: { readonly roomId: string; readonly ready: boolean }) => void;
  'room:leave': (payload: { readonly roomId: string }) => void;
  'match:find': (payload: { readonly mode: GameMode }) => void;
  'match:cancel': () => void;
  'game:move': (payload: {
    readonly gameId: string;
    readonly from: BoardCoordPayload;
    readonly to: BoardCoordPayload;
    readonly expectedMoveNumber: number;
  }) => void;
  'game:resign': (payload: { readonly gameId: string }) => void;
  'game:draw-offer': (payload: { readonly gameId: string }) => void;
  'game:draw-response': (payload: { readonly gameId: string; readonly accept: boolean }) => void;
  'game:reconnect': (payload: { readonly gameId: string }) => void;
  'voice:join': (payload: { readonly roomId: string }) => void;
  'voice:leave': (payload: { readonly roomId: string }) => void;
  'voice:offer': (payload: { readonly roomId: string; readonly sdp: string }) => void;
  'voice:answer': (payload: { readonly roomId: string; readonly sdp: string }) => void;
  'voice:ice-candidate': (payload: { readonly roomId: string; readonly candidate: unknown }) => void;
  'voice:mute-state': (payload: { readonly roomId: string; readonly muted: boolean }) => void;
}

export interface ServerToClientEvents {
  'app:error': (payload: { readonly code: ErrorCode; readonly message: string }) => void;
  'room:expired': (payload: { readonly roomId: string; readonly code: ErrorCode }) => void;
  'game:move-accepted': (payload: {
    readonly gameId: string;
    readonly moveNumber: number;
    readonly notation: string;
  }) => void;
  'game:move-rejected': (payload: {
    readonly gameId: string;
    readonly code: ErrorCode;
    readonly message: string;
  }) => void;
  'game:opponent-disconnected': (payload: {
    readonly gameId: string;
    readonly graceSeconds: number;
  }) => void;
  'game:opponent-reconnected': (payload: { readonly gameId: string }) => void;
}
