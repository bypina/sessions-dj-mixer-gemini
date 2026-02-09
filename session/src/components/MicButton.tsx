import React from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { Mic, MicOff } from 'lucide-react-native';

interface MicButtonProps {
  isMicOn: boolean;
  onPress: () => void;
}

export default function MicButton({ isMicOn, onPress }: MicButtonProps) {
  return (
    <TouchableOpacity
      style={[styles.button, isMicOn && styles.buttonActive]}
      onPress={onPress}
      activeOpacity={0.7}
    >
      <View style={styles.inner}>
        {isMicOn ? (
          <Mic size={18} color="#fff" />
        ) : (
          <MicOff size={18} color="#666" />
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
  buttonActive: {
    borderColor: '#e53935',
    backgroundColor: 'rgba(229, 57, 53, 0.2)',
  },
  inner: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
