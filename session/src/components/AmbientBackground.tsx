
import React from 'react';
import { StyleSheet, Dimensions } from 'react-native';
import { Canvas, Circle, Group, RadialGradient, vec, Blur, BlendMode } from '@shopify/react-native-skia';
import { Prompt } from '../types';

const { width, height } = Dimensions.get('window');

interface AmbientBackgroundProps {
  prompts: Map<string, Prompt>;
  audioLevel: number;
}

export default function AmbientBackground({ prompts, audioLevel }: AmbientBackgroundProps) {
  const data = Array.from(prompts.values());
  
  return (
    <Canvas style={StyleSheet.absoluteFill}>
      <Group blendMode="plus">
        {data.map((p, i) => {
          if (p.weight <= 0) return null;
          
          const x = (i % 4) / 3 * width;
          const y = Math.floor(i / 4) / 3 * height;
          
          // Halo size based on weight and audio pulsing
          const baseRadius = (p.weight / 2) * (width * 0.4);
          const pulsingRadius = baseRadius + (audioLevel * width * 0.1);
          
          // Alpha calculation similar to web (clamp and scale)
          const opacity = Math.min(p.weight / 0.5, 1) * 0.4;

          return (
            <Group key={p.promptId} opacity={opacity}>
              <Circle cx={x} cy={y} r={pulsingRadius}>
                <RadialGradient
                  c={vec(x, y)}
                  r={pulsingRadius}
                  colors={[p.color, 'transparent']}
                />
              </Circle>
              <Blur blur={40} />
            </Group>
          );
        })}
      </Group>
    </Canvas>
  );
}
