
import React, { forwardRef, useImperativeHandle, useRef } from 'react';
import { WebView } from 'react-native-webview';
import { Prompt } from './types';

interface EngineBridgeProps {
  apiKey: string;
  initialPrompts: Map<string, Prompt>;
  onStateChange: (state: any) => void;
  onAudioLevel: (level: number) => void;
  onToast: (msg: string) => void;
}

const EngineBridge = forwardRef(({ apiKey, initialPrompts, onStateChange, onAudioLevel, onToast }: EngineBridgeProps, ref) => {
  const webViewRef = useRef<WebView>(null);

  useImperativeHandle(ref, () => ({
    togglePlay: () => webViewRef.current?.injectJavaScript(`window.helper.playPause(); true;`),
    updatePrompt: (id: string, weight: number, text?: string) => {
      webViewRef.current?.injectJavaScript(`
        const p = window.prompts.get("${id}");
        if (p) {
          p.weight = ${weight};
          if (${text ? 'true' : 'false'}) p.text = "${text}";
          window.helper.setWeightedPrompts(window.prompts);
        }
        true;
      `);
    },
    setStyle: (style: string, newPromptsMap: Map<string, Prompt>) => {
      const promptsObj = Object.fromEntries(newPromptsMap);
      webViewRef.current?.injectJavaScript(`
        window.prompts = new Map(Object.entries(${JSON.stringify(promptsObj)}));
        window.helper.setStyle("${style}");
        window.helper.setWeightedPrompts(window.prompts);
        true;
      `);
    },
    setTempo: (bpm: number) => webViewRef.current?.injectJavaScript(`window.helper.setTempo(${bpm}); true;`),
    setKey: (key: string) => webViewRef.current?.injectJavaScript(`window.helper.setKey("${key}"); true;`),
    setReverb: (val: number) => webViewRef.current?.injectJavaScript(`window.helper.setReverb(${val}); true;`),
    setEcho: (val: number) => webViewRef.current?.injectJavaScript(`window.helper.setEcho(${val}); true;`),
    setFilter: (val: number) => webViewRef.current?.injectJavaScript(`window.helper.setFilter(${val}); true;`),
  }));

  const htmlContent = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
      <script type="importmap">{ "imports": { "@google/genai": "https://esm.sh/@google/genai@^1.0.0" } }</script>
    </head>
    <body>
      <script type="module">
        import { GoogleGenAI } from "@google/genai";

        const sendToNative = (type, payload) => {
          if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(JSON.stringify({ type, payload }));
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

            // Chain
            this.outputNode.connect(this.filterNode);
            this.filterNode.connect(this.dryGain);
            this.filterNode.connect(this.reverbNode);
            this.reverbNode.connect(this.wetGain);
            this.filterNode.connect(this.delayNode);
            this.delayNode.connect(this.feedbackGain);
            this.feedbackGain.connect(this.delayNode);
            this.delayNode.connect(this.echoWetGain);

            this.dryGain.connect(this.audioContext.destination);
            this.wetGain.connect(this.audioContext.destination);
            this.echoWetGain.connect(this.audioContext.destination);

            this.analyser = this.audioContext.createAnalyser();
            this.outputNode.connect(this.analyser);
            
            // State
            this.nextStartTime = 0;
            this.playbackState = 'stopped';
            this.session = null;
            this.tempo = 90;
            this.key = 'C Minor';
            this.currentStyle = 'Hip Hop';

            this.setWeightedPrompts = throttle(this._setWeightedPrompts.bind(this), 200);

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

          setTempo(bpm) { this.tempo = bpm; this.setWeightedPrompts(window.prompts); }
          setKey(k) { this.key = k; this.setWeightedPrompts(window.prompts); }
          setStyle(s) { this.currentStyle = s; }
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
            return this.ai.live.music.connect({
              model: this.model,
              callbacks: {
                onmessage: async (e) => {
                  if (e.filteredPrompt) sendToNative('TOAST', "Filtered: " + e.filteredPrompt.text);
                  if (e.serverContent?.audioChunks) {
                    const buffer = await decodeAudioData(decode(e.serverContent.audioChunks[0].data), this.audioContext, 48000, 2);
                    const source = this.audioContext.createBufferSource();
                    source.buffer = buffer;
                    source.connect(this.outputNode);
                    if (this.nextStartTime === 0 || this.nextStartTime < this.audioContext.currentTime) {
                       this.nextStartTime = this.audioContext.currentTime + 1.0;
                    }
                    source.start(this.nextStartTime);
                    this.nextStartTime += buffer.duration;
                    if (this.playbackState === 'loading') {
                        this.playbackState = 'playing';
                        sendToNative('STATE_CHANGE', 'playing');
                    }
                  }
                },
                onerror: (err) => { sendToNative('TOAST', err.message); this.stop(); },
              }
            });
          }

          stop() {
             this.playbackState = 'stopped';
             this.session?.stop();
             this.session = null;
             this.nextStartTime = 0;
             sendToNative('STATE_CHANGE', 'stopped');
          }

          async playPause() {
            if (this.playbackState === 'playing') this.stop();
            else {
              this.playbackState = 'loading';
              sendToNative('STATE_CHANGE', 'loading');
              this.audioContext.resume();
              this.session = await this.connect();
              this.session.play();
              this.setWeightedPrompts(window.prompts);
            }
          }

          _setWeightedPrompts(prompts) {
            if (!this.session) return;
            const active = Array.from(prompts.values())
              .filter(p => p.weight > 0 && p.text !== 'Add prompt...')
              .map(p => ({ text: p.text, weight: p.weight }));
            
            active.push({ text: "Style: " + this.currentStyle, weight: 1.0 });
            active.push({ text: this.tempo + " BPM", weight: 1.0 });
            active.push({ text: "Key: " + this.key, weight: 1.0 });
            
            if (active.length > 0) this.session.setWeightedPrompts({ weightedPrompts: active });
          }
        }

        const ai = new GoogleGenAI({ apiKey: "${apiKey}" });
        window.helper = new LiveMusicHelper(ai, 'lyria-realtime-exp');
        window.prompts = new Map(Object.entries(${JSON.stringify(Object.fromEntries(initialPrompts))}));
      </script>
    </body>
    </html>
  `;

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
        } catch(e) {}
      }}
      javaScriptEnabled={true}
      domStorageEnabled={true}
      mediaPlaybackRequiresUserAction={false}
      allowsInlineMediaPlayback={true}
    />
  );
});

export default EngineBridge;
