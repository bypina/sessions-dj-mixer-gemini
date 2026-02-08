import React, { useState, useCallback, useRef, useEffect } from 'react';
import { StyleSheet, View, SafeAreaView, StatusBar, Dimensions, Image, KeyboardAvoidingView, Platform, ScrollView } from 'react-native';
import * as FileSystem from 'expo-file-system';
import EngineBridge from '../src/EngineBridge';
import StyleHeader from '../src/components/StyleHeader';
import PromptGrid from '../src/components/PromptGrid';
import PlayPauseButton from '../src/components/PlayPauseButton';
import RecordButton from '../src/components/RecordButton';
import RecordingsModal from '../src/components/RecordingsModal';
import AmbientBackground from '../src/components/AmbientBackground';
import ControlMixer from '../src/components/ControlMixer';
import ToastMessage from '../src/components/ToastMessage';
import TempoTicker from '../src/components/TempoTicker';
import BackgroundAudioManager from '../src/components/BackgroundAudioManager';
import { Prompt, PlaybackState } from '../src/types';
import { STYLE_PROMPTS } from '../src/constants';

const { height: SCREEN_HEIGHT } = Dimensions.get('window');

export default function App() {
  const [playbackState, setPlaybackState] = useState<PlaybackState>('stopped');
  const [activeStyle, setActiveStyle] = useState('Hip Hop');
  const [prompts, setPrompts] = useState<Map<string, Prompt>>(new Map());
  const [audioLevel, setAudioLevel] = useState(0);
  const [toast, setToast] = useState<string | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingsModalVisible, setRecordingsModalVisible] = useState(false);

  // Defer WebView + Audio so device isn't hit with both at startup (reduces TestFlight crash risk)
  const [deferredReady, setDeferredReady] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setDeferredReady(true), 600);
    return () => clearTimeout(t);
  }, []);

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

  const handleRecordingComplete = useCallback(async (payload: string | { base64: string; format: string }) => {
    try {
      const dir = FileSystem.documentDirectory;
      if (!dir) return;
      const base64 = typeof payload === 'string' ? payload : payload.base64;
      const format = typeof payload === 'string' ? 'webm' : (payload.format || 'webm');
      const ext = format === 'wav' ? 'wav' : 'webm';
      const filename = `session-${Date.now()}.${ext}`;
      const path = `${dir}${filename}`;
      await FileSystem.writeAsStringAsync(path, base64, { encoding: FileSystem.EncodingType.Base64 });
      setToast(`Recording saved`);
    } catch (e) {
      setToast('Failed to save recording');
    }
  }, []);

  const handleRecordPress = useCallback(() => {
    if (isRecording) {
      engineRef.current?.stopRecording();
    } else {
      engineRef.current?.startRecording();
    }
  }, [isRecording]);

  // Stop recording when playback stops
  useEffect(() => {
    if (playbackState === 'stopped' && isRecording) {
      engineRef.current?.stopRecording();
      setIsRecording(false);
    }
  }, [playbackState, isRecording]);

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />

      <AmbientBackground prompts={prompts} audioLevel={audioLevel} />
      <ToastMessage message={toast} onClear={() => setToast(null)} />
      <RecordingsModal
        visible={recordingsModalVisible}
        onClose={() => setRecordingsModalVisible(false)}
      />

      <KeyboardAvoidingView
        style={styles.mainContainer}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 20}
      >
        <SafeAreaView style={styles.safeAreaTop}>
          <View style={styles.iconContainer}>
            <Image source={require('../assets/icon.png')} style={styles.icon} />
          </View>
          <StyleHeader
            activeStyle={activeStyle}
            onStyleChange={handleStyleChange}
            onRecordingsPress={() => setRecordingsModalVisible(true)}
          />
        </SafeAreaView>

        <ScrollView
          style={styles.contentContainer}
          contentContainerStyle={styles.contentContainerInner}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <PromptGrid prompts={prompts} audioLevel={audioLevel} onPromptChange={handlePromptChange} />
        </ScrollView>

        <View style={styles.bottomControls}>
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

          <SafeAreaView style={styles.footerSafeArea}>
            <View style={styles.footer}>
              <TempoTicker tempo={tempo} playbackState={playbackState} />
              <PlayPauseButton state={playbackState} onPress={() => engineRef.current?.togglePlay()} />
              <RecordButton
                isRecording={isRecording}
                playbackState={playbackState}
                onPress={handleRecordPress}
              />
            </View>
          </SafeAreaView>
        </View>
      </KeyboardAvoidingView>

      {deferredReady && (
        <>
          <EngineBridge
            ref={engineRef}
            apiKey={process.env.EXPO_PUBLIC_API_KEY || ''}
            initialPrompts={prompts}
            onStateChange={setPlaybackState}
            onAudioLevel={setAudioLevel}
            onToast={setToast}
            onRecordingComplete={handleRecordingComplete}
            onRecordingStateChange={setIsRecording}
          />
          <BackgroundAudioManager
            playbackState={playbackState}
            onPlayPause={() => engineRef.current?.togglePlay()}
            activeStyle={activeStyle}
          />
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0e0e11',
  },
  mainContainer: {
    flex: 10,
    position: 'relative',
    height: SCREEN_HEIGHT,
  },
  safeAreaTop: {
    zIndex: 1,
    marginTop: 30,
  },
  iconContainer: {
    alignItems: 'center',
  },
  icon: {
    width: 50,
    height: 50,
    resizeMode: 'contain',
  },
  contentContainer: {
    flex: 1,
  },
  contentContainerInner: {
    padding: 10,
    paddingTop: 0,
    paddingBottom: 220,
    flexGrow: 1,
  },
  bottomControls: {
    position: 'absolute',
    bottom: -50,
    left: 0,
    right: 0,
    width: '100%',
    zIndex: 10,
    backgroundColor: 'transparent',
  },
  footerSafeArea: {
    backgroundColor: 'transparent',
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 5,
    paddingBottom: 20,
    gap: 30,
  }
});
