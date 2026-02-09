import React from 'react';
import { StyleSheet, ScrollView, TouchableOpacity, Text, View, ActivityIndicator } from 'react-native';
import { Sparkles } from 'lucide-react-native';
import { STYLE_OPTIONS } from '../constants';

interface StyleHeaderProps {
  activeStyle: string;
  onStyleChange: (style: string) => void;
  onRecordingsPress?: () => void;
  onPremiumPress?: () => void;
  onRefreshPress?: () => void;
  isGenerating?: boolean;
}

export default function StyleHeader({ activeStyle, onStyleChange, onRecordingsPress, onPremiumPress, onRefreshPress, isGenerating }: StyleHeaderProps) {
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
        {/* [GEMINI 3] AI Refresh button — calls gemini-3-pro-preview to regenerate prompts */}
        {onRefreshPress && activeStyle !== 'Create' && activeStyle !== 'Craft' && (
          <TouchableOpacity
            style={styles.aiButton}
            onPress={onRefreshPress}
            disabled={isGenerating}
          >
            {isGenerating ? (
              <ActivityIndicator size="small" color="#FFD700" />
            ) : (
              <View style={styles.aiButtonInner}>
                <Sparkles size={12} color="#FFD700" />
                <Text style={styles.aiText}>AI</Text>
              </View>
            )}
          </TouchableOpacity>
        )}
        {onRecordingsPress && (
          <TouchableOpacity style={styles.tabItem} onPress={onRecordingsPress}>
            <Text style={styles.tabText}>Recordings</Text>
          </TouchableOpacity>
        )}
        {onPremiumPress && (
          <TouchableOpacity style={styles.tabItem} onPress={onPremiumPress}>
            <Text style={styles.premiumText}>Premium</Text>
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
  activeItem: {},
  text: {
    color: '#666',
    fontWeight: '900',
    fontSize: 12,
    textTransform: 'uppercase',
    letterSpacing: 1.5,
  },
  activeText: {
    color: '#E8E8E8',
  },
  tabItem: {
    marginRight: 20,
    paddingVertical: 10,
    paddingHorizontal: 10,
  },
  tabText: {
    color: '#00F5FF',
    fontWeight: '900',
    fontSize: 12,
    textTransform: 'uppercase',
    letterSpacing: 1.5,
  },
  premiumText: {
    color: '#FFD700',
    fontWeight: '900',
    fontSize: 12,
    textTransform: 'uppercase',
    letterSpacing: 1.5,
  },
  aiButton: {
    marginRight: 20,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#FFD700',
    justifyContent: 'center',
    alignItems: 'center',
    minWidth: 44,
  },
  aiButtonInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  aiText: {
    color: '#FFD700',
    fontWeight: '900',
    fontSize: 10,
    letterSpacing: 1,
  },
});
