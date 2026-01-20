
import React from 'react';
import { StyleSheet, ScrollView, TouchableOpacity, Text, View } from 'react-native';
import { STYLE_OPTIONS } from '../constants';

interface StyleHeaderProps {
  activeStyle: string;
  onStyleChange: (style: string) => void;
}

export default function StyleHeader({ activeStyle, onStyleChange }: StyleHeaderProps) {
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
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    height: 50,
    backgroundColor: 'transparent',
    zIndex: 10,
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
  }
});
