import React from 'react';
import { StyleSheet, ScrollView, TouchableOpacity, Text, View } from 'react-native';
import { Music } from 'lucide-react-native';
import { STYLE_OPTIONS } from '../constants';

interface StyleHeaderProps {
  activeStyle: string;
  onStyleChange: (style: string) => void;
  onRecordingsPress?: () => void;
}

export default function StyleHeader({ activeStyle, onStyleChange, onRecordingsPress }: StyleHeaderProps) {
  return (
    <View style={styles.container}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.scroll}>
        {STYLE_OPTIONS.map((s) => (
          <TouchableOpacity
            key={s}
            onPress={() => onStyleChange(s)}
            style={[styles.item, activeStyle === s && styles.activeItem]}
          >
            <Text style={[styles.text, activeStyle === s && styles.activeText]}>{s}</Text>
          </TouchableOpacity>
        ))}
        {onRecordingsPress && (
          <TouchableOpacity style={styles.recordingsItem} onPress={onRecordingsPress}>
            <Music size={14} color="#00F5FF" />
            <Text style={styles.recordingsText}>Recordings</Text>
          </TouchableOpacity>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    height: 50,
    backgroundColor: 'transparent',
    zIndex: 10,
    flexDirection: 'row',
    alignItems: 'center',
  },
  scroll: {
    paddingHorizontal: 20,
    alignItems: 'center',
  },
  item: {
    marginRight: 20,
    paddingVertical: 10,
  },
  activeItem: {
    borderBottomWidth: 2,
    borderBottomColor: '#00F5FF',
  },
  text: {
    color: '#666',
    fontWeight: '900',
    fontSize: 12,
    textTransform: 'uppercase',
    letterSpacing: 1.5,
  },
  activeText: {
    color: '#00F5FF',
  },
  recordingsItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 20,
    paddingVertical: 10,
    paddingHorizontal: 10,
    gap: 6,
  },
  recordingsText: {
    color: '#00F5FF',
    fontWeight: '900',
    fontSize: 12,
    textTransform: 'uppercase',
    letterSpacing: 1.5,
  },
});
