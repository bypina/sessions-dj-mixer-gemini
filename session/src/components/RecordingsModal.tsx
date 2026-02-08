import React, { useState, useEffect, useRef } from 'react';
import {
  StyleSheet,
  View,
  Text,
  Modal,
  TouchableOpacity,
  FlatList,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { X, Play, Pause, Download, Music } from 'lucide-react-native';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Audio, AVPlaybackStatus } from 'expo-av';
import lamejs from 'lamejs';

interface Recording {
  uri: string;
  filename: string;
  date: Date;
}

interface RecordingsModalProps {
  visible: boolean;
  onClose: () => void;
}

export default function RecordingsModal({ visible, onClose }: RecordingsModalProps) {
  const [recordings, setRecordings] = useState<Recording[]>([]);
  const [loading, setLoading] = useState(true);
  const [playingUri, setPlayingUri] = useState<string | null>(null);
  const [sound, setSound] = useState<Audio.Sound | null>(null);
  const [convertingUri, setConvertingUri] = useState<string | null>(null);

  useEffect(() => {
    if (visible) {
      loadRecordings();
    } else {
      stopPlayback();
    }
    return () => {
      stopPlayback();
    };
  }, [visible]);

  const loadRecordings = async () => {
    try {
      setLoading(true);
      const dir = FileSystem.documentDirectory;
      if (!dir) {
        setRecordings([]);
        setLoading(false);
        return;
      }

      const files = await FileSystem.readDirectoryAsync(dir);
      const recordingFiles = files
        .filter(f => f.startsWith('session-') && (f.endsWith('.webm') || f.endsWith('.wav')))
        .map(filename => {
          const timestamp = filename.replace('session-', '').replace(/\.(webm|wav)$/, '');
          return {
            uri: `${dir}${filename}`,
            filename,
            date: new Date(parseInt(timestamp, 10)),
          };
        })
        .sort((a, b) => b.date.getTime() - a.date.getTime());

      setRecordings(recordingFiles);
    } catch (e) {
      console.error('Failed to load recordings:', e);
      setRecordings([]);
    } finally {
      setLoading(false);
    }
  };

  const stopPlayback = async () => {
    try {
      if (sound) {
        await sound.unloadAsync();
        setSound(null);
      }
      setPlayingUri(null);
    } catch (e) {
      console.error('Error stopping playback:', e);
    }
  };

  const handlePlay = async (uri: string) => {
    try {
      if (playingUri === uri && sound) {
        // Pause if already playing
        await sound.pauseAsync();
        setPlayingUri(null);
        return;
      }

      // Stop current playback
      await stopPlayback();

      // Start new playback
      const { sound: newSound } = await Audio.Sound.createAsync(
        { uri },
        { shouldPlay: true }
      );

      newSound.setOnPlaybackStatusUpdate((status: AVPlaybackStatus) => {
        if (status.isLoaded && status.didJustFinish) {
          setPlayingUri(null);
          setSound(null);
        }
      });

      setSound(newSound);
      setPlayingUri(uri);
    } catch (e) {
      console.error('Error playing recording:', e);
      if (Platform.OS === 'ios' && uri.endsWith('.webm')) {
        alert('This recording was saved in a format that iOS cannot play. New recordings are saved as WAV and will play correctly.');
      } else {
        alert('Could not play recording.');
      }
    }
  };

  const wavToMp3Base64 = async (wavUri: string): Promise<string> => {
    const base64 = await FileSystem.readAsStringAsync(wavUri, {
      encoding: FileSystem.EncodingType.Base64,
    });
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    const view = new DataView(bytes.buffer);
    const numChannels = view.getUint16(22, true);
    const sampleRate = view.getUint32(24, true);
    const dataOffset = 44;
    const numSamples = Math.floor((bytes.length - dataOffset) / (2 * numChannels));
    const left = new Int16Array(numSamples);
    const right = new Int16Array(numSamples);
    for (let i = 0; i < numSamples; i++) {
      left[i] = view.getInt16(dataOffset + i * 2 * numChannels, true);
      right[i] = numChannels === 2 ? view.getInt16(dataOffset + i * 2 * numChannels + 2, true) : left[i];
    }
    const kbps = 128;
    const mp3Encoder = new lamejs.Mp3Encoder(numChannels, sampleRate, kbps);
    const chunkSize = 1152;
    const mp3Chunks: Int8Array[] = [];
    for (let i = 0; i < numSamples; i += chunkSize) {
      const leftChunk = left.subarray(i, Math.min(i + chunkSize, numSamples));
      const rightChunk = right.subarray(i, Math.min(i + chunkSize, numSamples));
      const mp3buf = mp3Encoder.encodeBuffer(leftChunk, rightChunk);
      if (mp3buf.length > 0) mp3Chunks.push(mp3buf);
    }
    const flush = mp3Encoder.flush();
    if (flush.length > 0) mp3Chunks.push(flush);
    const totalLength = mp3Chunks.reduce((acc, c) => acc + c.length, 0);
    const mp3 = new Uint8Array(totalLength);
    let offset = 0;
    for (const chunk of mp3Chunks) {
      mp3.set(chunk, offset);
      offset += chunk.length;
    }
    let b64 = '';
    const encChunkSize = 8192;
    for (let i = 0; i < mp3.length; i += encChunkSize) {
      const sub = mp3.subarray(i, Math.min(i + encChunkSize, mp3.length));
      b64 += String.fromCharCode.apply(null, sub);
    }
    return btoa(b64);
  };

  const handleDownload = async (recording: Recording) => {
    try {
      setConvertingUri(recording.uri);
      const isAvailable = await Sharing.isAvailableAsync();
      if (!isAvailable) {
        alert('Sharing is not available on this device');
        return;
      }

      let shareUri = recording.uri;
      let mimeType = 'audio/webm';
      let dialogTitle = 'Save Recording';

      if (recording.filename.endsWith('.wav')) {
        const cacheDir = FileSystem.cacheDirectory;
        if (!cacheDir) throw new Error('No cache directory');
        const mp3Filename = recording.filename.replace(/\.wav$/, '.mp3');
        const mp3Path = `${cacheDir}${mp3Filename}`;
        const mp3Base64 = await wavToMp3Base64(recording.uri);
        await FileSystem.writeAsStringAsync(mp3Path, mp3Base64, {
          encoding: FileSystem.EncodingType.Base64,
        });
        shareUri = mp3Path;
        mimeType = 'audio/mpeg';
        dialogTitle = 'Save Recording as MP3';
      }

      await Sharing.shareAsync(shareUri, {
        mimeType,
        dialogTitle,
      });
    } catch (e) {
      console.error('Error sharing recording:', e);
      alert('Failed to save recording');
    } finally {
      setConvertingUri(null);
    }
  };

  const formatDate = (date: Date) => {
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(minutes / 60);
    const days = Math.floor(hours / 24);

    if (minutes < 1) return 'Just now';
    if (minutes < 60) return `${minutes}m ago`;
    if (hours < 24) return `${hours}h ago`;
    if (days < 7) return `${days}d ago`;
    return date.toLocaleDateString();
  };

  const renderRecording = ({ item }: { item: Recording }) => {
    const isPlaying = playingUri === item.uri;

    return (
      <View style={styles.recordingItem}>
        <View style={styles.recordingInfo}>
          <Music size={20} color="#00F5FF" style={styles.icon} />
          <View style={styles.recordingDetails}>
            <Text style={styles.recordingName}>Session Recording</Text>
            <Text style={styles.recordingDate}>{formatDate(item.date)}</Text>
          </View>
        </View>
        <View style={styles.recordingActions}>
          <TouchableOpacity
            style={styles.actionButton}
            onPress={() => handlePlay(item.uri)}
          >
            {isPlaying ? (
              <Pause size={18} color="#fff" />
            ) : (
              <Play size={18} color="#fff" />
            )}
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.actionButton}
            onPress={() => handleDownload(item)}
            disabled={convertingUri === item.uri}
          >
            {convertingUri === item.uri ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <Download size={18} color="#fff" />
            )}
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={true}
      onRequestClose={onClose}
    >
      <View style={styles.modalOverlay}>
        <View style={styles.modalContent}>
          <View style={styles.header}>
            <Text style={styles.title}>Recordings</Text>
            <TouchableOpacity onPress={onClose} style={styles.closeButton}>
              <X size={24} color="#fff" />
            </TouchableOpacity>
          </View>

          {loading ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color="#00F5FF" />
            </View>
          ) : recordings.length === 0 ? (
            <View style={styles.emptyContainer}>
              <Music size={48} color="#444" />
              <Text style={styles.emptyText}>No recordings yet</Text>
              <Text style={styles.emptySubtext}>Start recording to save your sessions</Text>
            </View>
          ) : (
            <FlatList
              data={recordings}
              renderItem={renderRecording}
              keyExtractor={(item) => item.uri}
              contentContainerStyle={styles.listContent}
            />
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#1a1a1f',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '80%',
    paddingTop: 20,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingBottom: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#333',
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#fff',
  },
  closeButton: {
    padding: 5,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 60,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 60,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#666',
    marginTop: 16,
  },
  emptySubtext: {
    fontSize: 14,
    color: '#444',
    marginTop: 8,
  },
  listContent: {
    padding: 20,
  },
  recordingItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#222',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
  },
  recordingInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  icon: {
    marginRight: 12,
  },
  recordingDetails: {
    flex: 1,
  },
  recordingName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
    marginBottom: 4,
  },
  recordingDate: {
    fontSize: 12,
    color: '#666',
  },
  recordingActions: {
    flexDirection: 'row',
    gap: 8,
  },
  actionButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#333',
    justifyContent: 'center',
    alignItems: 'center',
  },
});
