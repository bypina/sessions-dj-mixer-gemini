import React, { useState, useRef, useEffect } from 'react';
import {
  StyleSheet,
  View,
  Text,
  Modal,
  TextInput,
  TouchableOpacity,
  Pressable,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import WeightKnob from './WeightKnob';
import { Prompt } from '../types';

const PROMPT_MAX_LENGTH = 20;

interface PromptControllerProps {
  prompt: Prompt;
  audioLevel: number;
  onWeightChange: (val: number) => void;
  onTextChange: (text: string) => void;
}

export default function PromptController({ prompt, audioLevel, onWeightChange, onTextChange }: PromptControllerProps) {
  const isLocked = prompt.text === 'Add prompt...';
  const [modalVisible, setModalVisible] = useState(false);
  const [editingText, setEditingText] = useState(prompt.text);
  const inputRef = useRef<TextInput>(null);

  useEffect(() => {
    if (modalVisible) {
      setEditingText((prompt.text || '').slice(0, PROMPT_MAX_LENGTH));
      const t = setTimeout(() => inputRef.current?.focus(), 100);
      return () => clearTimeout(t);
    }
  }, [modalVisible, prompt.text]);

  const handleDone = () => {
    const trimmed = (editingText.trim() || prompt.text).slice(0, PROMPT_MAX_LENGTH);
    onTextChange(trimmed || prompt.text);
    setModalVisible(false);
  };

  const handleCancel = () => {
    setEditingText(prompt.text);
    setModalVisible(false);
  };

  return (
    <View style={[styles.container, isLocked && styles.locked]}>
      {/* Label at top — tap to edit */}
      <Pressable style={styles.labelArea} onPress={() => setModalVisible(true)}>
        <Text style={styles.promptLabel} numberOfLines={2}>
          {prompt.text || ' '}
        </Text>
      </Pressable>

      {/* Vertical slider fills remaining space */}
      <WeightKnob
        value={prompt.weight}
        color={prompt.color}
        audioLevel={prompt.weight > 0 ? audioLevel : 0}
        onChange={onWeightChange}
        disabled={isLocked}
      />

      <Modal
        visible={modalVisible}
        transparent
        animationType="fade"
        onRequestClose={handleCancel}
      >
        <Pressable style={styles.modalOverlay} onPress={handleCancel}>
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            style={styles.modalCenter}
          >
            <Pressable style={styles.modalRow} onPress={(e) => e.stopPropagation()}>
              <TextInput
                ref={inputRef}
                style={styles.modalInput}
                value={editingText}
                onChangeText={setEditingText}
                placeholder="Prompt..."
                placeholderTextColor="#666"
                maxLength={PROMPT_MAX_LENGTH}
                selectTextOnFocus
              />
              <TouchableOpacity style={styles.enterButton} onPress={handleDone}>
                <Text style={styles.enterButtonText}>Enter</Text>
              </TouchableOpacity>
            </Pressable>
          </KeyboardAvoidingView>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '23%',
    aspectRatio: 0.62,
    margin: '1%',
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#333',
    overflow: 'hidden',
  },
  locked: {
    opacity: 0.5,
  },
  labelArea: {
    paddingHorizontal: 4,
    paddingVertical: 6,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 30,
  },
  promptLabel: {
    color: '#fff',
    fontSize: 8,
    fontWeight: '600',
    textAlign: 'center',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  modalCenter: {
    width: '100%',
    maxWidth: 360,
    justifyContent: 'center',
  },
  modalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  modalInput: {
    flex: 1,
    color: '#fff',
    fontSize: 16,
    backgroundColor: 'transparent',
    paddingVertical: 12,
    paddingHorizontal: 0,
  },
  enterButton: {
    paddingVertical: 10,
    paddingHorizontal: 16,
  },
  enterButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
});
