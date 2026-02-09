/**
 * MicRecorder — Handles microphone recording via expo-av and mixing
 * the mic audio with the WebView music recording into a single WAV file.
 */

import { Audio, InterruptionModeIOS, InterruptionModeAndroid } from 'expo-av';
import * as FileSystem from 'expo-file-system';

const RECORDING_OPTIONS = {
  isMeteringEnabled: false,
  android: {
    extension: '.wav',
    outputFormat: Audio.AndroidOutputFormat.DEFAULT,
    audioEncoder: Audio.AndroidAudioEncoder.DEFAULT,
    sampleRate: 48000,
    numberOfChannels: 2,
    bitRate: 128000,
  },
  ios: {
    extension: '.wav',
    outputFormat: Audio.IOSOutputFormat.LINEARPCM,
    audioQuality: Audio.IOSAudioQuality.HIGH,
    sampleRate: 48000,
    numberOfChannels: 2,
    bitRate: 128000,
    linearPCMBitDepth: 16,
    linearPCMIsBigEndian: false,
    linearPCMIsFloat: false,
  },
  web: {
    mimeType: 'audio/wav',
    bitsPerSecond: 128000,
  },
};

let recording: Audio.Recording | null = null;

export async function startMicRecording(): Promise<void> {
  try {
    const permission = await Audio.requestPermissionsAsync();
    if (!permission.granted) {
      throw new Error('Microphone permission not granted');
    }

    // allowsRecordingIOS: true switches the iOS audio category to allow mic input.
    // DuckOthers keeps the WebView music playing (at slightly lower volume) instead of muting it.
    await Audio.setAudioModeAsync({
      allowsRecordingIOS: true,
      playsInSilentModeIOS: true,
      staysActiveInBackground: true,
      shouldDuckAndroid: true,
      playThroughEarpieceAndroid: false,
      interruptionModeIOS: InterruptionModeIOS.DuckOthers,
      interruptionModeAndroid: InterruptionModeAndroid.DuckOthers,
    });

    recording = new Audio.Recording();
    await recording.prepareToRecordAsync(RECORDING_OPTIONS);
    await recording.startAsync();
  } catch (error) {
    console.error('Failed to start mic recording:', error);
    recording = null;
    throw error;
  }
}

export async function stopMicRecording(): Promise<string | null> {
  if (!recording) return null;

  try {
    await recording.stopAndUnloadAsync();
    const uri = recording.getURI();
    recording = null;

    // Restore audio mode — turn off recording category so music plays at full volume again
    await Audio.setAudioModeAsync({
      allowsRecordingIOS: false,
      playsInSilentModeIOS: true,
      staysActiveInBackground: true,
      shouldDuckAndroid: false,
      playThroughEarpieceAndroid: false,
      interruptionModeIOS: InterruptionModeIOS.DoNotMix,
      interruptionModeAndroid: InterruptionModeAndroid.DoNotMix,
    });

    return uri;
  } catch (error) {
    console.error('Failed to stop mic recording:', error);
    recording = null;
    return null;
  }
}

export function isMicRecording(): boolean {
  return recording !== null;
}

/**
 * Mix a music WAV (base64) with a mic WAV file (URI) into a single WAV.
 * Both are expected to be PCM16 stereo 48kHz.
 * Returns the mixed audio as a base64-encoded WAV string.
 */
export async function mixMusicAndMic(
  musicBase64: string,
  micFileUri: string,
  micVolume: number = 1.0,
): Promise<string> {
  // Read mic file as base64
  const micBase64 = await FileSystem.readAsStringAsync(micFileUri, {
    encoding: FileSystem.EncodingType.Base64,
  });

  // Decode both base64 strings to byte arrays
  const musicBytes = base64ToBytes(musicBase64);
  const micBytes = base64ToBytes(micBase64);

  // Skip WAV headers (44 bytes) to get raw PCM data
  const musicPCM = new Int16Array(musicBytes.buffer, musicBytes.byteOffset + 44, (musicBytes.length - 44) / 2);
  const micPCM = new Int16Array(micBytes.buffer, micBytes.byteOffset + 44, (micBytes.length - 44) / 2);

  // Mix: use the longer track's length
  const outputLength = Math.max(musicPCM.length, micPCM.length);
  const mixed = new Int16Array(outputLength);

  for (let i = 0; i < outputLength; i++) {
    const musicSample = i < musicPCM.length ? musicPCM[i] : 0;
    const micSample = i < micPCM.length ? micPCM[i] * micVolume : 0;
    // Add and clamp to Int16 range
    const sum = musicSample + micSample;
    mixed[i] = Math.max(-32768, Math.min(32767, sum));
  }

  // Build WAV with header
  const sampleRate = 48000;
  const numChannels = 2;
  const dataLength = mixed.length * 2;
  const header = buildWavHeader(dataLength, sampleRate, numChannels);
  const wav = new Uint8Array(44 + dataLength);
  wav.set(new Uint8Array(header), 0);
  wav.set(new Uint8Array(mixed.buffer), 44);

  // Encode to base64
  return bytesToBase64(wav);
}

function buildWavHeader(dataLength: number, sampleRate: number, numChannels: number): ArrayBuffer {
  const byteRate = sampleRate * numChannels * 2;
  const blockAlign = numChannels * 2;
  const header = new ArrayBuffer(44);
  const view = new DataView(header);
  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i));
  };
  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataLength, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, dataLength, true);
  return header;
}

function base64ToBytes(base64: string): Uint8Array {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  const lookup = new Uint8Array(128);
  for (let i = 0; i < chars.length; i++) lookup[chars.charCodeAt(i)] = i;

  // Remove padding
  let len = base64.length;
  while (len > 0 && base64[len - 1] === '=') len--;

  const byteLength = Math.floor((len * 3) / 4);
  const bytes = new Uint8Array(byteLength);
  let p = 0;

  for (let i = 0; i < len; i += 4) {
    const a = lookup[base64.charCodeAt(i)];
    const b = i + 1 < len ? lookup[base64.charCodeAt(i + 1)] : 0;
    const c = i + 2 < len ? lookup[base64.charCodeAt(i + 2)] : 0;
    const d = i + 3 < len ? lookup[base64.charCodeAt(i + 3)] : 0;

    bytes[p++] = (a << 2) | (b >> 4);
    if (p < byteLength) bytes[p++] = ((b & 0xf) << 4) | (c >> 2);
    if (p < byteLength) bytes[p++] = ((c & 3) << 6) | d;
  }

  return bytes;
}

function bytesToBase64(bytes: Uint8Array): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  let result = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i];
    const b = i + 1 < bytes.length ? bytes[i + 1] : 0;
    const c = i + 2 < bytes.length ? bytes[i + 2] : 0;
    result += chars[a >> 2];
    result += chars[((a & 3) << 4) | (b >> 4)];
    result += i + 1 < bytes.length ? chars[((b & 0xf) << 2) | (c >> 6)] : '=';
    result += i + 2 < bytes.length ? chars[c & 0x3f] : '=';
  }
  return result;
}
