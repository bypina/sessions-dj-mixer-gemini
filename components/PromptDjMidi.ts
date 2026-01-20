
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/
import { css, html, LitElement } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { styleMap } from 'lit/directives/style-map.js';

import { throttle } from '../utils/throttle';

import './PromptController';
import './PlayPauseButton';
import type { PlaybackState, Prompt } from '../types';
import { MidiDispatcher } from '../utils/MidiDispatcher';

const KEY_OPTIONS = [
  'C Minor', 'C# Minor', 'D Minor', 'Eb Minor', 'E Minor', 'F Minor', 
  'F# Minor', 'G Minor', 'Ab Minor', 'A Minor', 'Bb Minor', 'B Minor',
  'C Major', 'D Major', 'Eb Major', 'F Major', 'G Major', 'A Major', 'Bb Major'
];

const STYLE_OPTIONS = ['Hip Hop', 'EDM', 'Rock', 'Drum Machine', 'Create'];

/** The grid of prompt inputs. */
@customElement('prompt-dj-midi')
export class PromptDjMidi extends LitElement {
  static styles = css`
    :host {
      height: 100%;
      display: flex;
      flex-direction: column;
      justify-content: flex-start;
      align-items: center;
      box-sizing: border-box;
      position: relative;
      padding: 2vmin 0;
    }
    #background {
      will-change: background-image;
      position: absolute;
      height: 100%;
      width: 100%;
      z-index: -1;
      background: #111;
    }
    #header {
      width: 95vmin;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 2vmin;
      margin-top: 1vmin;
      margin-bottom: 3vmin;
    }
    #controls-row {
      display: flex;
      align-items: flex-start;
      justify-content: center;
      gap: 3vmin;
      width: 100%;
    }
    .control-group {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 0.5vmin;
    }
    .control-label {
      color: #00F5FF;
      font-weight: 800;
      font-size: 1.3vmin;
      text-transform: uppercase;
      letter-spacing: 0.2em;
      text-shadow: 0 0 10px #00F5FF;
      margin-bottom: 2px;
      white-space: nowrap;
    }
    .slider {
      width: 12vmin;
      accent-color: #FFD700;
      cursor: pointer;
    }
    .styled-select {
      background: #222;
      color: #FFD700;
      border: 2px solid #FFD700;
      border-radius: 4px;
      font-family: inherit;
      font-weight: 600;
      padding: 4px 6px;
      cursor: pointer;
      font-size: 1.5vmin;
      outline: none;
      box-shadow: 0 0 5px rgba(255, 215, 0, 0.3);
    }
    .styled-select:hover {
      background: #333;
    }
    #grid {
      width: 80vmin;
      height: 55vmin;
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 2.5vmin;
      z-index: 1;
    }
    prompt-controller {
      width: 100%;
    }
    play-pause-button {
      position: relative;
      width: 14vmin;
      margin-top: 8vmin;
      transition: transform 0.3s ease;
      z-index: 10;
      flex-shrink: 0;
    }
    play-pause-button:hover {
      transform: scale(1.05);
    }
    #buttons {
      position: absolute;
      top: 0;
      left: 0;
      padding: 10px;
      display: flex;
      gap: 10px;
      z-index: 20;
    }
    .top-button {
      font: inherit;
      font-weight: 600;
      cursor: pointer;
      color: #fff;
      background: #0002;
      -webkit-font-smoothing: antialiased;
      border: 1.5px solid #fff;
      border-radius: 4px;
      user-select: none;
      padding: 3px 6px;
    }
    .top-button.active {
      background-color: #fff;
      color: #000;
    }
    #midi-select {
      font: inherit;
      padding: 5px;
      background: #fff;
      color: #000;
      border-radius: 4px;
      border: none;
      outline: none;
      cursor: pointer;
    }
  `;

  @state() private prompts: Map<string, Prompt>;
  private midiDispatcher: MidiDispatcher;

  @property({ type: Boolean }) private showMidi = false;
  @property({ type: String }) public playbackState: PlaybackState = 'stopped';
  
  @state() public audioLevel = 0;
  @state() private midiInputIds: string[] = [];
  @state() private activeMidiInputId: string | null = null;
  @state() private tempo = 90;
  @state() private selectedKey = 'C Minor';
  @state() private selectedStyle = 'Hip Hop';
  @state() private reverbAmount = 0;
  @state() private echoAmount = 0;
  @state() private filterAmount = 1;

  @property({ type: Object })
  private filteredPrompts = new Set<string>();

  constructor(initialPrompts: Map<string, Prompt>) {
    super();
    this.prompts = initialPrompts;
    this.midiDispatcher = new MidiDispatcher();
  }

  public updatePrompts(newPrompts: Map<string, Prompt>) {
    this.prompts = newPrompts;
    (this as any).requestUpdate();
  }

  public getPrompts() {
    return this.prompts;
  }

  private handlePromptChanged(e: CustomEvent<Prompt>) {
    const { promptId, text, weight, cc } = e.detail;
    const prompt = this.prompts.get(promptId);

    if (!prompt) {
      console.error('prompt not found', promptId);
      return;
    }

    prompt.text = text;
    prompt.weight = weight;
    prompt.cc = cc;

    const newPrompts = new Map(this.prompts);
    newPrompts.set(promptId, prompt);

    this.prompts = newPrompts;
    (this as any).requestUpdate();

    (this as any).dispatchEvent(
      new CustomEvent('prompts-changed', { detail: this.prompts }),
    );
  }

  private handleTempoInput(e: Event) {
    const target = e.target as HTMLInputElement;
    this.tempo = parseInt(target.value);
    (this as any).dispatchEvent(new CustomEvent('tempo-changed', { detail: this.tempo }));
  }

  private handleKeyChange(e: Event) {
    const target = e.target as HTMLSelectElement;
    this.selectedKey = target.value;
    (this as any).dispatchEvent(new CustomEvent('key-changed', { detail: this.selectedKey }));
  }

  private handleStyleChange(e: Event) {
    const target = e.target as HTMLSelectElement;
    this.selectedStyle = target.value;
    (this as any).dispatchEvent(new CustomEvent('style-changed', { detail: this.selectedStyle }));
  }

  private handleReverbInput(e: Event) {
    const target = e.target as HTMLInputElement;
    this.reverbAmount = parseFloat(target.value);
    (this as any).dispatchEvent(new CustomEvent('reverb-changed', { detail: this.reverbAmount }));
  }

  private handleEchoInput(e: Event) {
    const target = e.target as HTMLInputElement;
    this.echoAmount = parseFloat(target.value);
    (this as any).dispatchEvent(new CustomEvent('echo-changed', { detail: this.echoAmount }));
  }

  private handleFilterInput(e: Event) {
    const target = e.target as HTMLInputElement;
    this.filterAmount = parseFloat(target.value);
    (this as any).dispatchEvent(new CustomEvent('filter-changed', { detail: this.filterAmount }));
  }

  /** Generates radial gradients for each prompt based on weight and color. */
  private readonly makeBackground = throttle(
    () => {
      const clamp01 = (v: number) => Math.min(Math.max(v, 0), 1);
      const MAX_WEIGHT = 0.5;
      const MAX_ALPHA = 0.6;
      const bg: string[] = [];

      [...this.prompts.values()].forEach((p, i) => {
        const alphaPct = clamp01(p.weight / MAX_WEIGHT) * MAX_ALPHA;
        const alpha = Math.round(alphaPct * 0xff)
          .toString(16)
          .padStart(2, '0');

        const stop = p.weight / 2;
        const x = (i % 4) / 3;
        const y = Math.floor(i / 4) / 3;
        const s = `radial-gradient(circle at ${x * 100}% ${y * 100}%, ${p.color}${alpha} 0px, ${p.color}00 ${stop * 100}%)`;

        bg.push(s);
      });

      return bg.join(', ');
    },
    30,
  );

  private toggleShowMidi() {
    return this.setShowMidi(!this.showMidi);
  }

  public async setShowMidi(show: boolean) {
    this.showMidi = show;
    if (!this.showMidi) return;
    try {
      const inputIds = await this.midiDispatcher.getMidiAccess();
      this.midiInputIds = inputIds;
      this.activeMidiInputId = this.midiDispatcher.activeMidiInputId;
    } catch (e: any) {
      this.showMidi = false;
      (this as any).dispatchEvent(new CustomEvent('error', {detail: e.message}));
    }
  }

  private handleMidiInputChange(event: Event) {
    const selectElement = event.target as HTMLSelectElement;
    const newMidiId = selectElement.value;
    this.activeMidiInputId = newMidiId;
    this.midiDispatcher.activeMidiInputId = newMidiId;
  }

  private playPause() {
    (this as any).dispatchEvent(new CustomEvent('play-pause'));
  }

  public addFilteredPrompt(prompt: string) {
    this.filteredPrompts = new Set([...this.filteredPrompts, prompt]);
  }

  render() {
    const bg = styleMap({
      backgroundImage: this.makeBackground(),
    });
    return html`<div id="background" style=${bg}></div>
      <div id="buttons">
        <button
          @click=${this.toggleShowMidi}
          class=${this.showMidi ? 'top-button active' : 'top-button'}
          >MIDI</button
        >
        <select
          id="midi-select"
          @change=${this.handleMidiInputChange}
          .value=${this.activeMidiInputId || ''}
          style=${this.showMidi ? '' : 'visibility: hidden'}>
          ${this.midiInputIds.length > 0
        ? this.midiInputIds.map(
          (id) =>
            html`<option value=${id}>
                    ${this.midiDispatcher.getDeviceName(id)}
                  </option>`,
        )
        : html`<option value="">No devices found</option>`}
        </select>
      </div>
      
      <div id="header">
        <div id="controls-row">
          <div class="control-group">
            <div class="control-label">Style</div>
            <select class="styled-select" @change=${this.handleStyleChange}>
              ${STYLE_OPTIONS.map(s => html`<option value=${s} ?selected=${this.selectedStyle === s}>${s}</option>`)}
            </select>
          </div>

          <div class="control-group">
            <div id="tempo-label" class="control-label">${this.tempo} BPM</div>
            <input 
              class="slider"
              type="range" 
              min="70" 
              max="160" 
              .value=${this.tempo.toString()} 
              @input=${this.handleTempoInput} 
            />
          </div>

          <div class="control-group">
            <div class="control-label">Key</div>
            <select class="styled-select" @change=${this.handleKeyChange}>
              ${KEY_OPTIONS.map(k => html`<option value=${k} ?selected=${this.selectedKey === k}>${k}</option>`)}
            </select>
          </div>

          <div class="control-group">
            <div class="control-label">Reverb</div>
            <input 
              class="slider"
              type="range" 
              min="0" 
              max="1" 
              step="0.01"
              .value=${this.reverbAmount.toString()} 
              @input=${this.handleReverbInput} 
            />
          </div>

          <div class="control-group">
            <div class="control-label">Echo</div>
            <input 
              class="slider"
              type="range" 
              min="0" 
              max="1" 
              step="0.01"
              .value=${this.echoAmount.toString()} 
              @input=${this.handleEchoInput} 
            />
          </div>

          <div class="control-group">
            <div class="control-label">Filter</div>
            <input 
              class="slider"
              type="range" 
              min="0" 
              max="1" 
              step="0.01"
              .value=${this.filterAmount.toString()} 
              @input=${this.handleFilterInput} 
            />
          </div>
        </div>
      </div>

      <div id="grid">${this.renderPrompts()}</div>
      <play-pause-button .playbackState=${this.playbackState} @click=${this.playPause}></play-pause-button>`;
  }

  private renderPrompts() {
    return [...this.prompts.values()].map((prompt) => {
      return html`<prompt-controller
        promptId=${prompt.promptId}
        ?filtered=${this.filteredPrompts.has(prompt.text)}
        cc=${prompt.cc}
        text=${prompt.text}
        weight=${prompt.weight}
        color=${prompt.color}
        .midiDispatcher=${this.midiDispatcher}
        .showCC=${this.showMidi}
        audioLevel=${this.audioLevel}
        @prompt-changed=${this.handlePromptChanged}>
      </prompt-controller>`;
    });
  }
}
