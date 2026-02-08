import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { GestureDetector, Gesture } from 'react-native-gesture-handler';
import Animated, { useSharedValue, useAnimatedStyle, useDerivedValue, useAnimatedReaction, runOnJS } from 'react-native-reanimated';
import Svg, { 
  Circle, 
  Path, 
  Defs, 
  LinearGradient, 
  Stop, 
  RadialGradient,
  Ellipse,
  G
} from 'react-native-svg';

interface WeightKnobProps {
  value: number;
  color: string;
  audioLevel: number;
  onChange: (val: number) => void;
  disabled?: boolean;
}

const KNOB_SIZE = 80;
const MIN_HALO_SCALE = 1;
const MAX_HALO_SCALE = 2;
const HALO_LEVEL_MODIFIER = 1;

const describeArc = (
  centerX: number,
  centerY: number,
  startAngle: number,
  endAngle: number,
  radius: number,
): string => {
  const startX = centerX + radius * Math.cos(startAngle);
  const startY = centerY + radius * Math.sin(startAngle);
  const endX = centerX + radius * Math.cos(endAngle);
  const endY = centerY + radius * Math.sin(endAngle);

  const largeArcFlag = endAngle - startAngle <= Math.PI ? '0' : '1';

  return (
    `M ${startX} ${startY}` +
    `A ${radius} ${radius} 0 ${largeArcFlag} 1 ${endX} ${endY}`
  );
};

export default function WeightKnob({ value, color, audioLevel, onChange, disabled }: WeightKnobProps) {
  const sharedValue = useSharedValue(value);
  const audioLevelShared = useSharedValue(audioLevel);
  const context = useSharedValue({ startY: 0, startVal: 0 });

  // Update audioLevel shared value when prop changes
  useEffect(() => {
    audioLevelShared.value = audioLevel;
  }, [audioLevel]);

  // Update shared value when prop changes
  useEffect(() => {
    sharedValue.value = value;
  }, [value]);

  const gesture = Gesture.Pan()
    .onStart((e) => {
      'worklet';
      context.value = { startY: e.y, startVal: sharedValue.value };
    })
    .onUpdate((e) => {
      'worklet';
      if (disabled) return;
      const delta = (context.value.startY - e.y);
      const newVal = Math.min(2, Math.max(0, context.value.startVal + delta * 0.01));
      sharedValue.value = newVal;
      runOnJS(onChange)(newVal);
    })
    .onEnd(() => {
      'worklet';
      // Gesture ended
    });

  // Calculate UI values using derived values
  const rotationRange = Math.PI * 2 * 0.75;
  const minRot = -rotationRange / 2 - Math.PI / 2;
  const maxRot = rotationRange / 2 - Math.PI / 2;

  const haloScale = useDerivedValue(() => {
    let scale = (sharedValue.value / 2) * (MAX_HALO_SCALE - MIN_HALO_SCALE);
    scale += MIN_HALO_SCALE;
    scale += audioLevelShared.value * HALO_LEVEL_MODIFIER;
    return scale;
  });

  // Calculate UI values from current value (for SVG which doesn't support animated values)
  const [displayValue, setDisplayValue] = useState(value);

  // Sync shared value to state for SVG rendering using useAnimatedReaction
  useAnimatedReaction(
    () => sharedValue.value,
    (currentValue) => {
      runOnJS(setDisplayValue)(currentValue);
    }
  );

  // Calculate paths and positions from displayValue
  const rot = minRot + (displayValue / 2) * (maxRot - minRot);
  const dotRadius = 14;
  const centerX = 40;
  const centerY = 40;
  const dotXPos = centerX + dotRadius * Math.cos(rot);
  const dotYPos = centerY + dotRadius * Math.sin(rot);
  const fullArcPath = describeArc(40, 40, minRot, maxRot, 34.5);
  const activePath = describeArc(40, 40, minRot, rot, 34.5);

  const haloStyle = useAnimatedStyle(() => ({
    opacity: sharedValue.value > 0 ? 1 : 0,
    transform: [{ scale: haloScale.value }],
  }));

  return (
    <View style={styles.container}>
      {/* Halo */}
      <Animated.View style={[styles.halo, haloStyle]} />
      
      {/* Static SVG Background */}
      <Svg width={KNOB_SIZE} height={KNOB_SIZE} style={styles.staticSvg}>
        <Defs>
          <LinearGradient id="f1" x1="40" y1="0" x2="40" y2="80" gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopOpacity="0.5" />
            <Stop offset="1" stopColor="white" stopOpacity="0.3" />
          </LinearGradient>
          
          <RadialGradient
            id="f3"
            cx="0"
            cy="0"
            r="1"
            gradientUnits="userSpaceOnUse"
            gradientTransform="translate(40 40) rotate(90) scale(29 29)">
            <Stop offset="0.6" stopColor="white" />
            <Stop offset="1" stopColor="white" stopOpacity="0.7" />
          </RadialGradient>
          
          <LinearGradient
            id="f5"
            x1="40"
            y1="19.0488"
            x2="40"
            y2="60.3822"
            gradientUnits="userSpaceOnUse">
            <Stop stopColor="white" />
            <Stop offset="1" stopColor="#F2F2F2" />
          </LinearGradient>
          
          <LinearGradient
            id="f6"
            x1="40"
            y1="21.7148"
            x2="40"
            y2="57.7148"
            gradientUnits="userSpaceOnUse">
            <Stop stopColor="#EBEBEB" />
            <Stop offset="1" stopColor="white" />
          </LinearGradient>
        </Defs>
        
        <Ellipse
          opacity="0.4"
          cx="40"
          cy="40"
          rx="40"
          ry="40"
          fill="url(#f1)"
        />
        <G>
          <Ellipse cx="40" cy="40" rx="29" ry="29" fill="url(#f3)" />
        </G>
        <G>
          <Circle cx="40" cy="40" r="20.6667" fill="url(#f5)" />
        </G>
        <Circle cx="40" cy="40" r="18" fill="url(#f6)" />
      </Svg>

      {/* Interactive SVG */}
      <GestureDetector gesture={gesture}>
        <View style={styles.interactiveContainer}>
          <Svg width={KNOB_SIZE} height={KNOB_SIZE} style={styles.interactiveSvg}>
            <Circle cx={dotXPos} cy={dotYPos} r="2" fill="#000" />
            <Path
              d={fullArcPath}
              fill="none"
              stroke="#0003"
              strokeWidth="3"
              strokeLinecap="round"
            />
            <Path
              d={activePath}
              fill="none"
              stroke="#fff"
              strokeWidth="3"
              strokeLinecap="round"
            />
          </Svg>
        </View>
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
    position: 'relative',
    backgroundColor: 'transparent',
  },
  halo: {
    position: 'absolute',
    zIndex: -1,
    top: 0,
    left: 0,
    width: KNOB_SIZE,
    height: KNOB_SIZE,
    borderRadius: KNOB_SIZE / 2,
    backgroundColor: 'transparent',
  },
  staticSvg: {
    position: 'absolute',
    top: 0,
    left: 0,
  },
  interactiveContainer: {
    width: KNOB_SIZE,
    height: KNOB_SIZE,
    backgroundColor: 'transparent',
  },
  interactiveSvg: {
    width: KNOB_SIZE,
    height: KNOB_SIZE,
  },
});
