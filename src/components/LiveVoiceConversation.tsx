import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Button } from './ui/button';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from './ui/card';
import { Badge } from './ui/badge';
import { safeParseJson } from '../lib/http';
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
  Square,
  Loader2,
} from 'lucide-react';

interface TranscriptEntry {
  id: string;
  speaker: 'patient' | 'clinician';
  text: string;
  timestamp: number;
}

type VoiceChannelMode = 'live' | 'turn';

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
  const [channelMode, setChannelMode] = useState<VoiceChannelMode>('live');
  const [isMuted, setIsMuted] = useState(false);
  const [isRecordingTurn, setIsRecordingTurn] = useState(false);
  const [isProcessingTurn, setIsProcessingTurn] = useState(false);
  const [audioLevel, setAudioLevel] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [transcripts, setTranscripts] = useState<TranscriptEntry[]>([]);
  const [textFollowUp, setTextFollowUp] = useState('');

  const wsRef = useRef<WebSocket | null>(null);
  const wsConnectedOnceRef = useRef<boolean>(false);
  const micStreamRef = useRef<MediaStream | null>(null);
  const inputCtxRef = useRef<AudioContext | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const playbackCtxRef = useRef<AudioContext | null>(null);
  const nextStartTimeRef = useRef<number>(0);
  const activeSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const activeAudioElRef = useRef<HTMLAudioElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const turnChunksRef = useRef<Blob[]>([]);
  const isMutedRef = useRef<boolean>(false);
  const transcriptsRef = useRef<TranscriptEntry[]>([]);
  const transcriptEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    isMutedRef.current = isMuted;
  }, [isMuted]);

  useEffect(() => {
    transcriptsRef.current = transcripts;
    transcriptEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [transcripts]);

  const stopQueuedAudio = useCallback(() => {
    activeSourcesRef.current.forEach((src) => {
      try {
        src.stop();
      } catch {}
    });
    activeSourcesRef.current.clear();
    if (activeAudioElRef.current) {
      try {
        activeAudioElRef.current.pause();
        activeAudioElRef.current = null;
      } catch {}
    }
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

  const playWavBase64 = useCallback(
    (base64Wav: string) => {
      try {
        stopQueuedAudio();
        const audio = new Audio(`data:audio/wav;base64,${base64Wav}`);
        activeAudioElRef.current = audio;
        audio.play().catch((err) => {
          console.warn('Unable to autoplay voice turn audio:', err);
        });
      } catch (err) {
        console.error('WAV playback error:', err);
      }
    },
    [stopQueuedAudio]
  );

  const appendTranscript = useCallback(
    (speaker: 'patient' | 'clinician', text: string, mergeWindowMs = 4500) => {
      const clean = text.trim();
      if (!clean) return;
      setTranscripts((prev) => {
        const last = prev[prev.length - 1];
        if (
          mergeWindowMs > 0 &&
          last &&
          last.speaker === speaker &&
          Date.now() - last.timestamp < mergeWindowMs
        ) {
          return [
            ...prev.slice(0, -1),
            {
              ...last,
              text: `${last.text} ${clean}`.replace(/\s+/g, ' '),
              timestamp: Date.now(),
            },
          ];
        }
        return [
          ...prev,
          {
            id: `tr-${Date.now()}-${Math.random()}`,
            speaker,
            text: clean,
            timestamp: Date.now(),
          },
        ];
      });
    },
    []
  );

  const cleanupLiveSocketResources = useCallback(() => {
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
    if (wsRef.current) {
      try {
        wsRef.current.onopen = null;
        wsRef.current.onmessage = null;
        wsRef.current.onerror = null;
        wsRef.current.onclose = null;
        wsRef.current.close();
      } catch {}
      wsRef.current = null;
    }
  }, []);

  const endSession = useCallback(() => {
    stopQueuedAudio();
    cleanupLiveSocketResources();

    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch {}
    }
    mediaRecorderRef.current = null;

    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach((t) => t.stop());
      micStreamRef.current = null;
    }
    setIsRecordingTurn(false);
    setIsProcessingTurn(false);
    setAudioLevel(0);
    setChannelMode('live');
    setStatus('idle');
  }, [cleanupLiveSocketResources, stopQueuedAudio]);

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

  const activateTurnFallbackMode = useCallback(() => {
    cleanupLiveSocketResources();
    setChannelMode('turn');
    setStatus('live');
    setErrorMsg(null);
  }, [cleanupLiveSocketResources]);

  const startSession = async () => {
    setErrorMsg(null);
    setStatus('connecting');
    setChannelMode('live');
    wsConnectedOnceRef.current = false;

    try {
      // Pre-warm playback AudioContext inside the user gesture
      if (!playbackCtxRef.current) {
        playbackCtxRef.current = new AudioContext({ sampleRate: 24000 });
      }
      if (playbackCtxRef.current.state === 'suspended') {
        await playbackCtxRef.current.resume().catch(() => {});
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      micStreamRef.current = stream;

      // Check backend transport capability so serverless deployments (e.g. Vercel)
      // enter Guided Voice Mode immediately without waiting for a WebSocket timeout.
      let supportsLiveWs = true;
      try {
        const healthRes = await fetch('/api/health');
        const healthParsed = await safeParseJson<{ runtime?: string }>(healthRes);
        if (healthParsed.ok && healthParsed.data?.runtime === 'vercel-serverless') {
          supportsLiveWs = false;
        }
      } catch {
        // Proceed with WebSocket attempt and fall back automatically if unavailable
      }

      if (!supportsLiveWs) {
        activateTurnFallbackMode();
        return;
      }

      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${protocol}//${window.location.host}/ws/voice-consult`);
      wsRef.current = ws;

      let settled = false;
      const connectTimeout = window.setTimeout(() => {
        if (!settled && !wsConnectedOnceRef.current) {
          settled = true;
          activateTurnFallbackMode();
        }
      }, 6500);

      ws.onmessage = (event) => {
        try {
          const raw = typeof event.data === 'string' ? event.data : '';
          if (!raw.trim().startsWith('{')) return;
          const msg = JSON.parse(raw);

          if (msg.type === 'ready') {
            settled = true;
            wsConnectedOnceRef.current = true;
            window.clearTimeout(connectTimeout);
            setStatus('live');
            setChannelMode('live');

            // Start microphone PCM streaming once live session is ready
            const inputCtx = new AudioContext({ sampleRate: 16000 });
            inputCtxRef.current = inputCtx;
            if (inputCtx.state === 'suspended') {
              inputCtx.resume().catch(() => {});
            }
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
            window.clearTimeout(connectTimeout);
            if (!wsConnectedOnceRef.current) {
              settled = true;
              activateTurnFallbackMode();
            } else {
              setErrorMsg(msg.error || 'Voice consultation connection was interrupted.');
              endSession();
            }
          } else if (msg.type === 'closed') {
            window.clearTimeout(connectTimeout);
            if (!wsConnectedOnceRef.current && !settled) {
              settled = true;
              activateTurnFallbackMode();
            } else {
              endSession();
            }
          }
        } catch {
          // Ignore malformed control frames
        }
      };

      ws.onerror = () => {
        window.clearTimeout(connectTimeout);
        if (!wsConnectedOnceRef.current && !settled) {
          settled = true;
          activateTurnFallbackMode();
        } else {
          setErrorMsg('Unable to reach the live voice consultation channel.');
          endSession();
        }
      };

      ws.onclose = () => {
        window.clearTimeout(connectTimeout);
        if (!wsConnectedOnceRef.current && !settled) {
          settled = true;
          activateTurnFallbackMode();
        } else if (wsConnectedOnceRef.current) {
          endSession();
        }
      };
    } catch {
      setErrorMsg('Microphone permission is required to begin a live voice consultation.');
      endSession();
    }
  };

  const submitVoiceTurn = async (payload: {
    audioBase64?: string;
    mimeType?: string;
    textInput?: string;
  }) => {
    setIsProcessingTurn(true);
    setErrorMsg(null);
    try {
      const response = await fetch('/api/clinical/voice-turn', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...payload,
          history: transcriptsRef.current.slice(-8).map((t) => ({
            speaker: t.speaker,
            text: t.text,
          })),
        }),
      });

      const parsed = await safeParseJson<{
        patientTranscript?: string;
        clinicianText?: string;
        audioWavBase64?: string | null;
        error?: string;
      }>(response, 'Unable to complete voice consultation turn.');

      if (!parsed.ok || parsed.error || !parsed.data) {
        throw new Error(parsed.error || 'Unable to complete voice consultation turn.');
      }

      const { patientTranscript, clinicianText, audioWavBase64 } = parsed.data;
      if (patientTranscript && !payload.textInput) {
        appendTranscript('patient', patientTranscript, 0);
      }
      if (clinicianText) {
        appendTranscript('clinician', clinicianText, 0);
      }
      if (audioWavBase64) {
        playWavBase64(audioWavBase64);
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to process voice consultation turn.');
    } finally {
      setIsProcessingTurn(false);
    }
  };

  const startTurnRecording = () => {
    if (!micStreamRef.current || isRecordingTurn || isProcessingTurn) return;
    setErrorMsg(null);
    stopQueuedAudio();

    const mimeType = MediaRecorder.isTypeSupported('audio/webm')
      ? 'audio/webm'
      : 'audio/mp4';

    turnChunksRef.current = [];
    const recorder = new MediaRecorder(micStreamRef.current, { mimeType });
    mediaRecorderRef.current = recorder;

    recorder.ondataavailable = (event) => {
      if (event.data.size > 0) {
        turnChunksRef.current.push(event.data);
      }
    };

    recorder.onstop = () => {
      const blob = new Blob(turnChunksRef.current, { type: mimeType });
      if (blob.size === 0) return;
      const reader = new FileReader();
      reader.readAsDataURL(blob);
      reader.onloadend = () => {
        const resultStr = String(reader.result || '');
        const base64Data = resultStr.split(',')[1];
        if (base64Data) {
          submitVoiceTurn({ audioBase64: base64Data, mimeType });
        }
      };
    };

    recorder.start(250);
    setIsRecordingTurn(true);
    setAudioLevel(45);
  };

  const stopTurnRecording = () => {
    if (mediaRecorderRef.current && isRecordingTurn) {
      mediaRecorderRef.current.stop();
      setIsRecordingTurn(false);
      setAudioLevel(0);
    }
  };

  const handleSendText = async (e: React.FormEvent) => {
    e.preventDefault();
    const msg = textFollowUp.trim();
    if (!msg || status !== 'live') return;

    if (channelMode === 'live' && wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'text', text: msg }));
      appendTranscript('patient', msg, 0);
      setTextFollowUp('');
      return;
    }

    if (channelMode === 'turn' && !isProcessingTurn) {
      appendTranscript('patient', msg, 0);
      setTextFollowUp('');
      await submitVoiceTurn({ textInput: msg });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Voice Consult
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Conduct a spoken symptom screening with instant audio guidance and live clinical transcription.
          </p>
        </div>
        <Badge variant={status === 'live' ? 'verified' : 'secondary'}>
          {status === 'live'
            ? channelMode === 'live'
              ? 'Consultation Active'
              : 'Guided Voice Active'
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
                    ? {
                        boxShadow: `0 0 0 ${Math.min(
                          18,
                          Math.round((isRecordingTurn ? 65 : audioLevel) / 5)
                        )}px rgba(15, 118, 110, 0.14)`,
                      }
                    : undefined
                }
              >
                {isProcessingTurn ? (
                  <Loader2 className="h-10 w-10 animate-spin" />
                ) : (
                  <AudioLines className="h-10 w-10" />
                )}
              </div>

              <div className="text-center space-y-1">
                <div className="text-sm font-semibold text-slate-900 dark:text-white">
                  {status === 'live'
                    ? channelMode === 'turn'
                      ? isProcessingTurn
                        ? 'Preparing Clinical Guidance…'
                        : isRecordingTurn
                        ? 'Recording — Speak Clearly'
                        : 'Tap Speak to Record Symptoms'
                      : isMuted
                      ? 'Microphone Muted'
                      : 'Listening — Speak Clearly'
                    : status === 'connecting'
                    ? 'Establishing Audio Channel…'
                    : 'Ready to Begin Consultation'}
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xs">
                  {status === 'live'
                    ? channelMode === 'turn'
                      ? 'Press Speak, describe your symptoms, then press Send Speech for spoken guidance.'
                      : 'You can interrupt at any moment to ask a follow-up question.'
                    : 'Ensure your microphone and speakers are enabled before connecting.'}
                </p>
              </div>

              {/* Input Level Bar */}
              <div className="w-full max-w-xs h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-teal-600 dark:bg-teal-400 transition-all duration-75"
                  style={{
                    width: `${
                      status === 'live' && !isMuted
                        ? channelMode === 'turn'
                          ? isRecordingTurn
                            ? 68
                            : 0
                          : Math.max(4, audioLevel)
                        : 0
                    }%`,
                  }}
                />
              </div>

              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                {status === 'idle' ? (
                  <Button variant="primary" size="lg" onClick={startSession}>
                    <PhoneCall className="h-4 w-4" />
                    <span>Start Voice Consult</span>
                  </Button>
                ) : channelMode === 'turn' ? (
                  <>
                    {!isRecordingTurn ? (
                      <Button
                        variant="primary"
                        onClick={startTurnRecording}
                        disabled={isProcessingTurn}
                      >
                        <Mic className="h-4 w-4" />
                        <span>Speak</span>
                      </Button>
                    ) : (
                      <Button variant="destructive" onClick={stopTurnRecording}>
                        <Square className="h-3.5 w-3.5 fill-current" />
                        <span>Send Speech</span>
                      </Button>
                    )}
                    <Button variant="outline" onClick={endSession}>
                      <PhoneOff className="h-4 w-4" />
                      <span>End Consult</span>
                    </Button>
                  </>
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
                <span>Clinical voice channel with echo cancellation and spoken playback</span>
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
              disabled={status !== 'live' || isProcessingTurn}
              placeholder={
                status === 'live'
                  ? 'Type a clarifying note during the voice call…'
                  : 'Start a voice consult to send messages…'
              }
              className="flex-1 h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-600/25 disabled:opacity-60"
            />
            <Button
              type="submit"
              variant="primary"
              size="sm"
              disabled={status !== 'live' || isProcessingTurn || !textFollowUp.trim()}
            >
              <Send className="h-3.5 w-3.5" />
            </Button>
          </form>
        </Card>
      </div>
    </div>
  );
};
