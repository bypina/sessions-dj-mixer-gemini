import React, { useEffect, useRef } from 'react';
import { Platform, AppState } from 'react-native';
import { Audio, InterruptionModeIOS, InterruptionModeAndroid } from 'expo-av';
import { PlaybackState } from '../types';

// Remote-control silent track disabled: creating it caused AVFoundation -11800 on device
// and could crash the app. Audio session is still configured for background playback.
// Control Center may not show play/pause when no audio is playing.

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
  const isInitializedRef = useRef(false);

  useEffect(() => {
    let isMounted = true;
    let timeoutId: ReturnType<typeof setTimeout>;

    const setupAudioSession = async () => {
      try {
        // Defer audio session setup on device to avoid crash at startup (AVFoundation -11800 etc.)
        await Audio.setAudioModeAsync({
          playsInSilentModeIOS: true,
          staysActiveInBackground: true,
          shouldDuckAndroid: false,
          playThroughEarpieceAndroid: false,
          interruptionModeIOS: InterruptionModeIOS.DoNotMix,
          interruptionModeAndroid: InterruptionModeAndroid.DoNotMix,
        });
      } catch (error) {
        if (__DEV__) console.error('Failed to set up audio session:', error);
      }
    };

    // Run after a short delay so we don't touch AVFoundation in the same tick as mount (device crash fix)
    timeoutId = setTimeout(() => {
      if (isMounted) setupAudioSession();
    }, 800);

    return () => {
      isMounted = false;
      clearTimeout(timeoutId);
      if (soundRef.current) {
        soundRef.current.unloadAsync().catch(() => {});
        soundRef.current = null;
        isInitializedRef.current = false;
      }
    };
  }, []);

  // No silent track to sync; kept for any future re-enable of remote-control track
  useEffect(() => {
    if (Platform.OS === 'ios' && soundRef.current && isInitializedRef.current) {
      if (playbackState === 'playing' || playbackState === 'loading') {
        soundRef.current.playAsync().catch(() => {});
      } else if (playbackState === 'stopped') {
        soundRef.current.pauseAsync().catch(() => {});
      }
    }
  }, [playbackState]);

  // Ensure audio session stays active when app goes to background
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextAppState) => {
      if (nextAppState === 'background' && playbackState === 'playing') {
        Audio.setAudioModeAsync({
          playsInSilentModeIOS: true,
          staysActiveInBackground: true,
          shouldDuckAndroid: false,
          playThroughEarpieceAndroid: false,
          interruptionModeIOS: InterruptionModeIOS.DoNotMix,
          interruptionModeAndroid: InterruptionModeAndroid.DoNotMix,
        }).catch(() => {});
      }
    });

    return () => {
      subscription.remove();
    };
  }, [playbackState]);

  return null; // This component doesn't render anything
}
