import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { GestureDetector, Gesture } from 'react-native-gesture-handler';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  runOnJS,
} from 'react-native-reanimated';

interface WeightKnobProps {
  value: number;
  color: string;
  audioLevel: number;
  onChange: (val: number) => void;
  disabled?: boolean;
}

const NUM_SEGMENTS = 8;

export default function WeightKnob({ value, color, audioLevel, onChange, disabled }: WeightKnobProps) {
  const sharedValue = useSharedValue(value);
  const context = useSharedValue({ startY: 0, startVal: 0 });
  const containerHeight = useSharedValue(1);

  useEffect(() => {
    sharedValue.value = value;
  }, [value]);

  const panGesture = Gesture.Pan()
    .onStart((e) => {
      'worklet';
      context.value = { startY: e.y, startVal: sharedValue.value };
    })
    .onUpdate((e) => {
      'worklet';
      if (disabled) return;
      const delta = context.value.startY - e.y;
      // Map drag distance to 0–2 range relative to container height
      const sensitivity = 2 / containerHeight.value;
      const newVal = Math.min(2, Math.max(0, context.value.startVal + delta * sensitivity));
      sharedValue.value = newVal;
      runOnJS(onChange)(newVal);
    });

  const tapGesture = Gesture.Tap()
    .onEnd(() => {
      'worklet';
      if (disabled) return;
      const newVal = sharedValue.value > 0 ? 0 : 1;
      sharedValue.value = newVal;
      runOnJS(onChange)(newVal);
    });

  const composedGesture = Gesture.Race(panGesture, tapGesture);

  // Fill height: value 0–2 maps to 0–100%
  const fillStyle = useAnimatedStyle(() => ({
    height: `${Math.min((sharedValue.value / 2) * 100, 100)}%`,
  }));

  return (
    <GestureDetector gesture={composedGesture}>
      <View
        style={styles.container}
        onLayout={(e) => {
          containerHeight.value = e.nativeEvent.layout.height;
        }}
      >
        {/* Segment divider lines */}
        {Array.from({ length: NUM_SEGMENTS - 1 }, (_, i) => (
          <View
            key={i}
            style={[
              styles.segmentLine,
              { top: `${((i + 1) / NUM_SEGMENTS) * 100}%` },
            ]}
          />
        ))}

        {/* Fill from bottom — semi-transparent white */}
        <Animated.View style={[styles.fill, fillStyle]} />
      </View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    width: '100%',
    overflow: 'hidden',
    position: 'relative',
  },
  segmentLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  fill: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
  },
});
