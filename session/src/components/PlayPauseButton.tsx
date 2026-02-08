
import React from 'react';
import { StyleSheet, TouchableOpacity, View, ActivityIndicator } from 'react-native';
import { Play, Pause } from 'lucide-react-native';
import { PlaybackState } from '../types';

interface PlayPauseButtonProps {
  state: PlaybackState;
  onPress: () => void;
}

export default function PlayPauseButton({ state, onPress }: PlayPauseButtonProps) {
  return (
    <TouchableOpacity style={styles.button} onPress={onPress}>
      <View style={styles.inner}>
        {state === 'loading' ? (
          <ActivityIndicator color="#fff" size="small" />
        ) : state === 'playing' ? (
          <Pause size={18} color="#fff" fill="#fff" />
        ) : (
          <Play size={18} color="#fff" fill="#fff" />
        )}
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  button: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#222',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#444',
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.4,
    shadowRadius: 6,
  },
  inner: {
    alignItems: 'center',
    justifyContent: 'center',
  }
});
