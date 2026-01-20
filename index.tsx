
/**
 * @fileoverview Control real time music with a MIDI controller
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { PlaybackState, Prompt } from './types';
import { GoogleGenAI, LiveMusicFilteredPrompt } from '@google/genai';
import { PromptDjMidi } from './components/PromptDjMidi';
import { ToastMessage } from './components/ToastMessage';
import { LiveMusicHelper } from './utils/LiveMusicHelper';
import { AudioAnalyser } from './utils/AudioAnalyser';

// Initialize the Gemini API client according to instructions
const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
// Use recommended model for real-time audio tasks
const model = 'gemini-2.5-flash-native-audio-preview-12-2025';

function main() {
  let currentStyle = 'Hip Hop';
  const initialPrompts = buildPromptsForStyle(currentStyle);

  // Cast to any to resolve TypeScript issues with DOM inheritance
  const pdjMidi = new PromptDjMidi(initialPrompts) as any;
  document.body.appendChild(pdjMidi);

  // Cast to any to resolve TypeScript issues with DOM inheritance
  const toastMessage = new ToastMessage() as any;
  document.body.appendChild(toastMessage);

  const liveMusicHelper = new LiveMusicHelper(ai, model);
  liveMusicHelper.setWeightedPrompts(initialPrompts);

  const audioAnalyser = new AudioAnalyser(liveMusicHelper.audioContext);
  liveMusicHelper.extraDestination = audioAnalyser.node;

  pdjMidi.addEventListener('prompts-changed', ((e: Event) => {
    const customEvent = e as CustomEvent<Map<string, Prompt>>;
    const prompts = customEvent.detail;
    liveMusicHelper.setWeightedPrompts(prompts);
  }));

  pdjMidi.addEventListener('tempo-changed', ((e: Event) => {
    const customEvent = e as CustomEvent<number>;
    liveMusicHelper.setTempo(customEvent.detail);
  }));

  pdjMidi.addEventListener('key-changed', ((e: Event) => {
    const customEvent = e as CustomEvent<string>;
    liveMusicHelper.setKey(customEvent.detail);
  }));

  pdjMidi.addEventListener('style-changed', ((e: Event) => {
    const customEvent = e as CustomEvent<string>;
    currentStyle = customEvent.detail;
    const newPrompts = buildPromptsForStyle(currentStyle);
    pdjMidi.updatePrompts(newPrompts);
    liveMusicHelper.setGenre(currentStyle); // Helper uses genre internally, we map style to it
    liveMusicHelper.setWeightedPrompts(newPrompts);
  }));

  pdjMidi.addEventListener('reverb-changed', ((e: Event) => {
    const customEvent = e as CustomEvent<number>;
    liveMusicHelper.setReverb(customEvent.detail);
  }));

  pdjMidi.addEventListener('echo-changed', ((e: Event) => {
    const customEvent = e as CustomEvent<number>;
    liveMusicHelper.setEcho(customEvent.detail);
  }));

  pdjMidi.addEventListener('filter-changed', ((e: Event) => {
    const customEvent = e as CustomEvent<number>;
    liveMusicHelper.setFilter(customEvent.detail);
  }));

  pdjMidi.addEventListener('play-pause', () => {
    liveMusicHelper.playPause();
  });

  liveMusicHelper.addEventListener('playback-state-changed', ((e: Event) => {
    const customEvent = e as CustomEvent<PlaybackState>;
    const playbackState = customEvent.detail;
    pdjMidi.playbackState = playbackState;
    playbackState === 'playing' ? audioAnalyser.start() : audioAnalyser.stop();
  }));

  liveMusicHelper.addEventListener('filtered-prompt', ((e: Event) => {
    const customEvent = e as CustomEvent<LiveMusicFilteredPrompt>;
    const filteredPrompt = customEvent.detail;
    toastMessage.show(filteredPrompt.filteredReason!)
    pdjMidi.addFilteredPrompt(filteredPrompt.text!);
  }));

  const errorToast = ((e: Event) => {
    const customEvent = e as CustomEvent<string>;
    const error = customEvent.detail;
    toastMessage.show(error);
  });

  liveMusicHelper.addEventListener('error', errorToast);
  pdjMidi.addEventListener('error', errorToast);

  audioAnalyser.addEventListener('audio-level-changed', ((e: Event) => {
    const customEvent = e as CustomEvent<number>;
    const level = customEvent.detail;
    pdjMidi.audioLevel = level;
  }));

}

const STYLE_PROMPTS: Record<string, {color: string, text: string}[]> = {
  'Hip Hop': [
    { color: '#FFD700', text: '90s Boom Bap' },
    { color: '#8000FF', text: 'Hard Trap' },
    { color: '#00F5FF', text: 'UK Drill' },
    { color: '#FF2E63', text: 'Phonk' },
    { color: '#FFD700', text: 'Jazz Hop' },
    { color: '#8000FF', text: 'Cloud Rap' },
    { color: '#00F5FF', text: 'Lo-Fi Chill' },
    { color: '#FF2E63', text: 'West Coast G-Funk' },
    { color: '#FFD700', text: '808 Sub Bass' },
    { color: '#8000FF', text: 'Chopped Soul' },
    { color: '#00F5FF', text: 'Vinyl Crackle' },
    { color: '#FF2E63', text: 'Gritty Grime' },
    { color: '#FFD700', text: 'Orchestral Trap' },
    { color: '#8000FF', text: 'Dark Ambient' },
    { color: '#00F5FF', text: 'Southern Bounce' },
    { color: '#FFFFFF', text: 'Custom Style' },
  ],
  'EDM': [
    { color: '#00FF00', text: 'Tech House' },
    { color: '#FF00FF', text: 'Heavy Dubstep' },
    { color: '#00FFFF', text: 'Progressive Trance' },
    { color: '#FFFF00', text: 'Drum and Bass' },
    { color: '#00FF00', text: 'Techno Pulse' },
    { color: '#FF00FF', text: 'Acid Bassline' },
    { color: '#00FFFF', text: 'Synthwave' },
    { color: '#FFFF00', text: 'Hardstyle Kick' },
    { color: '#00FF00', text: 'Tropical House' },
    { color: '#FF00FF', text: 'Future Bass' },
    { color: '#00FFFF', text: 'Ambient Chill' },
    { color: '#FFFF00', text: 'Glitch Hop' },
    { color: '#00FF00', text: 'Eurodance' },
    { color: '#FF00FF', text: 'Psytrance' },
    { color: '#00FFFF', text: 'Deep House' },
    { color: '#FFFFFF', text: 'Custom Style' },
  ],
  'Rock': [
    { color: '#FF4500', text: 'Classic Rock' },
    { color: '#B22222', text: 'Heavy Metal' },
    { color: '#FFD700', text: 'Blues Rock' },
    { color: '#808080', text: 'Grunge' },
    { color: '#FF4500', text: 'Punk Rock' },
    { color: '#B22222', text: 'Alternative' },
    { color: '#FFD700', text: 'Psychedelic' },
    { color: '#808080', text: 'Indie Rock' },
    { color: '#FF4500', text: 'Distorted Guitar' },
    { color: '#B22222', text: 'Double Kick' },
    { color: '#FFD700', text: 'Funky Bass' },
    { color: '#808080', text: 'Clean Electric' },
    { color: '#FF4500', text: 'Garage Rock' },
    { color: '#B22222', text: 'Thrash' },
    { color: '#FFD700', text: 'Hard Rock' },
    { color: '#FFFFFF', text: 'Custom Style' },
  ],
  'Drum Machine': [
    { color: '#FF3D00', text: 'Deep Punchy Kick' },
    { color: '#FFD600', text: 'Crispy Snare' },
    { color: '#00E676', text: 'Tight Closed Hats' },
    { color: '#00B0FF', text: 'Sizzling Open Hats' },
    { color: '#FFEA00', text: 'Analog Cowbell' },
    { color: '#D500F9', text: 'Layered Hand Claps' },
    { color: '#FF1744', text: 'Metallic Rimshot' },
    { color: '#00E5FF', text: 'Fast Shaker' },
    { color: '#C6FF00', text: 'Bright Tambourine' },
    { color: '#3D5AFE', text: 'Hollow Woodblock' },
    { color: '#FFAB00', text: 'Impact Crash' },
    { color: '#64DD17', text: 'Deep Tom Toms' },
    { color: '#2979FF', text: 'Pingy Ride Cymbal' },
    { color: '#F50057', text: 'Complex Percussion Loop' },
    { color: '#1DE9B6', text: 'Sustained Sub Bass Kick' },
    { color: '#FFFFFF', text: 'Custom Style' },
  ],
  'Create': Array(16).fill(null).map((_, i) => ({
    color: '#00F5FF',
    text: 'Add prompt...'
  }))
};

function buildPromptsForStyle(style: string) {
  const styleSet = STYLE_PROMPTS[style] || STYLE_PROMPTS['Hip Hop'];
  
  // Pick 3 random prompts to start at weight = 1 (if they are valid prompts)
  const pool = styleSet.slice(0, 15);
  const startOn = [...pool]
    .filter(p => p.text !== 'Add prompt...')
    .sort(() => Math.random() - 0.5)
    .slice(0, 3);

  const prompts = new Map<string, Prompt>();

  for (let i = 0; i < styleSet.length; i++) {
    const promptId = `prompt-${i}`;
    const prompt = styleSet[i];
    const { text, color } = prompt;
    prompts.set(promptId, {
      promptId,
      text,
      weight: startOn.includes(prompt) ? 1 : 0,
      cc: i,
      color,
    });
  }

  return prompts;
}

main();
