
import React, { forwardRef, useImperativeHandle, useRef, useMemo } from 'react';
import { WebView } from 'react-native-webview';
import { Prompt } from './types';

interface EngineBridgeProps {
  apiKey: string;
  initialPrompts: Map<string, Prompt>;
  onStateChange: (state: any) => void;
  onAudioLevel: (level: number) => void;
  onToast: (msg: string) => void;
  onRecordingComplete?: (payload: string | { base64: string; format: string }) => void;
  onRecordingStateChange?: (isRecording: boolean) => void;
}

const EngineBridge = forwardRef(({ apiKey, initialPrompts, onStateChange, onAudioLevel, onToast, onRecordingComplete, onRecordingStateChange }: EngineBridgeProps, ref) => {
  const webViewRef = useRef<WebView>(null);
  
  // Memoize initial prompts so WebView doesn't reload when prompts change
  const memoizedInitialPrompts = useRef(initialPrompts).current;

  useImperativeHandle(ref, () => ({
    togglePlay: () => {
      console.log("[Native] togglePlay called");
      webViewRef.current?.injectJavaScript(`
        console.log("[WebView] Calling window.helper.playPause()");
        if (window.helper) window.helper.playPause(); 
        else console.log("[WebView] window.helper not defined");
        true;
      `);
    },
    updatePrompt: (id: string, weight: number, text?: string) => {
      // console.log(`[Native] updatePrompt: ${id} ${weight}`);
      webViewRef.current?.injectJavaScript(`
        console.log("[WebView] updatePrompt caught for ${id}");
        if (window.prompts && window.helper) {
          const p = window.prompts.get("${id}");
          if (p) {
            p.weight = ${weight};
            if (${text ? 'true' : 'false'}) p.text = "${text}";
            window.helper._queueUpdate();
            console.log("[WebView] updated prompt " + p.text + " to " + p.weight);
          } else {
            console.log("[WebView] Prompt not found in map: ${id}");
          }
        } else {
          console.log("[WebView] Missing prompts/helper");
        }
        true;
      `);
    },
    setStyle: (style: string, newPromptsMap: Map<string, Prompt>) => {
      const promptsObj = Object.fromEntries(newPromptsMap);
      webViewRef.current?.injectJavaScript(`
        console.log("[WebView] setStyle: ${style}");
        window.prompts = new Map(Object.entries(${JSON.stringify(promptsObj)}));
        if(window.helper) {
          window.helper.setStyle("${style}");
          window.helper._queueUpdate();
        }
        true;
      `);
    },
    setTempo: (bpm: number) => webViewRef.current?.injectJavaScript(`if(window.helper) window.helper.setTempo(${bpm}); true;`),
    setKey: (key: string) => webViewRef.current?.injectJavaScript(`if(window.helper) window.helper.setKey("${key}"); true;`),
    setReverb: (val: number) => webViewRef.current?.injectJavaScript(`if(window.helper) window.helper.setReverb(${val}); true;`),
    setEcho: (val: number) => webViewRef.current?.injectJavaScript(`if(window.helper) window.helper.setEcho(${val}); true;`),
    setFilter: (val: number) => webViewRef.current?.injectJavaScript(`if(window.helper) window.helper.setFilter(${val}); true;`),
    startRecording: () => webViewRef.current?.injectJavaScript(`if(window.helper) window.helper.startRecording(); true;`),
    stopRecording: () => webViewRef.current?.injectJavaScript(`if(window.helper) window.helper.stopRecording(); true;`),
  }));

  // Memoize HTML content to prevent WebView reload on parent re-renders
  const htmlContent = useMemo(() => `
    <!DOCTYPE html>
    <html>
    <head>
      <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
      <script type="importmap">{ "imports": { "@google/genai": "https://esm.sh/@google/genai@^1.0.0" } }</script>
    </head>
    <body>
      <script type="module">
        // Helper functions defined globally
        const sendToNative = (type, payload) => {
          if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(JSON.stringify({ type, payload }));
        };

        const originalLog = console.log;
        const originalError = console.error;
        console.log = (...args) => { sendToNative('LOG', args.join(' ')); originalLog.apply(console, args); };
        console.error = (...args) => { sendToNative('LOG', '[ERROR] ' + args.join(' ')); originalError.apply(console, args); };

        window.onerror = (message, source, lineno, colno, error) => {
          sendToNative('TOAST', "JS Error: " + message);
        };

        const decode = (base64) => {
          const binaryString = atob(base64);
          const bytes = new Uint8Array(binaryString.length);
          for (let i = 0; i < binaryString.length; i++) bytes[i] = binaryString.charCodeAt(i);
          return bytes;
        };

        const decodeAudioData = async (data, ctx, sampleRate, numChannels) => {
          const buffer = ctx.createBuffer(numChannels, data.length / 2 / numChannels, sampleRate);
          const dataInt16 = new Int16Array(data.buffer);
          const dataFloat32 = new Float32Array(dataInt16.length);
          for (let i = 0; i < dataInt16.length; i++) dataFloat32[i] = dataInt16[i] / 32768.0;
          for (let i = 0; i < numChannels; i++) {
            const channel = dataFloat32.filter((_, index) => index % numChannels === i);
            buffer.copyToChannel(channel, i);
          }
          return buffer;
        };

        // Main Logic encapsulated in async IIFE to catch load errors
        (async () => {
          try {
            console.log("Starting GenAI Import...");
            const { GoogleGenAI } = await import("@google/genai");
            console.log("GenAI Imported Successfully");

            function throttle(func, delay) {
              let lastCall = -Infinity;
              let lastResult;
              return (...args) => {
                const now = Date.now();
                if (now - lastCall >= delay) {
                  lastResult = func(...args);
                  lastCall = now;
                }
                return lastResult;
              };
            }

            class LiveMusicHelper {
              constructor(ai, model) {
                this.ai = ai;
                this.model = model;
                // Lyria outputs 48kHz stereo audio
                this.audioContext = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: 48000 });
                
                // Nodes
                this.outputNode = this.audioContext.createGain();
                this.filterNode = this.audioContext.createBiquadFilter();
                this.filterNode.type = 'lowpass';
                this.filterNode.frequency.value = 20000;

                this.dryGain = this.audioContext.createGain();
                this.wetGain = this.audioContext.createGain();
                this.reverbNode = this.audioContext.createConvolver();
                this.reverbNode.buffer = this.createImpulse(2.5, 2.0);
                this.wetGain.gain.value = 0;

                this.delayNode = this.audioContext.createDelay(1.0);
                this.delayNode.delayTime.value = 0.375;
                this.feedbackGain = this.audioContext.createGain();
                this.feedbackGain.gain.value = 0;
                this.echoWetGain = this.audioContext.createGain();
                this.echoWetGain.gain.value = 0;

                // Mixer and recording tap (same signal as speakers)
                this.mixerNode = this.audioContext.createGain();
                this.mixerNode.gain.value = 1;
                this.mediaStreamDestination = this.audioContext.createMediaStreamDestination();

                // Chain
                this.outputNode.connect(this.filterNode);
                this.filterNode.connect(this.dryGain);
                this.filterNode.connect(this.reverbNode);
                this.reverbNode.connect(this.wetGain);
                this.filterNode.connect(this.delayNode);
                this.delayNode.connect(this.feedbackGain);
                this.feedbackGain.connect(this.delayNode);
                this.delayNode.connect(this.echoWetGain);

                this.dryGain.connect(this.mixerNode);
                this.wetGain.connect(this.mixerNode);
                this.echoWetGain.connect(this.mixerNode);
                this.mixerNode.connect(this.audioContext.destination);
                this.mixerNode.connect(this.mediaStreamDestination);

                this.analyser = this.audioContext.createAnalyser();
                this.outputNode.connect(this.analyser);
                
                // State
                this.nextStartTime = 0;
                this.playbackState = 'stopped';
                this.mediaRecorder = null;
                this.recordedChunks = [];
                this.recordingWavBuffer = [];
                this.scriptProcessor = null;
                this.session = null;
                this.tempo = 90;
                this.key = 'C Minor';
                this.currentStyle = 'Hip Hop';

                // Prompt update timeout for debouncing
                this._promptUpdateTimeout = null;

                setInterval(() => {
                  if (this.playbackState === 'playing') {
                    const data = new Uint8Array(this.analyser.frequencyBinCount);
                    this.analyser.getByteFrequencyData(data);
                    const avg = data.reduce((a, b) => a + b, 0) / data.length;
                    sendToNative('AUDIO_LEVEL', avg / 255);
                  }
                }, 30);
              }

              createImpulse(duration, decay) {
                const length = this.audioContext.sampleRate * duration;
                const impulse = this.audioContext.createBuffer(2, length, this.audioContext.sampleRate);
                for (let i = 0; i < 2; i++) {
                  const channel = impulse.getChannelData(i);
                  for (let j = 0; j < length; j++) channel[j] = (Math.random() * 2 - 1) * Math.pow(1 - j / length, decay);
                }
                return impulse;
              }

              setTempo(bpm) { 
                this.tempo = bpm;
                this._queueUpdate();
              }
              setKey(k) { 
                this.key = k;
                this._queueUpdate();
              }
              setStyle(s) { 
                this.currentStyle = s;
                this._queueUpdate();
              }
              
              _queueUpdate() {
                // Debounce updates
                if (this._updateTimeout) clearTimeout(this._updateTimeout);
                this._updateTimeout = setTimeout(() => {
                  this._sendUpdate();
                }, 250);
              }
              
              _sendUpdate() {
                if (!this.session || this.playbackState !== 'playing') return;
                
                // Build prompts with CLAMPED weights (0 to 1)
                const prompts = Array.from(window.prompts.values())
                  .filter(p => p.weight > 0 && p.text !== 'Add prompt...')
                  .map(p => ({ 
                    text: p.text, 
                    weight: Math.min(1.0, Math.max(0, p.weight))  // CLAMP 0-1
                  }));
                
                prompts.push({ text: this.currentStyle + " style music", weight: 1.0 });
                prompts.push({ text: "Key of " + this.key, weight: 0.8 });
                
                // Fire and forget - don't await, don't let errors propagate
                console.log("Sending update...");
                Promise.resolve().then(() => {
                  try {
                    this.session?.setWeightedPrompts?.({ weightedPrompts: prompts });
                  } catch (e) {
                    // Silently ignore
                  }
                }).catch(() => {});
              }
              setReverb(v) { 
                this.wetGain.gain.setTargetAtTime(v, this.audioContext.currentTime, 0.1);
                this.dryGain.gain.setTargetAtTime(1 - v * 0.3, this.audioContext.currentTime, 0.1);
              }
              setEcho(v) {
                this.echoWetGain.gain.setTargetAtTime(v * 0.6, this.audioContext.currentTime, 0.1);
                this.feedbackGain.gain.setTargetAtTime(v * 0.7, this.audioContext.currentTime, 0.1);
              }
              setFilter(v) {
                const freq = 200 * Math.pow(100, v);
                this.filterNode.frequency.setTargetAtTime(freq, this.audioContext.currentTime, 0.1);
              }

              async connect() {
                const apiKey = "${apiKey}";
                if (!apiKey || apiKey === 'your_gemini_api_key_here') {
                  throw new Error("Missing API key. Set EXPO_PUBLIC_API_KEY in .env file");
                }
                console.log("Connecting to Lyria RealTime...");
                console.log("Model:", this.model);
                
                if (!this.ai?.live?.music?.connect) {
                  throw new Error("ai.live.music.connect is not available - check SDK version");
                }
                
                const timeoutPromise = new Promise((_, reject) => {
                  setTimeout(() => reject(new Error("Connection timeout after 15s")), 15000);
                });
                
                console.log("Calling ai.live.music.connect...");
                const connectPromise = this.ai.live.music.connect({
                  model: this.model,
                  callbacks: {
                    onopen: () => {
                      console.log("Lyria connected!");
                      sendToNative('TOAST', "Connected to Lyria");
                    },
                    onmessage: async (message) => {
                      try {
                        // Handle audio chunks from Lyria
                        if (message.serverContent?.audioChunks) {
                          for (const chunk of message.serverContent.audioChunks) {
                            const audioData = decode(chunk.data);
                            // Lyria returns 48kHz stereo PCM16
                            const buffer = await decodeAudioData(audioData, this.audioContext, 48000, 2);
                            const source = this.audioContext.createBufferSource();
                            source.buffer = buffer;
                            source.connect(this.outputNode);
                            
                            // Gapless scheduling
                            const startTime = Math.max(this.nextStartTime, this.audioContext.currentTime);
                            source.start(startTime);
                            this.nextStartTime = startTime + buffer.duration;
                            
                            if (this.playbackState === 'loading') {
                              this.playbackState = 'playing';
                              sendToNative('STATE_CHANGE', 'playing');
                            }
                          }
                        }
                      } catch (err) {
                        console.error("Error processing audio:", err);
                      }
                    },
                    onclose: (event) => {
                      console.log("Lyria stream closed. Code:", event?.code);
                      if (this.playbackState !== 'stopped') {
                        sendToNative('TOAST', "Music stopped");
                        this.stop();
                      }
                    },
                    onerror: (err) => { 
                      console.error("Lyria error:", err);
                    },
                  }
                });
                
                return Promise.race([connectPromise, timeoutPromise]);
              }

              stop() {
                this.playbackState = 'stopped';
                try { 
                  this.session?.stop?.();
                  this.session?.close?.();
                } catch(e) {}
                this.session = null;
                this.nextStartTime = 0;
                sendToNative('STATE_CHANGE', 'stopped');
              }

              _buildWavHeader(dataLength, sampleRate, numChannels) {
                const byteRate = sampleRate * numChannels * 2;
                const blockAlign = numChannels * 2;
                const header = new ArrayBuffer(44);
                const view = new DataView(header);
                const writeStr = (offset, str) => { for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i)); };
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

              startRecording() {
                if (this.scriptProcessor) return;
                try {
                  this.recordingWavBuffer = [];
                  const bufferSize = 4096;
                  const numChannels = 2;
                  this.scriptProcessor = this.audioContext.createScriptProcessor(bufferSize, numChannels, numChannels);
                  this.mixerNode.connect(this.scriptProcessor);
                  this.scriptProcessor.connect(this.audioContext.destination);
                  const sampleRate = this.audioContext.sampleRate;
                  this.scriptProcessor.onaudioprocess = (e) => {
                    const inputL = e.inputBuffer.getChannelData(0);
                    const inputR = e.inputBuffer.getChannelData(1);
                    const block = new Int16Array(inputL.length + inputR.length);
                    for (let i = 0; i < inputL.length; i++) {
                      block[i * 2] = Math.max(-32768, Math.min(32767, inputL[i] * 32767));
                      block[i * 2 + 1] = Math.max(-32768, Math.min(32767, inputR[i] * 32767));
                    }
                    this.recordingWavBuffer.push(block);
                  };
                  sendToNative('RECORDING_STATE', true);
                } catch (e) {
                  console.error('Start recording failed:', e);
                  sendToNative('TOAST', 'Recording failed to start');
                }
              }

              stopRecording() {
                if (!this.scriptProcessor) return;
                try {
                  this.mixerNode.disconnect(this.scriptProcessor);
                  this.scriptProcessor.disconnect(this.audioContext.destination);
                  this.scriptProcessor.onaudioprocess = null;
                  const numChannels = 2;
                  const sampleRate = this.audioContext.sampleRate;
                  const totalLength = this.recordingWavBuffer.reduce((acc, b) => acc + b.length, 0);
                  const pcm = new Int16Array(totalLength);
                  let offset = 0;
                  for (const block of this.recordingWavBuffer) {
                    pcm.set(block, offset);
                    offset += block.length;
                  }
                  this.recordingWavBuffer = [];
                  this.scriptProcessor = null;
                  const dataLength = pcm.byteLength;
                  const header = this._buildWavHeader(dataLength, sampleRate, numChannels);
                  const wav = new Uint8Array(44 + dataLength);
                  wav.set(new Uint8Array(header), 0);
                  wav.set(new Uint8Array(pcm.buffer), 44);
                  let binary = '';
                  const chunkSize = 8192;
                  for (let i = 0; i < wav.length; i += chunkSize) {
                    binary += String.fromCharCode.apply(null, wav.subarray(i, i + chunkSize));
                  }
                  const base64 = btoa(binary);
                  sendToNative('RECORDING_COMPLETE', { base64, format: 'wav' });
                } catch (e) {
                  console.error('Stop recording failed:', e);
                  sendToNative('TOAST', 'Recording process failed');
                }
                sendToNative('RECORDING_STATE', false);
              }

              _buildWeightedPrompts() {
                const active = Array.from(window.prompts.values())
                  .filter(p => p.weight > 0 && p.text !== 'Add prompt...')
                  .map(p => ({ 
                    text: p.text, 
                    weight: Math.min(1.0, Math.max(0, p.weight))
                  }));
                
                // Add style and key
                active.push({ text: this.currentStyle + " style music", weight: 1.0 });
                active.push({ text: "Key of " + this.key, weight: 0.8 });
                
                return active;
              }

              async playPause() {
                if (this.playbackState === 'playing' || this.playbackState === 'loading') {
                  this.stop();
                } else {
                  this.playbackState = 'loading';
                  sendToNative('STATE_CHANGE', 'loading');
                  await this.audioContext.resume();
                  try {
                    this.session = await this.connect();
                    console.log("Session connected!");
                    
                    // Set initial prompts (BEFORE play)
                    const prompts = this._buildWeightedPrompts();
                    console.log("Setting prompts:", prompts.map(p => p.text).join(", "));
                    await this.session.setWeightedPrompts({ weightedPrompts: prompts });
                    
                    // Set music config (BEFORE play)
                    await this.session.setMusicGenerationConfig({
                      musicGenerationConfig: {
                        bpm: this.tempo,
                        temperature: 1.0,
                      }
                    });
                    
                    // Start music generation
                    console.log("Starting music at", this.tempo, "BPM...");
                    await this.session.play();
                    
                  } catch (e) {
                    console.error("Connection failed:", e);
                    sendToNative('TOAST', 'Connection Failed: ' + e.message);
                    this.playbackState = 'stopped';
                    sendToNative('STATE_CHANGE', 'stopped');
                  }
                }
              }
            }

            const ai = new GoogleGenAI({ 
              apiKey: "${apiKey}",
              apiVersion: "v1alpha"  // Required for Lyria
            });
            console.log("GoogleGenAI created with v1alpha");
            console.log("ai.live.music exists:", !!ai.live?.music);
            
            // Use Lyria for music generation
            window.helper = new LiveMusicHelper(ai, 'models/lyria-realtime-exp');
            window.prompts = new Map(Object.entries(${JSON.stringify(Object.fromEntries(memoizedInitialPrompts))}));
            console.log("Helper Initialized");
            
          } catch(err) {
            sendToNative('TOAST', "Init Failure: " + err.message);
            console.error(err);
          }
        })();

      </script>
    </body>
    </html>
  `, [apiKey, memoizedInitialPrompts]);

  return (
    <WebView
      ref={webViewRef}
      style={{ width: 0, height: 0, position: 'absolute' }}
      originWhitelist={['*']}
      source={{ html: htmlContent }}
      onMessage={(event) => {
        try {
          const { type, payload } = JSON.parse(event.nativeEvent.data);
          if (type === 'STATE_CHANGE') onStateChange(payload);
          if (type === 'AUDIO_LEVEL') onAudioLevel(payload);
          if (type === 'TOAST') onToast(payload);
          if (type === 'RECORDING_COMPLETE') onRecordingComplete?.(payload);
          if (type === 'RECORDING_STATE') onRecordingStateChange?.(payload);
          if (type === 'LOG') console.log("WebView:", payload);
        } catch (e) { }
      }}
      javaScriptEnabled={true}
      domStorageEnabled={true}
      mediaPlaybackRequiresUserAction={false}
      allowsInlineMediaPlayback={true}
    />
  );
});

export default EngineBridge;
