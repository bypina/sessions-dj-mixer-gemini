
import React from 'react';
import { StyleSheet, View, Text, TextInput } from 'react-native';
import WeightKnob from './WeightKnob';
import { Prompt } from '../types';

interface PromptControllerProps {
  prompt: Prompt;
  audioLevel: number;
  onWeightChange: (val: number) => void;
  onTextChange: (text: string) => void;
}

export default function PromptController({ prompt, audioLevel, onWeightChange, onTextChange }: PromptControllerProps) {
  const isLocked = prompt.text === 'Add prompt...';

  return (
    <View style={[styles.container, isLocked && styles.locked]}>
      <WeightKnob 
        value={prompt.weight} 
        color={prompt.color} 
        audioLevel={prompt.weight > 0 ? audioLevel : 0} 
        onChange={onWeightChange}
        disabled={isLocked}
      />
      
      <TextInput
        style={styles.input}
        value={prompt.text}
        onChangeText={onTextChange}
        placeholderTextColor="#666"
        multiline={false}
        selectTextOnFocus
      />
      
      <Text style={styles.cc}>CC: {prompt.cc}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '23%',
    aspectRatio: 0.7,
    margin: '1%',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'transparent',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#333',
  },
  locked: {
    opacity: 0.5,
  },
  input: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '600',
    textAlign: 'center',
    marginTop: 5,
    paddingHorizontal: 4,
    width: '90%',
  },
  cc: {
    color: '#444',
    fontSize: 8,
    marginTop: 2,
  }
});
