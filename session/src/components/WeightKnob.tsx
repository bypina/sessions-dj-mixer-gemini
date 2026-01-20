
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Canvas, Path, Circle, vec, LinearGradient, RadialGradient, Group, Blur } from '@shopify/react-native-skia';
import { GestureDetector, Gesture } from 'react-native-gesture-handler';
import Animated, { useSharedValue, useDerivedValue, runOnJS } from 'react-native-reanimated';

interface WeightKnobProps {
  value: number;
  color: string;
  audioLevel: number;
  onChange: (val: number) => void;
  disabled?: boolean;
}

const KNOB_SIZE = 80;

export default function WeightKnob({ value, color, audioLevel, onChange, disabled }: WeightKnobProps) {
  const sharedValue = useSharedValue(value);
  const context = useSharedValue({ startY: 0, startVal: 0 });

  // Fix: useAnimatedGestureHandler is deprecated or missing in recent versions of Reanimated.
  // Using modern GestureDetector and Gesture.Pan() instead to handle touch interaction.
  const gesture = Gesture.Pan()
    .onStart((e) => {
      'worklet';
      context.value = { startY: e.y, startVal: sharedValue.value };
    })
    .onUpdate((e) => {
      'worklet';
      if (disabled) return;
      const delta = (context.value.startY - e.y);
      const newVal = Math.min(2, Math.max(0, context.value.startVal + delta * 0.015));
      sharedValue.value = newVal;
      // Fix: runOnJS must be imported as a named export from react-native-reanimated and called directly.
      runOnJS(onChange)(newVal);
    });

  // Fix: useDerivedValue is exported from react-native-reanimated, not @shopify/react-native-skia.
  const haloOpacity = useDerivedValue(() => {
    return Math.min(sharedValue.value / 0.5, 1) * 0.4;
  });

  const haloRadius = useDerivedValue(() => {
    const base = 25 + (sharedValue.value / 2) * 25;
    return base + audioLevel * 10;
  });

  const rotation = useDerivedValue(() => {
    return (-Math.PI * 1.25) + (sharedValue.value / 2) * (Math.PI * 1.5);
  });

  // Calculate arc path manually for better performance in Skia as a derived value.
  const arcPath = useDerivedValue(() => {
    const startAngle = -Math.PI * 1.25;
    const sweep = (sharedValue.value / 2) * (Math.PI * 1.5);
    const endAngle = startAngle + sweep;
    
    const r = 34;
    const cx = 40;
    const cy = 40;
    
    const startX = cx + r * Math.cos(startAngle);
    const startY = cy + r * Math.sin(startAngle);
    const endX = cx + r * Math.cos(endAngle);
    const endY = cy + r * Math.sin(endAngle);
    
    const largeArc = sweep > Math.PI ? 1 : 0;
    return `M ${startX} ${startY} A ${r} ${r} 0 ${largeArc} 1 ${endX} ${endY}`;
  });

  const arcColor = useDerivedValue(() => {
    return sharedValue.value > 0 ? color : '#333';
  });

  const dotColor = useDerivedValue(() => {
    return sharedValue.value > 0 ? '#fff' : '#444';
  });

  const innerGlowOpacity = useDerivedValue(() => {
    return sharedValue.value > 0.1 ? 0.3 : 0;
  });

  return (
    <View style={styles.container}>
      <GestureDetector gesture={gesture}>
        <Animated.View>
          <Canvas style={{ width: KNOB_SIZE, height: KNOB_SIZE }}>
            {/* Pulsing Halo */}
            <Group opacity={haloOpacity}>
              <Circle cx={40} cy={40} r={haloRadius}>
                <RadialGradient c={vec(40, 40)} r={haloRadius} colors={[color, 'transparent']} />
              </Circle>
              <Blur blur={10} />
            </Group>

            {/* Knob Outer Frame */}
            <Circle cx={40} cy={40} r={34} color="#1a1a1a" style="stroke" strokeWidth={2} />
            
            {/* Knob Core */}
            <Circle cx={40} cy={40} r={24}>
              <LinearGradient start={vec(40, 16)} end={vec(40, 64)} colors={['#333', '#000']} />
            </Circle>
            
            {/* Glow inner */}
            <Group opacity={innerGlowOpacity}>
               <Circle cx={40} cy={40} r={20} color={color} />
               <Blur blur={15} />
            </Group>

            {/* Active Arc Progress */}
            <Path
              path={arcPath}
              color={arcColor}
              style="stroke"
              strokeWidth={4}
              strokeCap="round"
            />
            
            {/* Interaction Dot */}
            <Group transform={useDerivedValue(() => [{ rotate: rotation.value }, {translateX: 24}])}>
               <Circle cx={40} cy={40} r={3} color={dotColor} />
            </Group>
          </Canvas>
        </Animated.View>
      </GestureDetector>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: KNOB_SIZE,
    height: KNOB_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
