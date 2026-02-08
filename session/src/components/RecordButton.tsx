import React from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { Circle, Square } from 'lucide-react-native';
import { PlaybackState } from '../types';

interface RecordButtonProps {
  isRecording: boolean;
  playbackState: PlaybackState;
  onPress: () => void;
}

export default function RecordButton({ isRecording, playbackState, onPress }: RecordButtonProps) {
  const canRecord = playbackState === 'playing' || playbackState === 'loading';
  const disabled = !canRecord && !isRecording;

  return (
    <TouchableOpacity
      style={[styles.button, disabled && styles.buttonDisabled]}
      onPress={onPress}
      disabled={disabled}
      activeOpacity={0.7}
    >
      <View style={[styles.inner, isRecording && styles.innerRecording]}>
        {isRecording ? (
          <Square size={16} color="#fff" fill="#fff" />
        ) : (
          <Circle size={18} color="#e53935" fill="#e53935" />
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
  buttonDisabled: {
    opacity: 0.5,
  },
  inner: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  innerRecording: {
    opacity: 1,
  },
});
