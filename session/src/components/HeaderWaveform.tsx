import React from 'react';
import { View, StyleSheet } from 'react-native';
import Svg, { Rect } from 'react-native-svg';
import { PlaybackState } from '../types';

const BAR_COUNT = 10;
const WIDTH = 50;
const HEIGHT = 50;
const BAR_GAP = 2;
const BAR_WIDTH = (WIDTH - (BAR_COUNT - 1) * BAR_GAP) / BAR_COUNT;
const MAX_BAR_HEIGHT = HEIGHT * 0.7;
const MIN_BAR_HEIGHT = 2;

interface HeaderWaveformProps {
  bars: number[];
  playbackState: PlaybackState;
}

export default function HeaderWaveform({ bars, playbackState }: HeaderWaveformProps) {
  const isPlaying = playbackState === 'playing' || playbackState === 'loading';
  const normalizedBars = bars.length === BAR_COUNT ? bars : Array(BAR_COUNT).fill(0);

  return (
    <View style={styles.container}>
      <Svg width={WIDTH} height={HEIGHT} viewBox={`0 0 ${WIDTH} ${HEIGHT}`}>
        {normalizedBars.map((value, i) => {
          const h = isPlaying
            ? MIN_BAR_HEIGHT + value * (MAX_BAR_HEIGHT - MIN_BAR_HEIGHT)
            : MIN_BAR_HEIGHT;
          const x = i * (BAR_WIDTH + BAR_GAP);
          const y = (HEIGHT - h) / 2;
          return (
            <Rect
              key={i}
              x={x}
              y={y}
              width={BAR_WIDTH}
              height={h}
              rx={BAR_WIDTH / 2}
              ry={BAR_WIDTH / 2}
              fill="rgba(255,255,255,0.85)"
            />
          );
        })}
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: WIDTH,
    height: HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
