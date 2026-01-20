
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
          <ActivityIndicator color="#fff" size="large" />
        ) : state === 'playing' ? (
          <Pause size={40} color="#fff" fill="#fff" />
        ) : (
          <Play size={40} color="#fff" fill="#fff" />
        )}
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  button: {
    width: 90,
    height: 90,
    borderRadius: 45,
    backgroundColor: '#222',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#444',
    elevation: 5,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.5,
    shadowRadius: 10,
  },
  inner: {
    alignItems: 'center',
    justifyContent: 'center',
  }
});
