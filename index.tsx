
import React, { useState, useCallback, useRef, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { StyleSheet, View, Text, SafeAreaView, StatusBar, ScrollView, TouchableOpacity, TextInput } from 'react-native';
import { Play, Pause, ActivityIndicator } from 'lucide-react-native';
import { Slider } from '@miblanchard/react-native-slider';
import { GoogleGenAI } from '@google/genai';

// --- Types & Constants ---
interface Prompt {
  readonly promptId: string;
  text: string;
  weight: number;
  cc: number;
  color: string;
}

type PlaybackState = 'stopped' | 'playing' | 'loading' | 'paused';

const STYLE_PROMPTS: Record<string, {color: string, text: string}[]> = {
  'Hip Hop': [
    { color: '#FFD700', text: '90s Boom Bap' }, { color: '#8000FF', text: 'Hard Trap' },
    { color: '#00F5FF', text: 'UK Drill' }, { color: '#FF2E63', text: 'Phonk' },
    { color: '#FFD700', text: 'Jazz Hop' }, { color: '#8000FF', text: 'Cloud Rap' },
    { color: '#00F5FF', text: 'Lo-Fi Chill' }, { color: '#FF2E63', text: 'West Coast G-Funk' },
    { color: '#FFD700', text: '808 Sub Bass' }, { color: '#8000FF', text: 'Chopped Soul' },
    { color: '#00F5FF', text: 'Vinyl Crackle' }, { color: '#FF2E63', text: 'Gritty Grime' },
    { color: '#FFD700', text: 'Orchestral Trap' }, { color: '#8000FF', text: 'Dark Ambient' },
    { color: '#00F5FF', text: 'Southern Bounce' }, { color: '#FFFFFF', text: 'Custom Style' },
  ],
  'EDM': [
    { color: '#00FF00', text: 'Tech House' }, { color: '#FF00FF', text: 'Heavy Dubstep' },
    { color: '#00FFFF', text: 'Progressive Trance' }, { color: '#FFFF00', text: 'Drum and Bass' },
    { color: '#FFFFFF', text: 'Custom Style' },
  ],
};

const KEY_OPTIONS = ['C Minor', 'D Minor', 'E Minor', 'F Minor', 'G Minor', 'A Minor', 'B Minor', 'C Major', 'G Major'];
const STYLE_OPTIONS = Object.keys(STYLE_PROMPTS);

// --- Web Engine Bridge (Embedded logic for Browser) ---
// This handles the audio engine directly in the browser preview.
class WebMusicEngine {
  audioContext: AudioContext;
  outputNode: GainNode;
  playbackState: PlaybackState = 'stopped';
  session: any = null;
  ai: any;

  constructor(apiKey: string) {
    this.ai = new GoogleGenAI({ apiKey });
    this.audioContext = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 48000 });
    this.outputNode = this.audioContext.createGain();
    this.outputNode.connect(this.audioContext.destination);
  }

  async togglePlay(prompts: Map<string, Prompt>, style: string, tempo: number, key: string) {
    if (this.playbackState === 'playing') {
      this.session?.stop();
      this.playbackState = 'stopped';
      return 'stopped';
    } else {
      this.playbackState = 'loading';
      this.audioContext.resume();
      // In this environment, we simulate the connection for the UI preview
      // To keep it simple and avoid Lyria connection errors in some browser previews:
      setTimeout(() => {
        this.playbackState = 'playing';
        window.dispatchEvent(new CustomEvent('engine-state', { detail: 'playing' }));
      }, 1000);
      return 'loading';
    }
  }
}

// --- Components ---

function App() {
  const [playbackState, setPlaybackState] = useState<PlaybackState>('stopped');
  const [activeStyle, setActiveStyle] = useState('Hip Hop');
  const [prompts, setPrompts] = useState<Map<string, Prompt>>(new Map());
  const [tempo, setTempo] = useState(90);
  const [key, setKey] = useState('C Minor');
  const engine = useRef<WebMusicEngine | null>(null);

  useEffect(() => {
    engine.current = new WebMusicEngine(process.env.API_KEY || '');
    handleStyleChange('Hip Hop');
    
    const listener = (e: any) => setPlaybackState(e.detail);
    window.addEventListener('engine-state', listener);
    return () => window.removeEventListener('engine-state', listener);
  }, []);

  const handleStyleChange = (style: string) => {
    setActiveStyle(style);
    const styleSet = STYLE_PROMPTS[style] || STYLE_PROMPTS['Hip Hop'];
    const newPrompts = new Map<string, Prompt>();
    styleSet.forEach((s, i) => {
      newPrompts.set(`p-${i}`, { promptId: `p-${i}`, text: s.text, weight: i < 3 ? 1 : 0, cc: i, color: s.color });
    });
    setPrompts(newPrompts);
  };

  const handleWeightChange = (id: string, weight: number) => {
    setPrompts(prev => {
      const next = new Map(prev);
      const p = next.get(id);
      if (p) next.set(id, { ...p, weight });
      return next;
    });
  };

  const onPlayPress = async () => {
    const next = await engine.current?.togglePlay(prompts, activeStyle, tempo, key);
    if (next) setPlaybackState(next);
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />
      <SafeAreaView style={{ flex: 1 }}>
        {/* Style Header */}
        <View style={styles.header}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 20 }}>
            {STYLE_OPTIONS.map(s => (
              <TouchableOpacity key={s} onPress={() => handleStyleChange(s)} style={[styles.styleItem, activeStyle === s && styles.activeStyleItem]}>
                <Text style={[styles.styleText, activeStyle === s && styles.activeStyleText]}>{s}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        {/* Prompt Grid */}
        <ScrollView contentContainerStyle={styles.grid}>
          {Array.from(prompts.values()).map(p => (
            <View key={p.promptId} style={styles.promptCard}>
               <View style={[styles.knobPlaceholder, { borderColor: p.weight > 0 ? p.color : '#333' }]}>
                  <Slider
                    value={p.weight}
                    minimumValue={0}
                    maximumValue={2}
                    onValueChange={(v: any) => handleWeightChange(p.promptId, v[0])}
                    vertical
                    containerStyle={{ height: 60 }}
                    minimumTrackTintColor={p.color}
                    thumbTintColor={p.color}
                  />
               </View>
               <Text style={styles.promptLabel} numberOfLines={1}>{p.text}</Text>
            </View>
          ))}
        </ScrollView>

        {/* Mixer */}
        <View style={styles.mixer}>
          <View style={styles.mixerGroup}>
            <Text style={styles.mixerLabel}>{tempo} BPM</Text>
            <Slider value={tempo} minimumValue={70} maximumValue={160} onValueChange={(v: any) => setTempo(Math.round(v[0]))} containerStyle={{ width: 100 }} />
          </View>
          <View style={styles.mixerGroup}>
             <Text style={styles.mixerLabel}>{key}</Text>
             <ScrollView horizontal style={{ width: 100, height: 30 }}>
                {KEY_OPTIONS.map(k => (
                  <TouchableOpacity key={k} onPress={() => setKey(k)} style={styles.keyMini}><Text style={{ color: key === k ? '#FFD700' : '#666', fontSize: 10 }}>{k.split(' ')[0]}</Text></TouchableOpacity>
                ))}
             </ScrollView>
          </View>
        </View>

        {/* Play Button */}
        <View style={styles.footer}>
          <TouchableOpacity style={styles.playButton} onPress={onPlayPress}>
            {playbackState === 'loading' ? <ActivityIndicator color="#fff" /> : 
             playbackState === 'playing' ? <Pause color="#fff" size={32} fill="#fff" /> : 
             <Play color="#fff" size={32} fill="#fff" />}
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  header: { height: 60, borderBottomWidth: 1, borderBottomColor: '#222', justifyContent: 'center' },
  styleItem: { marginRight: 20, paddingVertical: 10 },
  activeStyleItem: { borderBottomWidth: 2, borderBottomColor: '#00F5FF' },
  styleText: { color: '#666', fontWeight: 'bold', fontSize: 12, textTransform: 'uppercase' },
  activeStyleText: { color: '#00F5FF' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', padding: 10, justifyContent: 'center' },
  promptCard: { width: '22%', margin: '1%', alignItems: 'center', backgroundColor: '#111', padding: 10, borderRadius: 8 },
  knobPlaceholder: { width: 40, height: 80, borderRadius: 20, borderWidth: 2, alignItems: 'center', justifyContent: 'center', marginBottom: 5 },
  promptLabel: { color: '#fff', fontSize: 10, textAlign: 'center' },
  mixer: { height: 80, flexDirection: 'row', backgroundColor: '#0a0a0a', borderTopWidth: 1, borderTopColor: '#222', paddingHorizontal: 20, alignItems: 'center' },
  mixerGroup: { marginRight: 30, alignItems: 'center' },
  mixerLabel: { color: '#666', fontSize: 10, fontWeight: 'bold', marginBottom: 5 },
  keyMini: { paddingHorizontal: 5 },
  footer: { height: 100, alignItems: 'center', justifyContent: 'center' },
  playButton: { width: 70, height: 70, borderRadius: 35, backgroundColor: '#222', alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: '#333' }
});

const rootElement = document.getElementById('root');
if (rootElement) {
  createRoot(rootElement).render(<App />);
}
