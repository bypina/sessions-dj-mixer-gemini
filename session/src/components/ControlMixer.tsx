import React from 'react';
import { StyleSheet, View, Text, ScrollView, TouchableOpacity } from 'react-native';
import Slider from '@react-native-community/slider';

const KEY_OPTIONS = [
  'C Minor', 'C# Minor', 'D Minor', 'Eb Minor', 'E Minor', 'F Minor', 
  'F# Minor', 'G Minor', 'Ab Minor', 'A Minor', 'Bb Minor', 'B Minor',
  'C Major', 'D Major', 'Eb Major', 'F Major', 'G Major', 'A Major', 'Bb Major'
];

interface ControlMixerProps {
  tempo: number;
  onTempoChange: (v: number) => void;
  selectedKey: string;
  onKeyChange: (k: string) => void;
  reverb: number;
  onReverbChange: (v: number) => void;
  echo: number;
  onEchoChange: (v: number) => void;
  filter: number;
  onFilterChange: (v: number) => void;
}

export default function ControlMixer({ 
  tempo, onTempoChange, 
  selectedKey, onKeyChange,
  reverb, onReverbChange, 
  echo, onEchoChange, 
  filter, onFilterChange 
}: ControlMixerProps) {
  return (
    <View style={styles.container}>
      <ScrollView 
        horizontal 
        showsHorizontalScrollIndicator={false} 
        contentContainerStyle={styles.scroll}
        style={styles.scrollView}
      >
        <View style={styles.group}>
          <Text style={styles.label}>{Math.round(tempo)} BPM</Text>
          <View style={styles.sliderContainer}>
            <Slider
              value={tempo}
              minimumValue={70}
              maximumValue={160}
              onValueChange={onTempoChange}
              style={styles.slider}
              minimumTrackTintColor="#FFD700"
              maximumTrackTintColor="#333"
              thumbTintColor="#FFD700"
            />
          </View>
        </View>

        <View style={styles.group}>
          <Text style={styles.label}>KEY: {selectedKey}</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.keyScroll}>
            {KEY_OPTIONS.map(k => (
              <TouchableOpacity key={k} onPress={() => onKeyChange(k)} style={[styles.keyItem, selectedKey === k && styles.activeKey]}>
                <Text style={[styles.keyText, selectedKey === k && styles.activeKeyText]}>{k.split(' ')[0]}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        <View style={styles.group}>
          <Text style={styles.label}>REVERB</Text>
          <View style={styles.sliderContainer}>
            <Slider
              value={reverb}
              minimumValue={0}
              maximumValue={1}
              onValueChange={onReverbChange}
              style={styles.slider}
              minimumTrackTintColor="#00F5FF"
              maximumTrackTintColor="#333"
              thumbTintColor="#00F5FF"
            />
          </View>
        </View>

        <View style={styles.group}>
          <Text style={styles.label}>ECHO</Text>
          <View style={styles.sliderContainer}>
            <Slider
              value={echo}
              minimumValue={0}
              maximumValue={1}
              onValueChange={onEchoChange}
              style={styles.slider}
              minimumTrackTintColor="#8000FF"
              maximumTrackTintColor="#333"
              thumbTintColor="#8000FF"
            />
          </View>
        </View>

        <View style={styles.group}>
          <Text style={styles.label}>FILTER</Text>
          <View style={styles.sliderContainer}>
            <Slider
              value={filter}
              minimumValue={0}
              maximumValue={1}
              onValueChange={onFilterChange}
              style={styles.slider}
              minimumTrackTintColor="#FF2E63"
              maximumTrackTintColor="#333"
              thumbTintColor="#FF2E63"
            />
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    height: 85,
    backgroundColor: 'transparent',
  },
  scrollView: {
    backgroundColor: 'transparent',
  },
  scroll: {
    paddingHorizontal: 15,
    alignItems: 'center',
    backgroundColor: 'transparent',
  },
  group: {
    width: 140,
    marginRight: 25,
    alignItems: 'center',
  },
  label: {
    color: '#aaa',
    fontSize: 9,
    fontWeight: '900',
    marginBottom: 5,
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  sliderContainer: {
    width: '100%',
  },
  slider: {
    height: 30,
  },
  keyScroll: {
    flexDirection: 'row',
    height: 30,
  },
  keyItem: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    marginHorizontal: 2,
    borderRadius: 4,
    backgroundColor: '#111',
    justifyContent: 'center',
  },
  activeKey: {
    backgroundColor: '#FFD700',
  },
  keyText: {
    color: '#666',
    fontSize: 10,
    fontWeight: 'bold',
  },
  activeKeyText: {
    color: '#000',
  }
});
