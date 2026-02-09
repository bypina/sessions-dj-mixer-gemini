import React, { useEffect } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  Easing,
} from 'react-native-reanimated';
import HeaderWaveform from './HeaderWaveform';
import { PlaybackState } from '../types';

const TITLE_HEIGHT = 50;

interface HeaderSessionOrWaveformProps {
  playbackState: PlaybackState;
  bars: number[];
}

export default function HeaderSessionOrWaveform({ playbackState, bars }: HeaderSessionOrWaveformProps) {
  const isPlaying = playbackState === 'playing' || playbackState === 'loading';
  const opacity = useSharedValue(isPlaying ? 0 : 1);
  const scale = useSharedValue(isPlaying ? 0.85 : 1);

  useEffect(() => {
    if (isPlaying) {
      opacity.value = 0;
      scale.value = 0.85;
      opacity.value = withTiming(1, {
        duration: 320,
        easing: Easing.out(Easing.cubic),
      });
      scale.value = withTiming(1, {
        duration: 320,
        easing: Easing.out(Easing.cubic),
      });
    } else {
      opacity.value = withTiming(1, { duration: 200 });
      scale.value = 1;
    }
  }, [isPlaying]);

  const waveformAnimatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ scale: scale.value }],
  }));

  return (
    <View style={styles.container}>
      {!isPlaying && (
        <Text style={styles.title}>sessions.</Text>
      )}
      {isPlaying && (
        <Animated.View style={[styles.waveformWrap, waveformAnimatedStyle]}>
          <HeaderWaveform bars={bars} playbackState={playbackState} />
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: 100,
    height: TITLE_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  waveformWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
