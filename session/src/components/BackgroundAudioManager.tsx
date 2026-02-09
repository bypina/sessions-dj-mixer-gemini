import React, { useEffect, useRef } from 'react';
import { Platform, AppState } from 'react-native';
import { Audio, InterruptionModeIOS, InterruptionModeAndroid } from 'expo-av';
import * as FileSystem from 'expo-file-system';
import { PlaybackState } from '../types';

/**
 * BackgroundAudioManager — Keeps the iOS audio session alive so WebView
 * music (Lyria) continues playing when the app is in the background.
 *
 * The problem: Music plays through Web Audio API inside a WebView, which
 * iOS doesn't treat as "real" native audio. When the app backgrounds,
 * iOS suspends the WebView and music stops.
 *
 * The fix: Play a silent audio track through expo-av (native AVAudioSession)
 * whenever WebView music is playing. iOS sees active native audio and keeps
 * the app alive in background, which keeps the WebView and Lyria stream running.
 */

const SILENT_WAV_FILENAME = 'bg-silence.wav';

function getSilentWavPath(): string {
  return (FileSystem.cacheDirectory || '') + SILENT_WAV_FILENAME;
}

/**
 * Build a minimal silent WAV file and write it to the cache directory.
 * Only created once — subsequent calls return the cached path.
 */
async function ensureSilentWav(): Promise<string> {
  const path = getSilentWavPath();
  const info = await FileSystem.getInfoAsync(path);
  if (info.exists) return path;

  // Build a 1-second silent WAV: 8kHz, mono, 16-bit PCM
  const sampleRate = 8000;
  const numSamples = sampleRate; // 1 second
  const dataSize = numSamples * 2; // 16-bit = 2 bytes per sample
  const totalSize = 44 + dataSize;

  const buffer = new Uint8Array(totalSize);
  const view = new DataView(buffer.buffer);

  // "RIFF" header
  buffer[0] = 0x52; buffer[1] = 0x49; buffer[2] = 0x46; buffer[3] = 0x46;
  view.setUint32(4, 36 + dataSize, true);
  // "WAVE"
  buffer[8] = 0x57; buffer[9] = 0x41; buffer[10] = 0x56; buffer[11] = 0x45;
  // "fmt " sub-chunk
  buffer[12] = 0x66; buffer[13] = 0x6d; buffer[14] = 0x74; buffer[15] = 0x20;
  view.setUint32(16, 16, true);       // Sub-chunk size
  view.setUint16(20, 1, true);        // PCM format
  view.setUint16(22, 1, true);        // Mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true); // Byte rate
  view.setUint16(32, 2, true);        // Block align
  view.setUint16(34, 16, true);       // Bits per sample
  // "data" sub-chunk
  buffer[36] = 0x64; buffer[37] = 0x61; buffer[38] = 0x74; buffer[39] = 0x61;
  view.setUint32(40, dataSize, true);
  // Audio data stays zero-initialized (silence)

  // Encode to base64 manually (no btoa in React Native)
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  let base64 = '';
  for (let i = 0; i < buffer.length; i += 3) {
    const a = buffer[i];
    const b = i + 1 < buffer.length ? buffer[i + 1] : 0;
    const c = i + 2 < buffer.length ? buffer[i + 2] : 0;
    base64 += chars[a >> 2];
    base64 += chars[((a & 3) << 4) | (b >> 4)];
    base64 += i + 1 < buffer.length ? chars[((b & 0xf) << 2) | (c >> 6)] : '=';
    base64 += i + 2 < buffer.length ? chars[c & 0x3f] : '=';
  }

  await FileSystem.writeAsStringAsync(path, base64, {
    encoding: FileSystem.EncodingType.Base64,
  });

  return path;
}

interface BackgroundAudioManagerProps {
  playbackState: PlaybackState;
  onPlayPause: () => void;
  activeStyle?: string;
}

export default function BackgroundAudioManager({
  playbackState,
  onPlayPause,
  activeStyle = 'Session',
}: BackgroundAudioManagerProps) {
  const soundRef = useRef<Audio.Sound | null>(null);
  const isSettingUp = useRef(false);
  const audioSessionReady = useRef(false);

  // Configure the iOS audio session once on mount (with delay to avoid startup crash)
  useEffect(() => {
    let isMounted = true;

    const setup = async () => {
      try {
        await Audio.setAudioModeAsync({
          playsInSilentModeIOS: true,
          staysActiveInBackground: true,
          shouldDuckAndroid: false,
          playThroughEarpieceAndroid: false,
          interruptionModeIOS: InterruptionModeIOS.DoNotMix,
          interruptionModeAndroid: InterruptionModeAndroid.DoNotMix,
        });
        if (isMounted) {
          audioSessionReady.current = true;
        }
      } catch (error) {
        if (__DEV__) console.error('Audio session setup failed:', error);
      }
    };

    // Delay to avoid AVFoundation crash on cold start
    const t = setTimeout(() => {
      if (isMounted) setup();
    }, 800);

    return () => {
      isMounted = false;
      clearTimeout(t);
    };
  }, []);

  // Start or stop the silent track based on playback state
  useEffect(() => {
    if (Platform.OS !== 'ios') return;

    const startSilentTrack = async () => {
      if (soundRef.current || isSettingUp.current) return;
      if (!audioSessionReady.current) {
        // Audio session not ready yet — retry shortly
        const retryTimeout = setTimeout(startSilentTrack, 500);
        return () => clearTimeout(retryTimeout);
      }

      isSettingUp.current = true;
      try {
        const wavPath = await ensureSilentWav();
        const { sound } = await Audio.Sound.createAsync(
          { uri: wavPath },
          {
            isLooping: true,
            volume: 0.01, // Near-silent — just enough to keep the session alive
            shouldPlay: true,
          }
        );
        soundRef.current = sound;
      } catch (error) {
        if (__DEV__) console.error('Silent track failed:', error);
        // Don't crash the app if this fails — music just won't play in background
      } finally {
        isSettingUp.current = false;
      }
    };

    const stopSilentTrack = async () => {
      if (!soundRef.current) return;
      try {
        await soundRef.current.stopAsync();
        await soundRef.current.unloadAsync();
      } catch (_) {
        // Ignore cleanup errors
      }
      soundRef.current = null;
    };

    if (playbackState === 'playing' || playbackState === 'loading') {
      startSilentTrack();
    } else {
      stopSilentTrack();
    }

    return () => {
      // Don't stop on effect cleanup caused by re-render — only stop when state changes to stopped
    };
  }, [playbackState]);

  // Re-assert audio session when app goes to background while playing
  useEffect(() => {
    const subscription = AppState.addEventListener('change', async (nextAppState) => {
      if (nextAppState === 'background' && playbackState === 'playing') {
        try {
          await Audio.setAudioModeAsync({
            playsInSilentModeIOS: true,
            staysActiveInBackground: true,
            shouldDuckAndroid: false,
            playThroughEarpieceAndroid: false,
            interruptionModeIOS: InterruptionModeIOS.DoNotMix,
            interruptionModeAndroid: InterruptionModeAndroid.DoNotMix,
          });
        } catch (_) {}
      }
    });

    return () => {
      subscription.remove();
    };
  }, [playbackState]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (soundRef.current) {
        soundRef.current.unloadAsync().catch(() => {});
        soundRef.current = null;
      }
    };
  }, []);

  return null;
}
