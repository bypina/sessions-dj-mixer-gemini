
import React from 'react';
import { StyleSheet, View, FlatList } from 'react-native';
import PromptController from './PromptController';
import { Prompt } from '../types';

interface PromptGridProps {
  prompts: Map<string, Prompt>;
  audioLevel: number;
  onPromptChange: (id: string, weight: number, text?: string) => void;
}

export default function PromptGrid({ prompts, audioLevel, onPromptChange }: PromptGridProps) {
  const data = Array.from(prompts.values());

  return (
    <View style={styles.container}>
      {data.map((item) => (
        <PromptController
          key={item.promptId}
          prompt={item}
          audioLevel={audioLevel}
          onWeightChange={(val) => onPromptChange(item.promptId, val)}
          onTextChange={(text) => onPromptChange(item.promptId, item.weight, text)}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignContent: 'flex-start',
    padding: 4,
  }
});
