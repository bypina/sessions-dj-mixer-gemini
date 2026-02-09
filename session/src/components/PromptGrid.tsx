
import React from 'react';
import { StyleSheet, View, ScrollView } from 'react-native';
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
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.container}
      showsVerticalScrollIndicator={false}
    >
      {data.map((item) => (
        <PromptController
          key={item.promptId}
          prompt={item}
          audioLevel={audioLevel}
          onWeightChange={(val) => onPromptChange(item.promptId, val)}
          onTextChange={(text) => onPromptChange(item.promptId, item.weight, text)}
        />
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: {
    flex: 1,
  },
  container: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignContent: 'flex-start',
    padding: 4,
    paddingBottom: 20
  },
});
