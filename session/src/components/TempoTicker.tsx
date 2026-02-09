import React, { useEffect } from 'react';
import { StyleSheet, View, Text } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withRepeat,
  withSequence,
  Easing,
  cancelAnimation,
} from 'react-native-reanimated';
import { PlaybackState } from '../types';

interface TempoTickerProps {
  tempo: number;
  playbackState: PlaybackState;
}

export default function TempoTicker({ tempo, playbackState }: TempoTickerProps) {
  const scale = useSharedValue(1);
  const opacity = useSharedValue(0.3);

  // Calculate beat interval in milliseconds
  // BPM = beats per minute, so interval = 60 seconds / BPM * 1000ms
  const beatInterval = (60 / tempo) * 1000;

  useEffect(() => {
    if (playbackState === 'playing') {
      // Reset to start position
      scale.value = 1;
      opacity.value = 0.3;

      // Create pulsing animation that repeats at the tempo interval
      // Each beat cycle = beatInterval milliseconds
      scale.value = withRepeat(
        withSequence(
          withTiming(1.5, {
            duration: beatInterval * 0.15, // Quick pulse up (15% of beat)
            easing: Easing.out(Easing.ease),
          }),
          withTiming(1, {
            duration: beatInterval * 0.85, // Slow return (85% of beat)
            easing: Easing.in(Easing.ease),
          })
        ),
        -1, // Infinite repeat
        false // Don't reverse
      );

      opacity.value = withRepeat(
        withSequence(
          withTiming(1, {
            duration: beatInterval * 0.15,
            easing: Easing.out(Easing.ease),
          }),
          withTiming(0.3, {
            duration: beatInterval * 0.85,
            easing: Easing.in(Easing.ease),
          })
        ),
        -1,
        false
      );

      return () => {
        cancelAnimation(scale);
        cancelAnimation(opacity);
      };
    } else {
      // Reset to default when stopped
      cancelAnimation(scale);
      cancelAnimation(opacity);
      scale.value = withTiming(1, { duration: 200 });
      opacity.value = withTiming(0.3, { duration: 200 });
    }
  }, [tempo, playbackState, beatInterval]);

  const animatedStyle = useAnimatedStyle(() => {
    return {
      transform: [{ scale: scale.value }],
      opacity: opacity.value,
    };
  });

  const isPlaying = playbackState === 'playing';

  return (
    <View style={styles.container}>
      <View style={styles.tickerContainer}>
        <Animated.View style={[styles.beatCircle, animatedStyle]} />
        <View style={[styles.beatCircle, styles.beatCircleStatic]} />
      </View>
      <Text style={[styles.bpmText, !isPlaying && styles.bpmTextInactive]}>
        {Math.round(tempo)} BPM
      </Text>
      <Text style={[styles.beatLabel, !isPlaying && styles.beatLabelHidden]}>
        ● BEAT
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4,
    minHeight: 56,
  },
  tickerContainer: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    overflow: 'hidden',
  },
  beatCircle: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#FFD700',
    position: 'absolute',
    borderWidth: 1.5,
    borderColor: '#FFA500',
  },
  beatCircleStatic: {
    opacity: 0.2,
    transform: [{ scale: 1 }],
  },
  bpmText: {
    color: '#FFD700',
    fontSize: 10,
    fontWeight: 'bold',
    marginTop: 2,
    letterSpacing: 0.5,
  },
  bpmTextInactive: {
    color: '#666',
    opacity: 0.5,
  },
  beatLabel: {
    color: '#FFD700',
    fontSize: 7,
    fontWeight: '600',
    marginTop: 1,
    letterSpacing: 1.5,
    opacity: 0.7,
  },
  beatLabelHidden: {
    opacity: 0,
  },
});
