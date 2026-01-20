
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/
import type { PlaybackState, Prompt } from '../types';
import type { AudioChunk, GoogleGenAI, LiveMusicFilteredPrompt, LiveMusicServerMessage, LiveMusicSession } from '@google/genai';
import { decode, decodeAudioData } from './audio';
import { throttle } from './throttle';

export class LiveMusicHelper extends EventTarget {

  private ai: GoogleGenAI;
  private model: string;

  private session: LiveMusicSession | null = null;
  private sessionPromise: Promise<LiveMusicSession> | null = null;

  private connectionError = true;

  private filteredPrompts = new Set<string>();
  private nextStartTime = 0;
  private bufferTime = 2;
  private tempo = 90;
  private key = 'C Minor';
  private currentStyle = 'Hip Hop';

  public readonly audioContext: AudioContext;
  public extraDestination: AudioNode | null = null;

  private outputNode: GainNode;
  private dryGain: GainNode;
  private wetGain: GainNode;
  private reverbNode: ConvolverNode;
  private filterNode: BiquadFilterNode;
  
  // Echo nodes
  private delayNode: DelayNode;
  private feedbackGain: GainNode;
  private echoWetGain: GainNode;
  
  private playbackState: PlaybackState = 'stopped';

  private prompts: Map<string, Prompt>;

  constructor(ai: GoogleGenAI, model: string) {
    super();
    this.ai = ai;
    this.model = model;
    this.prompts = new Map();
    this.audioContext = new AudioContext({ sampleRate: 48000 });
    
    // Core chain
    this.outputNode = this.audioContext.createGain();
    this.filterNode = this.audioContext.createBiquadFilter();
    this.filterNode.type = 'lowpass';
    this.filterNode.frequency.value = 20000;

    // Reverb branch
    this.dryGain = this.audioContext.createGain();
    this.wetGain = this.audioContext.createGain();
    this.reverbNode = this.audioContext.createConvolver();
    this.reverbNode.buffer = this.createImpulseResponse(2.5, 2.0);
    this.wetGain.gain.value = 0;

    // Echo branch
    this.delayNode = this.audioContext.createDelay(1.0);
    this.delayNode.delayTime.value = 0.375;
    this.feedbackGain = this.audioContext.createGain();
    this.feedbackGain.gain.value = 0;
    this.echoWetGain = this.audioContext.createGain();
    this.echoWetGain.gain.value = 0;

    this.outputNode.connect(this.filterNode);
    this.filterNode.connect(this.dryGain);
    this.filterNode.connect(this.reverbNode);
    this.reverbNode.connect(this.wetGain);
    this.filterNode.connect(this.delayNode);
    this.delayNode.connect(this.feedbackGain);
    this.feedbackGain.connect(this.delayNode);
    this.delayNode.connect(this.echoWetGain);

    this.dryGain.connect(this.audioContext.destination);
    this.wetGain.connect(this.audioContext.destination);
    this.echoWetGain.connect(this.audioContext.destination);
  }

  private createImpulseResponse(duration: number, decay: number): AudioBuffer {
    const sampleRate = this.audioContext.sampleRate;
    const length = sampleRate * duration;
    const impulse = this.audioContext.createBuffer(2, length, sampleRate);
    for (let i = 0; i < 2; i++) {
      const channelData = impulse.getChannelData(i);
      for (let j = 0; j < length; j++) {
        channelData[j] = (Math.random() * 2 - 1) * Math.pow(1 - j / length, decay);
      }
    }
    return impulse;
  }

  private getSession(): Promise<LiveMusicSession> {
    if (!this.sessionPromise) this.sessionPromise = this.connect();
    return this.sessionPromise;
  }

  private async connect(): Promise<LiveMusicSession> {
    const promise = this.ai.live.music.connect({
      model: this.model,
      callbacks: {
        onmessage: async (e: LiveMusicServerMessage) => {
          if (e.setupComplete) {
            this.connectionError = false;
          }
          if (e.filteredPrompt) {
            this.filteredPrompts = new Set([...this.filteredPrompts, e.filteredPrompt.text!])
            this.dispatchEvent(new CustomEvent<LiveMusicFilteredPrompt>('filtered-prompt', { detail: e.filteredPrompt }));
          }
          if (e.serverContent?.audioChunks) {
            await this.processAudioChunks(e.serverContent.audioChunks);
          }
        },
        onerror: () => {
          this.connectionError = true;
          this.stop();
          this.dispatchEvent(new CustomEvent('error', { detail: 'Network error. Check API key or connection.' }));
        },
        onclose: () => {
          this.connectionError = true;
          this.stop();
        },
      },
    });
    this.sessionPromise = promise;
    return promise;
  }

  private setPlaybackState(state: PlaybackState) {
    this.playbackState = state;
    this.dispatchEvent(new CustomEvent('playback-state-changed', { detail: state }));
  }

  private async processAudioChunks(audioChunks: AudioChunk[]) {
    if (this.playbackState === 'paused' || this.playbackState === 'stopped') return;
    const audioBuffer = await decodeAudioData(
      decode(audioChunks[0].data!),
      this.audioContext,
      48000,
      2,
    );
    const source = this.audioContext.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(this.outputNode);
    if (this.nextStartTime === 0) {
      this.nextStartTime = this.audioContext.currentTime + this.bufferTime;
      setTimeout(() => {
        if (this.playbackState === 'loading') this.setPlaybackState('playing');
      }, this.bufferTime * 1000);
    }
    if (this.nextStartTime < this.audioContext.currentTime) {
      this.setPlaybackState('loading');
      this.nextStartTime = 0;
      return;
    }
    source.start(this.nextStartTime);
    this.nextStartTime += audioBuffer.duration;
  }

  public get activePrompts() {
    return Array.from(this.prompts.values())
      .filter((p) => {
        return !this.filteredPrompts.has(p.text) && 
               p.weight !== 0 && 
               !['Add prompt...', 'Custom Style'].includes(p.text);
      })
  }

  public setTempo(bpm: number) {
    this.tempo = bpm;
    this.setWeightedPrompts(this.prompts);
  }

  public setKey(key: string) {
    this.key = key;
    this.setWeightedPrompts(this.prompts);
  }

  public setStyle(style: string) {
    this.currentStyle = style;
    this.setWeightedPrompts(this.prompts);
  }

  public setGenre(genre: string) { this.setStyle(genre); }

  public setReverb(amount: number) {
    this.wetGain.gain.setTargetAtTime(amount, this.audioContext.currentTime, 0.1);
    this.dryGain.gain.setTargetAtTime(1 - amount * 0.3, this.audioContext.currentTime, 0.1);
  }

  public setEcho(amount: number) {
    this.echoWetGain.gain.setTargetAtTime(amount * 0.6, this.audioContext.currentTime, 0.1);
    this.feedbackGain.gain.setTargetAtTime(amount * 0.7, this.audioContext.currentTime, 0.1);
  }

  public setFilter(amount: number) {
    const freq = 200 * Math.pow(100, amount);
    this.filterNode.frequency.setTargetAtTime(freq, this.audioContext.currentTime, 0.1);
  }

  public readonly setWeightedPrompts = throttle(async (prompts: Map<string, Prompt>) => {
    this.prompts = prompts;

    if (!this.session) return;

    const weightedPrompts = this.activePrompts.map((p) => {
      return {text: p.text, weight: p.weight};
    });
    
    if (weightedPrompts.length === 0) return;

    weightedPrompts.push({ text: `Style: ${this.currentStyle}`, weight: 1.0 });
    weightedPrompts.push({ text: `${this.tempo} BPM`, weight: 1.0 });
    weightedPrompts.push({ text: `Key: ${this.key}`, weight: 1.0 });

    try {
      await this.session.setWeightedPrompts({ weightedPrompts });
    } catch (e: any) {
      this.dispatchEvent(new CustomEvent('error', { detail: e.message }));
    }
  }, 200);

  public async play() {
    if (this.activePrompts.length === 0) {
      this.dispatchEvent(new CustomEvent('error', { detail: 'Please configure at least one prompt to start.' }));
      return;
    }

    this.setPlaybackState('loading');
    try {
      this.session = await this.getSession();
      await this.setWeightedPrompts(this.prompts);
      this.audioContext.resume();
      this.session.play();
      
      if (this.extraDestination) this.outputNode.connect(this.extraDestination);
      this.outputNode.gain.setValueAtTime(0, this.audioContext.currentTime);
      this.outputNode.gain.linearRampToValueAtTime(1, this.audioContext.currentTime + 0.1);
    } catch (err: any) {
      this.dispatchEvent(new CustomEvent('error', { detail: 'Failed to start session.' }));
      this.stop();
    }
  }

  public pause() {
    if (this.session) this.session.pause();
    this.setPlaybackState('paused');
    this.outputNode.gain.linearRampToValueAtTime(0, this.audioContext.currentTime + 0.1);
    this.nextStartTime = 0;
  }

  public stop() {
    if (this.session) try { this.session.stop(); } catch(e){}
    this.setPlaybackState('stopped');
    this.nextStartTime = 0;
    this.session = null;
    this.sessionPromise = null;
  }

  public async playPause() {
    switch (this.playbackState) {
      case 'playing': return this.pause();
      case 'paused':
      case 'stopped': return this.play();
      case 'loading': return this.stop();
    }
  }
}
