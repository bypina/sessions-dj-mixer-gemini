
import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, Animated, View } from 'react-native';

interface ToastProps {
  message: string | null;
  onClear: () => void;
}

export default function ToastMessage({ message, onClear }: ToastProps) {
  const [opacity] = useState(new Animated.Value(0));

  useEffect(() => {
    if (message) {
      Animated.sequence([
        Animated.timing(opacity, { toValue: 1, duration: 300, useNativeDriver: true }),
        Animated.delay(3000),
        Animated.timing(opacity, { toValue: 0, duration: 300, useNativeDriver: true })
      ]).start(() => onClear());
    }
  }, [message]);

  if (!message) return null;

  return (
    <Animated.View style={[styles.container, { opacity }]}>
      <Text style={styles.text}>{message}</Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 60,
    left: 20,
    right: 20,
    backgroundColor: '#da2000',
    padding: 15,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#fff',
    zIndex: 1000,
    elevation: 10,
  },
  text: {
    color: '#fff',
    fontWeight: '700',
    textAlign: 'center',
  }
});
