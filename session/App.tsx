
import React, { useState, useCallback, useRef, useEffect } from 'react';
import { StyleSheet, View, SafeAreaView, StatusBar } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import EngineBridge from './src/EngineBridge';
import StyleHeader from './src/components/StyleHeader';
import PromptGrid from './src/components/PromptGrid';
import PlayPauseButton from './src/components/PlayPauseButton';
import AmbientBackground from './src/components/AmbientBackground';
import ControlMixer from './src/components/ControlMixer';
import ToastMessage from './src/components/ToastMessage';
import { Prompt, PlaybackState } from './src/types';
import { STYLE_PROMPTS } from './src/constants';

export default function App() {
  const [playbackState, setPlaybackState] = useState<PlaybackState>('stopped');
  const [activeStyle, setActiveStyle] = useState('Hip Hop');
  const [prompts, setPrompts] = useState<Map<string, Prompt>>(new Map());
  const [audioLevel, setAudioLevel] = useState(0);
  const [toast, setToast] = useState<string | null>(null);

  // Mixer States
  const [tempo, setTempo] = useState(90);
  const [key, setKey] = useState('C Minor');
  const [reverb, setReverb] = useState(0);
  const [echo, setEcho] = useState(0);
  const [filter, setFilter] = useState(1);

  const engineRef = useRef<any>(null);

  const buildPromptsForStyle = useCallback((style: string) => {
    const styleSet = STYLE_PROMPTS[style] || STYLE_PROMPTS['Hip Hop'];
    const pool = styleSet.slice(0, 15);
    const startOn = [...pool]
      .filter(p => p.text !== 'Add prompt...')
      .sort(() => Math.random() - 0.5)
      .slice(0, 3);

    const newPrompts = new Map<string, Prompt>();
    for (let i = 0; i < styleSet.length; i++) {
      const promptId = `prompt-${i}`;
      const { text, color } = styleSet[i];
      newPrompts.set(promptId, {
        promptId,
        text,
        weight: startOn.some(s => s.text === text) ? 1 : 0,
        cc: i,
        color,
      });
    }
    return newPrompts;
  }, []);

  useEffect(() => {
    const initial = buildPromptsForStyle('Hip Hop');
    setPrompts(initial);
  }, [buildPromptsForStyle]);

  const handleStyleChange = useCallback((style: string) => {
    setActiveStyle(style);
    const newPrompts = buildPromptsForStyle(style);
    setPrompts(newPrompts);
    engineRef.current?.setStyle(style, newPrompts);
  }, [buildPromptsForStyle]);

  const handlePromptChange = useCallback((id: string, weight: number, text?: string) => {
    setPrompts(prev => {
      const next = new Map(prev);
      const p = next.get(id);
      if (p) next.set(id, { ...p, weight, text: text ?? p.text });
      return next;
    });
    engineRef.current?.updatePrompt(id, weight, text);
  }, []);

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <View style={styles.container}>
        <StatusBar barStyle="light-content" />
        
        <AmbientBackground prompts={prompts} audioLevel={audioLevel} />
        <ToastMessage message={toast} onClear={() => setToast(null)} />

        <SafeAreaView style={{ flex: 1 }}>
          <StyleHeader activeStyle={activeStyle} onStyleChange={handleStyleChange} />

          <View style={styles.content}>
            <PromptGrid prompts={prompts} audioLevel={audioLevel} onPromptChange={handlePromptChange} />
          </View>

          <ControlMixer 
            tempo={tempo} 
            onTempoChange={(v) => { setTempo(v); engineRef.current?.setTempo(v); }}
            selectedKey={key}
            onKeyChange={(k) => { setKey(k); engineRef.current?.setKey(k); }}
            reverb={reverb}
            onReverbChange={(v) => { setReverb(v); engineRef.current?.setReverb(v); }}
            echo={echo}
            onEchoChange={(v) => { setEcho(v); engineRef.current?.setEcho(v); }}
            filter={filter}
            onFilterChange={(v) => { setFilter(v); engineRef.current?.setFilter(v); }}
          />

          <View style={styles.footer}>
            <PlayPauseButton state={playbackState} onPress={() => engineRef.current?.togglePlay()} />
          </View>
        </SafeAreaView>

        <EngineBridge 
          ref={engineRef}
          apiKey={process.env.API_KEY || ''}
          initialPrompts={prompts}
          onStateChange={setPlaybackState}
          onAudioLevel={setAudioLevel}
          onToast={setToast}
        />
      </View>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  content: { flex: 1, padding: 10, justifyContent: 'center' },
  footer: { height: 100, alignItems: 'center', justifyContent: 'center', marginBottom: 20 }
});
