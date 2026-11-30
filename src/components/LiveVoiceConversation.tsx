import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Button } from './ui/button';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from './ui/card';
import { Badge } from './ui/badge';
import {
  Mic,
  MicOff,
  PhoneCall,
  PhoneOff,
  Volume2,
  Send,
  AlertCircle,
  AudioLines,
  ShieldCheck,
} from 'lucide-react';

interface TranscriptEntry {
  id: string;
  speaker: 'patient' | 'clinician';
  text: string;
  timestamp: number;
}

function float32ToBase64Pcm16(float32: Float32Array): string {
  const int16 = new Int16Array(float32.length);
  for (let i = 0; i < float32.length; i++) {
    const s = Math.max(-1, Math.min(1, float32[i]));
    int16[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
  }
  const bytes = new Uint8Array(int16.buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64Pcm16ToFloat32(base64: string): Float32Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const int16 = new Int16Array(bytes.buffer);
  const float32 = new Float32Array(int16.length);
  for (let i = 0; i < int16.length; i++) {
    float32[i] = int16[i] / 32768;
  }
  return float32;
}

export const LiveVoiceConversation: React.FC = () => {
  const [status, setStatus] = useState<'idle' | 'connecting' | 'live'>('idle');
  const [isMuted, setIsMuted] = useState(false);
  const [audioLevel, setAudioLevel] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [transcripts, setTranscripts] = useState<TranscriptEntry[]>([]);
  const [textFollowUp, setTextFollowUp] = useState('');

  const wsRef = useRef<WebSocket | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const inputCtxRef = useRef<AudioContext | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const playbackCtxRef = useRef<AudioContext | null>(null);
  const nextStartTimeRef = useRef<number>(0);
  const activeSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const isMutedRef = useRef<boolean>(false);
  const transcriptEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    isMutedRef.current = isMuted;
  }, [isMuted]);

  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [transcripts]);

  const stopQueuedAudio = useCallback(() => {
    activeSourcesRef.current.forEach((src) => {
      try {
        src.stop();
      } catch {}
    });
    activeSourcesRef.current.clear();
    if (playbackCtxRef.current) {
      nextStartTimeRef.current = playbackCtxRef.current.currentTime;
    } else {
      nextStartTimeRef.current = 0;
    }
  }, []);

  const playPcm24k = useCallback((base64Audio: string) => {
    try {
      if (!playbackCtxRef.current) {
        playbackCtxRef.current = new AudioContext({ sampleRate: 24000 });
      }
      const ctx = playbackCtxRef.current;
      if (ctx.state === 'suspended') {
        ctx.resume();
      }

      const samples = base64Pcm16ToFloat32(base64Audio);
      const audioBuffer = ctx.createBuffer(1, samples.length, 24000);
      audioBuffer.getChannelData(0).set(samples);

      const source = ctx.createBufferSource();
      source.buffer = audioBuffer;
      source.connect(ctx.destination);

      const startAt = Math.max(ctx.currentTime, nextStartTimeRef.current);
      source.start(startAt);
      nextStartTimeRef.current = startAt + audioBuffer.duration;

      activeSourcesRef.current.add(source);
      source.onended = () => {
        activeSourcesRef.current.delete(source);
      };
    } catch (err) {
      console.error('Playback error:', err);
    }
  }, []);

  const appendTranscript = useCallback((speaker: 'patient' | 'clinician', text: string) => {
    const clean = text.trim();
    if (!clean) return;
    setTranscripts((prev) => {
      const last = prev[prev.length - 1];
      if (last && last.speaker === speaker && Date.now() - last.timestamp < 4500) {
        return [
          ...prev.slice(0, -1),
          { ...last, text: `${last.text} ${clean}`.replace(/\s+/g, ' '), timestamp: Date.now() },
        ];
      }
      return [
        ...prev,
        { id: `tr-${Date.now()}-${Math.random()}`, speaker, text: clean, timestamp: Date.now() },
      ];
    });
  }, []);

  const endSession = useCallback(() => {
    stopQueuedAudio();

    if (processorRef.current) {
      try {
        processorRef.current.disconnect();
      } catch {}
      processorRef.current = null;
    }
    if (inputCtxRef.current) {
      try {
        inputCtxRef.current.close();
      } catch {}
      inputCtxRef.current = null;
    }
    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach((t) => t.stop());
      micStreamRef.current = null;
    }
    if (wsRef.current) {
      try {
        wsRef.current.close();
      } catch {}
      wsRef.current = null;
    }
    setAudioLevel(0);
    setStatus('idle');
  }, [stopQueuedAudio]);

  useEffect(() => {
    return () => {
      endSession();
      if (playbackCtxRef.current) {
        try {
          playbackCtxRef.current.close();
        } catch {}
      }
    };
  }, [endSession]);

  const startSession = async () => {
    setErrorMsg(null);
    setStatus('connecting');

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      micStreamRef.current = stream;

      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${protocol}//${window.location.host}/ws/voice-consult`);
      wsRef.current = ws;

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          if (msg.type === 'ready') {
            setStatus('live');
            // Start microphone streaming once live session is ready
            const inputCtx = new AudioContext({ sampleRate: 16000 });
            inputCtxRef.current = inputCtx;
            const source = inputCtx.createMediaStreamSource(stream);
            const processor = inputCtx.createScriptProcessor(4096, 1, 1);
            processorRef.current = processor;

            processor.onaudioprocess = (audioEvent) => {
              if (isMutedRef.current || wsRef.current?.readyState !== WebSocket.OPEN) {
                setAudioLevel(0);
                return;
              }
              const channelData = audioEvent.inputBuffer.getChannelData(0);
              let sum = 0;
              for (let i = 0; i < channelData.length; i++) {
                sum += channelData[i] * channelData[i];
              }
              const rms = Math.sqrt(sum / channelData.length);
              setAudioLevel(Math.min(100, Math.round(rms * 420)));

              const base64Audio = float32ToBase64Pcm16(channelData);
              wsRef.current.send(JSON.stringify({ type: 'audio', audio: base64Audio }));
            };

            source.connect(processor);
            processor.connect(inputCtx.destination);
          } else if (msg.type === 'audio' && msg.audio) {
            playPcm24k(msg.audio);
          } else if (msg.type === 'inputTranscript' && msg.text) {
            appendTranscript('patient', msg.text);
          } else if (msg.type === 'outputTranscript' && msg.text) {
            appendTranscript('clinician', msg.text);
          } else if (msg.type === 'interrupted') {
            stopQueuedAudio();
          } else if (msg.type === 'error') {
            setErrorMsg(msg.error || 'Voice consultation connection was interrupted.');
            endSession();
          } else if (msg.type === 'closed') {
            endSession();
          }
        } catch {}
      };

      ws.onerror = () => {
        setErrorMsg('Unable to reach the live voice consultation service.');
        endSession();
      };

      ws.onclose = () => {
        endSession();
      };
    } catch {
      setErrorMsg('Microphone permission is required to begin a live voice consultation.');
      endSession();
    }
  };

  const handleSendText = (e: React.FormEvent) => {
    e.preventDefault();
    const msg = textFollowUp.trim();
    if (!msg || wsRef.current?.readyState !== WebSocket.OPEN) return;
    wsRef.current.send(JSON.stringify({ type: 'text', text: msg }));
    appendTranscript('patient', msg);
    setTextFollowUp('');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Voice Consult
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Conduct a real-time spoken symptom screening with instant audio guidance and live clinical transcription.
          </p>
        </div>
        <Badge variant={status === 'live' ? 'verified' : 'secondary'}>
          {status === 'live'
            ? 'Consultation Active'
            : status === 'connecting'
            ? 'Connecting…'
            : 'Standby'}
        </Badge>
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-xs text-red-700 dark:text-red-300 flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Voice Control Console */}
        <Card className="lg:col-span-5">
          <CardHeader className="border-b border-slate-100 dark:border-slate-800/80">
            <CardTitle>Voice Triage Desk</CardTitle>
            <CardDescription>
              Speak naturally about fever onset, exposure history, or urgent symptoms.
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-6 space-y-6">
            <div className="flex flex-col items-center justify-center py-6 space-y-5">
              {/* Calm Acoustic Circle */}
              <div
                className={`h-28 w-28 rounded-full flex items-center justify-center border-2 transition-all duration-150 ${
                  status === 'live'
                    ? 'bg-teal-50 dark:bg-teal-950/60 border-teal-600 dark:border-teal-400 text-teal-700 dark:text-teal-300'
                    : 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400'
                }`}
                style={
                  status === 'live'
                    ? { boxShadow: `0 0 0 ${Math.min(18, Math.round(audioLevel / 5))}px rgba(15, 118, 110, 0.14)` }
                    : undefined
                }
              >
                <AudioLines className="h-10 w-10" />
              </div>

              <div className="text-center space-y-1">
                <div className="text-sm font-semibold text-slate-900 dark:text-white">
                  {status === 'live'
                    ? isMuted
                      ? 'Microphone Muted'
                      : 'Listening — Speak Clearly'
                    : status === 'connecting'
                    ? 'Establishing Audio Channel…'
                    : 'Ready to Begin Consultation'}
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xs">
                  {status === 'live'
                    ? 'You can interrupt at any moment to ask a follow-up question.'
                    : 'Ensure your microphone and speakers are enabled before connecting.'}
                </p>
              </div>

              {/* Input Level Bar */}
              <div className="w-full max-w-xs h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-teal-600 dark:bg-teal-400 transition-all duration-75"
                  style={{ width: `${status === 'live' && !isMuted ? Math.max(4, audioLevel) : 0}%` }}
                />
              </div>

              <div className="flex items-center gap-3 pt-2">
                {status === 'idle' ? (
                  <Button variant="primary" size="lg" onClick={startSession}>
                    <PhoneCall className="h-4 w-4" />
                    <span>Start Voice Consult</span>
                  </Button>
                ) : (
                  <>
                    <Button
                      variant={isMuted ? 'destructive' : 'outline'}
                      onClick={() => setIsMuted((m) => !m)}
                      disabled={status !== 'live'}
                    >
                      {isMuted ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                      <span>{isMuted ? 'Unmute' : 'Mute'}</span>
                    </Button>
                    <Button variant="destructive" onClick={endSession}>
                      <PhoneOff className="h-4 w-4" />
                      <span>End Consult</span>
                    </Button>
                  </>
                )}
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-2 text-xs text-slate-500 dark:text-slate-400">
              <div className="flex items-center gap-2">
                <Volume2 className="h-4 w-4 text-teal-700 dark:text-teal-400 shrink-0" />
                <span>Full-duplex clinical voice channel with echo cancellation</span>
              </div>
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-teal-700 dark:text-teal-400 shrink-0" />
                <span>For life-threatening emergencies, contact emergency medical services immediately</span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Live Synchronized Clinical Transcript */}
        <Card className="lg:col-span-7 flex flex-col h-[520px] overflow-hidden">
          <CardHeader className="border-b border-slate-100 dark:border-slate-800/80 pb-3">
            <CardTitle>Live Clinical Transcript</CardTitle>
            <CardDescription>
              Real-time speech log captured during your active consultation
            </CardDescription>
          </CardHeader>

          <div className="flex-1 overflow-y-auto p-5 space-y-3.5">
            {transcripts.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center text-sm text-slate-500 dark:text-slate-400 px-6">
                <AudioLines className="h-7 w-7 mb-2 text-slate-300 dark:text-slate-600" />
                <p>
                  Transcript entries will appear here once you start your voice consultation.
                </p>
              </div>
            ) : (
              transcripts.map((entry) => {
                const isPatient = entry.speaker === 'patient';
                return (
                  <div
                    key={entry.id}
                    className={`flex flex-col ${isPatient ? 'items-end' : 'items-start'}`}
                  >
                    <span className="text-[11px] text-slate-400 dark:text-slate-500 mb-1 px-1">
                      {isPatient ? 'You' : 'Triage Specialist'}
                    </span>
                    <div
                      className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                        isPatient
                          ? 'bg-teal-700 text-white rounded-br-sm'
                          : 'bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 rounded-bl-sm'
                      }`}
                    >
                      {entry.text}
                    </div>
                  </div>
                );
              })
            )}
            <div ref={transcriptEndRef} />
          </div>

          <form
            onSubmit={handleSendText}
            className="p-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 flex items-center gap-2"
          >
            <input
              type="text"
              value={textFollowUp}
              onChange={(e) => setTextFollowUp(e.target.value)}
              disabled={status !== 'live'}
              placeholder={
                status === 'live'
                  ? 'Type a clarifying note during the voice call…'
                  : 'Start a voice consult to send messages…'
              }
              className="flex-1 h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-600/25 disabled:opacity-60"
            />
            <Button type="submit" variant="primary" size="sm" disabled={status !== 'live' || !textFollowUp.trim()}>
              <Send className="h-3.5 w-3.5" />
            </Button>
          </form>
        </Card>
      </div>
    </div>
  );
};
