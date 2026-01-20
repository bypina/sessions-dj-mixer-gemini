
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
  private genre = 'Hip Hop';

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
    this.filterNode.frequency.value = 20000; // Default wide open

    // Reverb branch
    this.dryGain = this.audioContext.createGain();
    this.wetGain = this.audioContext.createGain();
    this.reverbNode = this.audioContext.createConvolver();
    this.reverbNode.buffer = this.createImpulseResponse(2.5, 2.0); // 2.5s decay
    this.wetGain.gain.value = 0; // Default dry

    // Echo branch
    this.delayNode = this.audioContext.createDelay(1.0);
    this.delayNode.delayTime.value = 0.375; // 3/8 delay roughly
    this.feedbackGain = this.audioContext.createGain();
    this.feedbackGain.gain.value = 0;
    this.echoWetGain = this.audioContext.createGain();
    this.echoWetGain.gain.value = 0;

    // Routing: Output -> Filter
    this.outputNode.connect(this.filterNode);
    
    // Main dry path
    this.filterNode.connect(this.dryGain);
    
    // Reverb path
    this.filterNode.connect(this.reverbNode);
    this.reverbNode.connect(this.wetGain);

    // Echo path
    this.filterNode.connect(this.delayNode);
    this.delayNode.connect(this.feedbackGain);
    this.feedbackGain.connect(this.delayNode); // Feedback loop
    this.delayNode.connect(this.echoWetGain);

    // Combine paths to destination
    this.dryGain.connect(this.audioContext.destination);
    this.wetGain.connect(this.audioContext.destination);
    this.echoWetGain.connect(this.audioContext.destination);
  }

  /** Generates a synthetic impulse response for the reverb. */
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
    this.sessionPromise = this.ai.live.music.connect({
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
          this.dispatchEvent(new CustomEvent('error', { detail: 'Connection error, please restart audio.' }));
        },
        onclose: () => {
          this.connectionError = true;
          this.stop();
          this.dispatchEvent(new CustomEvent('error', { detail: 'Connection error, please restart audio.' }));
        },
      },
    });
    return this.sessionPromise;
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
        this.setPlaybackState('playing');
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
        return !this.filteredPrompts.has(p.text) && p.weight !== 0;
      })
  }

  public setTempo(bpm: number) {
    this.tempo = bpm;
    // Optionally update delay time based on BPM here if desired
    // this.delayNode.delayTime.setTargetAtTime(60 / bpm * 0.75, this.audioContext.currentTime, 0.1);
    this.setWeightedPrompts(this.prompts);
  }

  public setKey(key: string) {
    this.key = key;
    this.setWeightedPrompts(this.prompts);
  }

  public setGenre(genre: string) {
    this.genre = genre;
    this.setWeightedPrompts(this.prompts);
  }

  /** Sets reverb amount (0 to 1). */
  public setReverb(amount: number) {
    this.wetGain.gain.setTargetAtTime(amount, this.audioContext.currentTime, 0.1);
    this.dryGain.gain.setTargetAtTime(1 - amount * 0.3, this.audioContext.currentTime, 0.1);
  }

  /** Sets echo amount (0 to 1). */
  public setEcho(amount: number) {
    // Wet gain and feedback both scale with amount for a "more is more" effect
    this.echoWetGain.gain.setTargetAtTime(amount * 0.6, this.audioContext.currentTime, 0.1);
    this.feedbackGain.gain.setTargetAtTime(amount * 0.7, this.audioContext.currentTime, 0.1);
  }

  /** Sets filter cutoff (0 to 1). */
  public setFilter(amount: number) {
    // 0 = 200Hz, 1 = 20000Hz (Exponential)
    const freq = 200 * Math.pow(100, amount);
    this.filterNode.frequency.setTargetAtTime(freq, this.audioContext.currentTime, 0.1);
  }

  public readonly setWeightedPrompts = throttle(async (prompts: Map<string, Prompt>) => {
    this.prompts = prompts;

    if (this.activePrompts.length === 0) {
      this.dispatchEvent(new CustomEvent('error', { detail: 'There needs to be one active prompt to play.' }));
      this.pause();
      return;
    }

    if (!this.session) return;

    const weightedPrompts = this.activePrompts.map((p) => {
      return {text: p.text, weight: p.weight};
    });
    
    // Inject master context instructions
    weightedPrompts.push({ text: `Genre: ${this.genre}`, weight: 1.0 });
    weightedPrompts.push({ text: `${this.tempo} BPM`, weight: 1.0 });
    weightedPrompts.push({ text: `Key: ${this.key}`, weight: 1.0 });

    try {
      await this.session.setWeightedPrompts({
        weightedPrompts,
      });
    } catch (e: any) {
      this.dispatchEvent(new CustomEvent('error', { detail: e.message }));
      this.pause();
    }
  }, 200);

  public async play() {
    this.setPlaybackState('loading');
    this.session = await this.getSession();
    await this.setWeightedPrompts(this.prompts);
    this.audioContext.resume();
    this.session.play();
    
    if (this.extraDestination) this.outputNode.connect(this.extraDestination);
    
    this.outputNode.gain.setValueAtTime(0, this.audioContext.currentTime);
    this.outputNode.gain.linearRampToValueAtTime(1, this.audioContext.currentTime + 0.1);
  }

  public pause() {
    if (this.session) this.session.pause();
    this.setPlaybackState('paused');
    this.outputNode.gain.setValueAtTime(1, this.audioContext.currentTime);
    this.outputNode.gain.linearRampToValueAtTime(0, this.audioContext.currentTime + 0.1);
    this.nextStartTime = 0;
  }

  public stop() {
    if (this.session) this.session.stop();
    this.setPlaybackState('stopped');
    this.outputNode.gain.setValueAtTime(0, this.audioContext.currentTime);
    this.outputNode.gain.linearRampToValueAtTime(1, this.audioContext.currentTime + 0.1);
    this.nextStartTime = 0;
    this.session = null;
    this.sessionPromise = null;
  }

  public async playPause() {
    switch (this.playbackState) {
      case 'playing':
        return this.pause();
      case 'paused':
      case 'stopped':
        return this.play();
      case 'loading':
        return this.stop();
    }
  }

}
