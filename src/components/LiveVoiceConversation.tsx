import React, { useState, useRef, useEffect, useCallback } from 'react';
import { safeParseJson } from '../lib/http';
import type { AssistantSpecialty } from '../types/hospital';
import {
  Mic,
  MicOff,
  PhoneOff,
  PhoneCall,
  Volume2,
  VolumeX,
  Send,
  Loader2,
  AlertCircle,
  Clock,
  Stethoscope,
  Smile,
  Pill,
  HeartHandshake,
  ShieldAlert,
  Radio,
  Trash2,
  X,
} from 'lucide-react';

interface TranscriptItem {
  id: string;
  speaker: 'patient' | 'clinician';
  text: string;
  timestamp: number;
}

type VoiceStatus = 'idle' | 'connecting' | 'live' | 'guided' | 'recording' | 'processing';

const VOICE_SPECIALISTS: {
  id: AssistantSpecialty;
  label: string;
  subtitle: string;
  color: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  {
    id: 'general',
    label: 'General Care',
    subtitle: 'Family Medicine Voice Line',
    color: 'from-teal-600 to-emerald-600',
    icon: Stethoscope,
  },
  {
    id: 'dental',
    label: 'Dental Care',
    subtitle: 'Oral Health Voice Line',
    color: 'from-cyan-600 to-teal-600',
    icon: Smile,
  },
  {
    id: 'pharmacy',
    label: 'Pharmacy',
    subtitle: 'Medication Safety Voice Line',
    color: 'from-amber-500 to-orange-500',
    icon: Pill,
  },
  {
    id: 'mental',
    label: 'Mental Calm',
    subtitle: 'Stress & Grounding Voice Line',
    color: 'from-rose-500 to-pink-500',
    icon: HeartHandshake,
  },
  {
    id: 'triage',
    label: 'Symptom Triage',
    subtitle: 'Urgency Assessment Voice Line',
    color: 'from-orange-600 to-rose-600',
    icon: ShieldAlert,
  },
];

function base64ToUint8Array(base64: string): Uint8Array {
  const binary = window.atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return window.btoa(binary);
}

function formatTimer(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const LiveVoiceConversation: React.FC = () => {
  const [specialty, setSpecialty] = useState<AssistantSpecialty>('general');
  const [status, setStatus] = useState<VoiceStatus>('idle');
  const [isMuted, setIsMuted] = useState(false);
  const [speakerEnabled, setSpeakerEnabled] = useState(true);
  const [isClinicianSpeaking, setIsClinicianSpeaking] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [textFallback, setTextFallback] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [waveformBars, setWaveformBars] = useState<number[]>(() => Array(28).fill(14));
  const [transcript, setTranscript] = useState<TranscriptItem[]>([
    {
      id: 'init-voice',
      speaker: 'clinician',
      text: 'Voice Consult Studio is ready. Press Start Voice Session to speak directly, or type a prompt below to hear a spoken clinical reply.',
      timestamp: Date.now(),
    },
  ]);

  const wsRef = useRef<WebSocket | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const playbackCtxRef = useRef<AudioContext | null>(null);
  const nextPlayTimeRef = useRef<number>(0);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const guidedRecorderRef = useRef<MediaRecorder | null>(null);
  const guidedChunksRef = useRef<Blob[]>([]);
  const animFrameRef = useRef<number | null>(null);
  const transcriptEndRef = useRef<HTMLDivElement | null>(null);
  const isMutedRef = useRef(isMuted);
  isMutedRef.current = isMuted;
  const speakerEnabledRef = useRef(speakerEnabled);
  speakerEnabledRef.current = speakerEnabled;

  const activeSpecialist =
    VOICE_SPECIALISTS.find((s) => s.id === specialty) || VOICE_SPECIALISTS[0];

  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [transcript]);

  // Call duration timer while active
  useEffect(() => {
    if (status === 'idle') {
      setElapsedSeconds(0);
      return;
    }
    const timer = window.setInterval(() => {
      setElapsedSeconds((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [status]);

  // Animated 28-bar audio studio waveform (real mic FFT when live/recording, smooth organic voice waves when clinician speaks)
  useEffect(() => {
    let phase = 0;
    const renderBars = () => {
      phase += 0.14;
      if (analyserRef.current && (status === 'live' || status === 'recording') && !isMutedRef.current) {
        const data = new Uint8Array(analyserRef.current.frequencyBinCount);
        analyserRef.current.getByteFrequencyData(data);
        const step = Math.max(1, Math.floor(data.length / 28));
        const nextBars = Array.from({ length: 28 }, (_, i) => {
          const val = data[Math.min(data.length - 1, i * step)] || 0;
          return Math.max(12, Math.min(96, Math.round((val / 255) * 96 + 10)));
        });
        setWaveformBars(nextBars);
      } else if (isClinicianSpeaking || status === 'processing') {
        const nextBars = Array.from({ length: 28 }, (_, i) => {
          const wave = Math.abs(Math.sin(phase + i * 0.42) * Math.cos(phase * 0.65 - i * 0.18));
          return Math.round(18 + wave * 72);
        });
        setWaveformBars(nextBars);
      } else if (status === 'live' || status === 'guided') {
        const nextBars = Array.from({ length: 28 }, (_, i) => {
          const gentle = Math.abs(Math.sin(phase * 0.45 + i * 0.35));
          return Math.round(12 + gentle * 18);
        });
        setWaveformBars(nextBars);
      } else {
        setWaveformBars(Array(28).fill(14));
      }
      animFrameRef.current = window.requestAnimationFrame(renderBars);
    };

    animFrameRef.current = window.requestAnimationFrame(renderBars);
    return () => {
      if (animFrameRef.current) window.cancelAnimationFrame(animFrameRef.current);
    };
  }, [status, isClinicianSpeaking]);

  const stopAudioHardware = useCallback(() => {
    try {
      processorRef.current?.disconnect();
    } catch {}
    processorRef.current = null;
    analyserRef.current = null;
    try {
      streamRef.current?.getTracks().forEach((t) => t.stop());
    } catch {}
    streamRef.current = null;
    try {
      audioCtxRef.current?.close();
    } catch {}
    audioCtxRef.current = null;
  }, []);

  const endVoiceSession = useCallback(() => {
    try {
      wsRef.current?.close();
    } catch {}
    wsRef.current = null;
    try {
      if (guidedRecorderRef.current?.state === 'recording') {
        guidedRecorderRef.current.stop();
      }
    } catch {}
    guidedRecorderRef.current = null;
    stopAudioHardware();
    setIsClinicianSpeaking(false);
    setStatus('idle');
  }, [stopAudioHardware]);

  useEffect(() => {
    return () => {
      endVoiceSession();
      try {
        playbackCtxRef.current?.close();
      } catch {}
    };
  }, [endVoiceSession]);

  // Play PCM 24kHz audio chunks from real-time Live WebSocket
  const playPcmChunk = async (base64Pcm: string) => {
    if (!speakerEnabledRef.current) return;
    try {
      if (!playbackCtxRef.current || playbackCtxRef.current.state === 'closed') {
        playbackCtxRef.current = new AudioContext({ sampleRate: 24000 });
        nextPlayTimeRef.current = playbackCtxRef.current.currentTime;
      }
      const ctx = playbackCtxRef.current;
      if (ctx.state === 'suspended') await ctx.resume();

      const bytes = base64ToUint8Array(base64Pcm);
      const samples = new Int16Array(bytes.buffer, bytes.byteOffset, bytes.byteLength / 2);
      const floatSamples = new Float32Array(samples.length);
      for (let i = 0; i < samples.length; i++) {
        floatSamples[i] = samples[i] / 32768;
      }

      const audioBuffer = ctx.createBuffer(1, floatSamples.length, 24000);
      audioBuffer.getChannelData(0).set(floatSamples);

      const src = ctx.createBufferSource();
      src.buffer = audioBuffer;
      src.connect(ctx.destination);

      const startAt = Math.max(ctx.currentTime, nextPlayTimeRef.current);
      src.start(startAt);
      nextPlayTimeRef.current = startAt + audioBuffer.duration;
      setIsClinicianSpeaking(true);
      src.onended = () => {
        if (ctx.currentTime >= nextPlayTimeRef.current - 0.05) {
          setIsClinicianSpeaking(false);
        }
      };
    } catch {
      // ignore playback decode glitch
    }
  };

  // Play WAV/audio base64 returned by Guided Voice Turn endpoint (or browser speech synthesis backup)
  const playGuidedReplyAudio = async (audioBase64: string | null, fallbackText: string) => {
    if (!speakerEnabledRef.current) return;

    if (audioBase64) {
      try {
        const audio = new Audio(`data:audio/wav;base64,${audioBase64}`);
        setIsClinicianSpeaking(true);
        audio.onended = () => setIsClinicianSpeaking(false);
        audio.onerror = () => setIsClinicianSpeaking(false);
        await audio.play();
        return;
      } catch {
        setIsClinicianSpeaking(false);
      }
    }

    if (typeof window !== 'undefined' && 'speechSynthesis' in window && fallbackText) {
      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(fallbackText);
        utter.rate = 0.98;
        utter.onstart = () => setIsClinicianSpeaking(true);
        utter.onend = () => setIsClinicianSpeaking(false);
        window.speechSynthesis.speak(utter);
      } catch {
        setIsClinicianSpeaking(false);
      }
    }
  };

  // Activate Guided Voice Mode (works reliably on every host & Vercel serverless)
  const activateGuidedMode = useCallback(
    (notice?: string) => {
      stopAudioHardware();
      setStatus('guided');
      if (notice) setErrorMsg(null);
    },
    [stopAudioHardware]
  );

  // Start Live Real-Time Voice Consult (auto-falls back to Active Guided Voice if WS unavailable)
  const startVoiceSession = async () => {
    setErrorMsg(null);
    setStatus('connecting');

    try {
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${protocol}//${window.location.host}/ws/voice-consult?specialty=${encodeURIComponent(
        specialty
      )}`;

      let connected = false;
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      const wsTimeout = window.setTimeout(() => {
        if (!connected) {
          try {
            ws.close();
          } catch {}
          activateGuidedMode();
        }
      }, 3200);

      ws.onmessage = async (event) => {
        try {
          const msg = JSON.parse(event.data);
          if (msg.type === 'ready') {
            connected = true;
            window.clearTimeout(wsTimeout);
            // Attach microphone stream for live PCM streaming
            try {
              const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
              streamRef.current = stream;
              const ctx = new AudioContext({ sampleRate: 16000 });
              audioCtxRef.current = ctx;
              const source = ctx.createMediaStreamSource(stream);
              const analyser = ctx.createAnalyser();
              analyser.fftSize = 128;
              analyserRef.current = analyser;

              const processor = ctx.createScriptProcessor(4096, 1, 1);
              processorRef.current = processor;
              processor.onaudioprocess = (ev) => {
                if (isMutedRef.current || ws.readyState !== WebSocket.OPEN) return;
                const inputData = ev.inputBuffer.getChannelData(0);
                const pcm16 = new Int16Array(inputData.length);
                for (let i = 0; i < inputData.length; i++) {
                  const s = Math.max(-1, Math.min(1, inputData[i]));
                  pcm16[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
                }
                ws.send(
                  JSON.stringify({
                    type: 'audio',
                    audio: arrayBufferToBase64(pcm16.buffer),
                  })
                );
              };

              source.connect(analyser);
              analyser.connect(processor);
              processor.connect(ctx.destination);
              setStatus('live');
            } catch {
              activateGuidedMode();
            }
          } else if (msg.type === 'audio' && msg.audio) {
            playPcmChunk(msg.audio);
          } else if (msg.type === 'inputTranscript' && msg.text) {
            setTranscript((prev) => {
              const last = prev[prev.length - 1];
              if (last && last.speaker === 'patient' && Date.now() - last.timestamp < 4000) {
                return [
                  ...prev.slice(0, -1),
                  { ...last, text: `${last.text} ${msg.text}`.trim(), timestamp: Date.now() },
                ];
              }
              return [
                ...prev,
                { id: `p-${Date.now()}`, speaker: 'patient', text: msg.text, timestamp: Date.now() },
              ];
            });
          } else if (msg.type === 'outputTranscript' && msg.text) {
            setTranscript((prev) => {
              const last = prev[prev.length - 1];
              if (last && last.speaker === 'clinician' && Date.now() - last.timestamp < 5000) {
                return [
                  ...prev.slice(0, -1),
                  { ...last, text: `${last.text} ${msg.text}`.trim(), timestamp: Date.now() },
                ];
              }
              return [
                ...prev,
                {
                  id: `c-${Date.now()}`,
                  speaker: 'clinician',
                  text: msg.text,
                  timestamp: Date.now(),
                },
              ];
            });
          } else if (msg.type === 'error') {
            window.clearTimeout(wsTimeout);
            if (!connected) {
              activateGuidedMode();
            } else {
              setErrorMsg(msg.error || 'Voice stream interrupted — switched to Guided Voice.');
              activateGuidedMode();
            }
          }
        } catch {
          // ignore malformed frames
        }
      };

      ws.onerror = () => {
        window.clearTimeout(wsTimeout);
        if (!connected) activateGuidedMode();
      };

      ws.onclose = () => {
        window.clearTimeout(wsTimeout);
        if (!connected) activateGuidedMode();
      };
    } catch {
      activateGuidedMode();
    }
  };

  // Send a Guided Voice Turn (audio base64 OR typed text) to /api/clinical/voice-turn
  const submitGuidedTurn = async (payload: {
    audioBase64?: string;
    mimeType?: string;
    textInput?: string;
  }) => {
    setErrorMsg(null);
    setStatus('processing');

    try {
      const historyPayload = transcript
        .filter((t) => t.id !== 'init-voice')
        .slice(-8)
        .map((t) => ({ speaker: t.speaker, text: t.text }));

      const res = await fetch('/api/clinical/voice-turn', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...payload,
          specialty,
          history: historyPayload,
        }),
      });

      const parsed = await safeParseJson<{
        patientTranscript?: string;
        clinicianText?: string;
        audioWavBase64?: string | null;
        error?: string;
      }>(res, 'Could not complete voice consultation turn.');

      if (!parsed.ok || !parsed.data) {
        throw new Error(parsed.error || 'Voice consultation unavailable right now.');
      }

      const now = Date.now();
      const newItems: TranscriptItem[] = [];
      if (parsed.data.patientTranscript) {
        newItems.push({
          id: `p-${now}`,
          speaker: 'patient',
          text: parsed.data.patientTranscript,
          timestamp: now,
        });
      }
      if (parsed.data.clinicianText) {
        newItems.push({
          id: `c-${now + 1}`,
          speaker: 'clinician',
          text: parsed.data.clinicianText,
          timestamp: now + 1,
        });
      }
      if (newItems.length > 0) {
        setTranscript((prev) => [...prev, ...newItems]);
      }

      setStatus('guided');
      if (parsed.data.clinicianText) {
        await playGuidedReplyAudio(parsed.data.audioWavBase64 || null, parsed.data.clinicianText);
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to reach voice consult service.');
      setStatus('guided');
    }
  };

  // Push-to-Speak Microphone Button in Guided Voice Mode
  const handleToggleGuidedMic = async () => {
    if (status === 'recording') {
      guidedRecorderRef.current?.stop();
      return;
    }

    setErrorMsg(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const ctx = new AudioContext();
      audioCtxRef.current = ctx;
      const src = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 128;
      src.connect(analyser);
      analyserRef.current = analyser;

      const mimeType = MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : 'audio/mp4';
      const recorder = new MediaRecorder(stream, { mimeType });
      guidedChunksRef.current = [];

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) guidedChunksRef.current.push(ev.data);
      };

      recorder.onstop = async () => {
        stopAudioHardware();
        const blob = new Blob(guidedChunksRef.current, { type: mimeType });
        if (blob.size < 250) {
          setStatus('guided');
          return;
        }
        const reader = new FileReader();
        const base64: string = await new Promise((resolve, reject) => {
          reader.onloadend = () => resolve(String(reader.result || '').split(',')[1] || '');
          reader.onerror = reject;
          reader.readAsDataURL(blob);
        });
        await submitGuidedTurn({ audioBase64: base64, mimeType });
      };

      guidedRecorderRef.current = recorder;
      recorder.start();
      setStatus('recording');
    } catch {
      setErrorMsg('Allow microphone access to speak, or type a message below to receive a spoken reply.');
      setStatus('guided');
    }
  };

  const handleSendTextToVoice = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = textFallback.trim();
    if (!trimmed || status === 'processing') return;
    setTextFallback('');

    if (status === 'live' && wsRef.current?.readyState === WebSocket.OPEN) {
      setTranscript((prev) => [
        ...prev,
        { id: `p-${Date.now()}`, speaker: 'patient', text: trimmed, timestamp: Date.now() },
      ]);
      wsRef.current.send(JSON.stringify({ type: 'text', text: trimmed }));
      return;
    }

    await submitGuidedTurn({ textInput: trimmed });
  };

  const ActiveIcon = activeSpecialist.icon;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      {/* Left: Warm Interactive Voice Studio Console */}
      <div className="lg:col-span-7 rounded-2xl overflow-hidden border border-teal-900/20 dark:border-slate-800 bg-gradient-to-br from-slate-950 via-teal-950 to-slate-950 text-white shadow-lg flex flex-col justify-between">
        {/* Top Specialist Bar & Call Timer */}
        <div className="p-5 sm:p-6 border-b border-white/10 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div
                className={`h-11 w-11 rounded-xl bg-gradient-to-br ${activeSpecialist.color} flex items-center justify-center shadow-md`}
              >
                <ActiveIcon className="h-5 w-5 text-white" />
              </div>
              <div>
                <h3 className="text-base font-bold text-white leading-tight">
                  {activeSpecialist.label} Voice Studio
                </h3>
                <p className="text-xs text-teal-200/90">{activeSpecialist.subtitle}</p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-white/10 border border-white/15 font-mono text-xs tabular-nums text-amber-200">
                <Clock className="h-3.5 w-3.5" />
                <span>{formatTimer(elapsedSeconds)}</span>
              </span>
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold ${
                  status === 'live'
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/30'
                    : status === 'guided' || status === 'recording' || status === 'processing'
                    ? 'bg-amber-500/20 text-amber-200 border border-amber-400/30'
                    : 'bg-white/10 text-slate-300 border border-white/15'
                }`}
              >
                <Radio className="h-3 w-3" />
                <span>
                  {status === 'live'
                    ? 'Live Audio'
                    : status === 'recording'
                    ? 'Listening…'
                    : status === 'processing'
                    ? 'Responding…'
                    : status === 'guided'
                    ? 'Voice Active'
                    : status === 'connecting'
                    ? 'Connecting…'
                    : 'Standby'}
                </span>
              </span>
            </div>
          </div>

          {/* 5 Specialist Quick Pills */}
          <div className="flex flex-wrap gap-1.5">
            {VOICE_SPECIALISTS.map((spec) => {
              const Icon = spec.icon;
              const selected = spec.id === specialty;
              return (
                <button
                  key={spec.id}
                  type="button"
                  onClick={() => {
                    if (status !== 'idle') endVoiceSession();
                    setSpecialty(spec.id);
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                    selected
                      ? 'bg-white text-slate-950 shadow-sm'
                      : 'bg-white/10 text-teal-100 hover:bg-white/20'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{spec.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Center: Live 28-Bar Audio Waveform Studio Visualizer */}
        <div className="px-6 py-10 flex flex-col items-center justify-center gap-5">
          <div className="w-full max-w-md h-28 flex items-center justify-center gap-1.5">
            {waveformBars.map((height, idx) => {
              const isWarmZone = idx > 8 && idx < 20;
              return (
                <div
                  key={idx}
                  style={{ height: `${height}%` }}
                  className={`w-2 rounded-full transition-all duration-100 ${
                    status === 'recording'
                      ? 'bg-gradient-to-t from-rose-500 to-amber-300'
                      : isClinicianSpeaking
                      ? 'bg-gradient-to-t from-amber-500 to-yellow-300'
                      : isWarmZone
                      ? 'bg-gradient-to-t from-teal-500 to-emerald-300'
                      : 'bg-teal-400/60'
                  }`}
                />
              );
            })}
          </div>

          <div className="text-center space-y-1">
            <p className="text-sm font-semibold text-white">
              {status === 'idle'
                ? 'Ready for Voice Consultation'
                : status === 'connecting'
                ? 'Opening encrypted voice line…'
                : status === 'recording'
                ? 'Listening — tap the mic again when finished speaking'
                : status === 'processing'
                ? 'Preparing spoken clinical response…'
                : isClinicianSpeaking
                ? `${activeSpecialist.label} Specialist is speaking…`
                : status === 'live'
                ? isMuted
                  ? 'Microphone muted'
                  : 'Live line open — speak naturally'
                : 'Voice Active — tap Speak or type below for a spoken response'}
            </p>
            <p className="text-xs text-teal-200/80">
              Concise 2–3 sentence spoken guidance · Zero repetitive greetings
            </p>
          </div>
        </div>

        {/* Bottom Ergonomic Studio Controls */}
        <div className="p-5 sm:p-6 bg-slate-950/65 border-t border-white/10 space-y-4">
          <div className="flex flex-wrap items-center justify-center gap-3">
            {status === 'idle' ? (
              <button
                type="button"
                onClick={startVoiceSession}
                className="h-12 px-7 rounded-xl bg-gradient-to-r from-teal-500 to-emerald-500 hover:from-teal-400 hover:to-emerald-400 text-slate-950 font-bold text-sm inline-flex items-center gap-2.5 shadow-lg transition-all cursor-pointer"
              >
                <PhoneCall className="h-4 w-4" />
                <span>Start Active Voice Consult</span>
              </button>
            ) : (
              <>
                {status === 'live' ? (
                  <button
                    type="button"
                    onClick={() => setIsMuted((m) => !m)}
                    className={`h-12 px-5 rounded-xl font-semibold text-sm inline-flex items-center gap-2 transition-colors cursor-pointer ${
                      isMuted
                        ? 'bg-amber-500 text-slate-950'
                        : 'bg-white/15 hover:bg-white/25 text-white border border-white/20'
                    }`}
                  >
                    {isMuted ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                    <span>{isMuted ? 'Unmute Mic' : 'Mute Mic'}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={status === 'connecting' || status === 'processing'}
                    onClick={handleToggleGuidedMic}
                    className={`h-12 px-6 rounded-xl font-bold text-sm inline-flex items-center gap-2 shadow-md transition-all cursor-pointer disabled:opacity-50 ${
                      status === 'recording'
                        ? 'bg-rose-500 hover:bg-rose-600 text-white'
                        : 'bg-gradient-to-r from-amber-400 to-orange-400 hover:from-amber-300 hover:to-orange-300 text-slate-950'
                    }`}
                  >
                    {status === 'processing' ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Mic className="h-4 w-4" />
                    )}
                    <span>
                      {status === 'recording'
                        ? 'Send Spoken Question'
                        : status === 'processing'
                        ? 'Processing…'
                        : 'Tap to Speak'}
                    </span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setSpeakerEnabled((s) => !s)}
                  title={speakerEnabled ? 'Mute voice output' : 'Enable voice output'}
                  className="h-12 w-12 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-white flex items-center justify-center cursor-pointer"
                >
                  {speakerEnabled ? (
                    <Volume2 className="h-5 w-5 text-teal-300" />
                  ) : (
                    <VolumeX className="h-5 w-5 text-slate-400" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={endVoiceSession}
                  className="h-12 px-5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-semibold text-sm inline-flex items-center gap-2 cursor-pointer"
                >
                  <PhoneOff className="h-4 w-4" />
                  <span>End Session</span>
                </button>
              </>
            )}
          </div>

          {errorMsg && (
            <div className="rounded-xl bg-rose-500/20 border border-rose-400/35 px-3 py-2 text-xs text-rose-100 flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5">
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                <span>{errorMsg}</span>
              </span>
              <button
                type="button"
                onClick={() => setErrorMsg(null)}
                className="text-rose-200 cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Right: Live Dual-Speaker Transcript & Instant Spoken Prompt Input */}
      <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm flex flex-col overflow-hidden">
        <div className="px-4 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-amber-50/50 dark:bg-slate-900 flex items-center justify-between">
          <div>
            <h4 className="text-sm font-bold text-slate-900 dark:text-white">
              Live Voice Transcript
            </h4>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Spoken conversation captions in real time
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              setTranscript([
                {
                  id: 'init-voice',
                  speaker: 'clinician',
                  text: 'Transcript cleared. Start speaking or send a question below.',
                  timestamp: Date.now(),
                },
              ])
            }
            title="Clear transcript"
            className="h-8 w-8 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-rose-600 flex items-center justify-center cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="flex-1 min-h-[300px] max-h-[380px] overflow-y-auto p-4 space-y-3 bg-[#FCFBF8] dark:bg-slate-950/60">
          {transcript.map((item) => {
            const isPatient = item.speaker === 'patient';
            return (
              <div
                key={item.id}
                className={`flex flex-col ${isPatient ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[90%] rounded-xl px-3.5 py-2.5 text-xs leading-relaxed ${
                    isPatient
                      ? 'bg-teal-700 text-white'
                      : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-100'
                  }`}
                >
                  <div
                    className={`text-[10px] font-bold uppercase tracking-wider mb-1 ${
                      isPatient ? 'text-teal-200' : 'text-amber-700 dark:text-amber-400'
                    }`}
                  >
                    {isPatient ? 'You' : `${activeSpecialist.label} Voice`}
                  </div>
                  <p>{item.text}</p>
                </div>
              </div>
            );
          })}
          <div ref={transcriptEndRef} />
        </div>

        {/* Instant Spoken Reply Input (also works without mic!) */}
        <form
          onSubmit={handleSendTextToVoice}
          className="p-3.5 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center gap-2"
        >
          <input
            type="text"
            value={textFallback}
            onChange={(e) => setTextFallback(e.target.value)}
            placeholder="Or type here for a spoken voice reply…"
            className="flex-1 h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-teal-600"
          />
          <button
            type="submit"
            disabled={!textFallback.trim() || status === 'processing'}
            className="h-10 px-4 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            {status === 'processing' ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Send className="h-3.5 w-3.5" />
            )}
            <span>Speak</span>
          </button>
        </form>
      </div>
    </div>
  );
};
