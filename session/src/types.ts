
export interface Prompt {
  readonly promptId: string;
  text: string;
  weight: number;
  cc: number;
  color: string;
}

export type PlaybackState = 'stopped' | 'playing' | 'loading' | 'paused';
