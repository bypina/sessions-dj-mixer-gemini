import React from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Svg, { Defs, RadialGradient, Stop, Circle, G, Filter, FeGaussianBlur } from 'react-native-svg';
import { Prompt } from '../types';

interface AmbientBackgroundProps {
  prompts: Map<string, Prompt>;
  audioLevel: number;
}

export default function AmbientBackground({ prompts, audioLevel }: AmbientBackgroundProps) {
  const data = Array.from(prompts.values());
  const { width, height } = useWindowDimensions();
  
  // Pre-calculate all gradients and circles
  const gradientsAndCircles = data
    .filter((p) => p.weight > 0)
    .map((p, i) => {
      const x = (i % 4) / 3 * width;
      const y = Math.floor(i / 4) / 3 * height;
      
      // Halo size based on weight and audio pulsing
      const baseRadius = (p.weight / 2) * (width * 0.4);
      const pulsingRadius = baseRadius + (audioLevel * width * 0.1);
      
      // Increased opacity significantly for more vibrant colors
      // Using higher opacity to simulate additive blending effect
      const opacity = Math.min(p.weight / 0.5, 1) * 1.2;
      
      // Create gradient ID unique to this prompt
      const gradientId = `gradient-${p.promptId}`;
      const innerGradientId = `innerGradient-${p.promptId}`;
      const coreGradientId = `coreGradient-${p.promptId}`;
      
      return {
        promptId: p.promptId,
        x,
        y,
        pulsingRadius,
        opacity,
        gradientId,
        innerGradientId,
        coreGradientId,
        color: p.color,
      };
    });

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
        <Defs>
          {/* Blur filter for smooth, diffused effect */}
          <Filter id="blur" x="-50%" y="-50%" width="200%" height="200%">
            <FeGaussianBlur in="SourceGraphic" stdDeviation="80" />
          </Filter>
          
          {/* Generate all gradients */}
          {gradientsAndCircles.map(({ gradientId, innerGradientId, coreGradientId, color, opacity }) => (
            <React.Fragment key={gradientId}>
              {/* Main radial gradient - outer halo */}
              <RadialGradient id={gradientId} cx="50%" cy="50%" r="50%">
                <Stop offset="0%" stopColor={color} stopOpacity={opacity * 0.6} />
                <Stop offset="30%" stopColor={color} stopOpacity={opacity * 0.5} />
                <Stop offset="70%" stopColor={color} stopOpacity={opacity * 0.2} />
                <Stop offset="100%" stopColor={color} stopOpacity="0" />
              </RadialGradient>
              
              {/* Inner gradient for more intensity */}
              <RadialGradient id={innerGradientId} cx="50%" cy="50%" r="50%">
                <Stop offset="0%" stopColor={color} stopOpacity={opacity * 0.8} />
                <Stop offset="50%" stopColor={color} stopOpacity={opacity * 0.4} />
                <Stop offset="100%" stopColor={color} stopOpacity="0" />
              </RadialGradient>
              
              {/* Core gradient for brightest center */}
              <RadialGradient id={coreGradientId} cx="50%" cy="50%" r="50%">
                <Stop offset="0%" stopColor={color} stopOpacity={opacity} />
                <Stop offset="100%" stopColor={color} stopOpacity="0" />
              </RadialGradient>
            </React.Fragment>
          ))}
        </Defs>
        
        <G filter="url(#blur)">
          {gradientsAndCircles.map(({ promptId, x, y, pulsingRadius, gradientId, innerGradientId, coreGradientId }) => (
            <G key={promptId}>
              {/* Main gradient circle - outer halo */}
              <Circle
                cx={x}
                cy={y}
                r={pulsingRadius}
                fill={`url(#${gradientId})`}
              />
              
              {/* Middle circle for more intensity */}
              <Circle
                cx={x}
                cy={y}
                r={pulsingRadius * 0.6}
                fill={`url(#${innerGradientId})`}
              />
              
              {/* Core circle for brightest center */}
              <Circle
                cx={x}
                cy={y}
                r={pulsingRadius * 0.3}
                fill={`url(#${coreGradientId})`}
              />
            </G>
          ))}
        </G>
      </Svg>
    </View>
  );
}
