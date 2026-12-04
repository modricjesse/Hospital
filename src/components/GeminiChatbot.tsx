import React, { useState, useRef, useEffect } from 'react';
import { useHospital } from '../context/HospitalContext';
import { db } from '../firebase';
import { safeParseJson } from '../lib/http';
import type { AssistantSpecialty } from '../types/hospital';
import {
  collection,
  addDoc,
  serverTimestamp,
  query,
  where,
  getDocs,
} from 'firebase/firestore';
import {
  Send,
  Search,
  MapPin,
  Mic,
  Square,
  Loader2,
  ExternalLink,
  RotateCcw,
  AlertCircle,
  Stethoscope,
  Smile,
  Pill,
  HeartHandshake,
  ShieldAlert,
  X,
} from 'lucide-react';

interface GroundingSource {
  title: string;
  uri: string;
}

interface MapPlace {
  title: string;
  uri: string;
  reviewSnippets?: string[];
}

interface ChatEntry {
  id: string;
  role: 'user' | 'model';
  content: string;
  specialty?: AssistantSpecialty;
  timestamp: number;
  webSources?: GroundingSource[];
  mapPlaces?: MapPlace[];
}

type GroundingMode = 'none' | 'search' | 'maps';

interface SpecialistMeta {
  id: AssistantSpecialty;
  label: string;
  shortRole: string;
  welcome: string;
  accentBg: string;
  accentBorder: string;
  accentText: string;
  badgeBg: string;
  icon: React.ComponentType<{ className?: string }>;
  prompts: string[];
}

export const SPECIALIST_DESKS: SpecialistMeta[] = [
  {
    id: 'general',
    label: 'General Care',
    shortRole: 'Family & Internal Medicine Desk',
    welcome: 'General Care Desk is ready. Share your symptoms, preventive question, or lab concern.',
    accentBg: 'bg-teal-50 dark:bg-teal-950/50',
    accentBorder: 'border-teal-300 dark:border-teal-800',
    accentText: 'text-teal-800 dark:text-teal-300',
    badgeBg: 'bg-teal-700',
    icon: Stethoscope,
    prompts: [
      'Low fever and fatigue for 2 days',
      'What should I check for persistent headaches?',
      'Find a clinic open nearby',
    ],
  },
  {
    id: 'dental',
    label: 'Dental Care',
    shortRole: 'Oral Health & Dental Desk',
    welcome: 'Dental Care Desk is ready. Describe any toothache, gum bleeding, jaw discomfort, or oral care question.',
    accentBg: 'bg-cyan-50 dark:bg-cyan-950/50',
    accentBorder: 'border-cyan-300 dark:border-cyan-800',
    accentText: 'text-cyan-800 dark:text-cyan-300',
    badgeBg: 'bg-cyan-700',
    icon: Smile,
    prompts: [
      'Sharp tooth sensitivity to cold drinks',
      'Swollen gums near a wisdom tooth',
      'Safe temporary relief before seeing a dentist',
    ],
  },
  {
    id: 'pharmacy',
    label: 'Pharmacy',
    shortRole: 'Medication & Interaction Desk',
    welcome: 'Pharmacy Desk is ready. Ask about dosage schedules, drug interactions, side effects, or OTC options.',
    accentBg: 'bg-amber-50 dark:bg-amber-950/50',
    accentBorder: 'border-amber-300 dark:border-amber-800',
    accentText: 'text-amber-900 dark:text-amber-300',
    badgeBg: 'bg-amber-600',
    icon: Pill,
    prompts: [
      'Can ibuprofen and acetaminophen be alternated?',
      'Best time to take antibiotics with meals',
      'Common side effects of antihistamines',
    ],
  },
  {
    id: 'mental',
    label: 'Mental Calm',
    shortRole: 'Stress, Sleep & Emotional Wellbeing',
    welcome: 'Mental Calm Desk is ready. Share how you are feeling or ask for practical stress and sleep strategies.',
    accentBg: 'bg-rose-50 dark:bg-rose-950/50',
    accentBorder: 'border-rose-300 dark:border-rose-800',
    accentText: 'text-rose-800 dark:text-rose-300',
    badgeBg: 'bg-rose-600',
    icon: HeartHandshake,
    prompts: [
      'Racing thoughts keeping me awake at night',
      'Quick technique to calm pre-visit anxiety',
      'Building a healthier daily rest routine',
    ],
  },
  {
    id: 'triage',
    label: 'Symptom Triage',
    shortRole: 'Urgency & Red-Flag Assessment',
    welcome: 'Symptom Triage Desk is ready. Share your main symptoms and how long they have lasted to assess urgency.',
    accentBg: 'bg-orange-50 dark:bg-orange-950/50',
    accentBorder: 'border-orange-300 dark:border-orange-800',
    accentText: 'text-orange-900 dark:text-orange-300',
    badgeBg: 'bg-orange-600',
    icon: ShieldAlert,
    prompts: [
      'Fever 38.8°C with cough — home care or urgent visit?',
      'Sudden rash spreading across arms',
      'Warning signs that need emergency care now',
    ],
  },
];

interface GeminiChatbotProps {
  initialSpecialty?: AssistantSpecialty;
}

export const GeminiChatbot: React.FC<GeminiChatbotProps> = ({ initialSpecialty = 'general' }) => {
  const { firebaseUser } = useHospital();
  const [specialty, setSpecialty] = useState<AssistantSpecialty>(initialSpecialty);
  const [detailMode, setDetailMode] = useState<'concise' | 'deep'>('concise');
  const [groundingMode, setGroundingMode] = useState<GroundingMode>('none');
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [userLocation, setUserLocation] = useState<{ latitude: number; longitude: number } | null>(
    null
  );

  const activeDesk =
    SPECIALIST_DESKS.find((d) => d.id === specialty) || SPECIALIST_DESKS[0];

  const [messages, setMessages] = useState<ChatEntry[]>([
    {
      id: 'welcome-general',
      role: 'model',
      specialty: initialSpecialty,
      content:
        (SPECIALIST_DESKS.find((d) => d.id === initialSpecialty) || SPECIALIST_DESKS[0]).welcome,
      timestamp: Date.now(),
    },
  ]);

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  useEffect(() => {
    setSpecialty(initialSpecialty);
  }, [initialSpecialty]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isLoading]);

  // Hydrate saved private conversation for authenticated user
  useEffect(() => {
    if (!firebaseUser) return;
    let active = true;
    const loadHistory = async () => {
      try {
        const snap = await getDocs(
          query(collection(db, 'chats'), where('userId', '==', firebaseUser.uid))
        );
        if (!active || snap.empty) return;
        const loaded: ChatEntry[] = snap.docs
          .map((d) => {
            const data = d.data() as any;
            return {
              id: d.id,
              role: data.role === 'user' ? ('user' as const) : ('model' as const),
              content: String(data.content || ''),
              timestamp: Number(data.timestamp || Date.now()),
            };
          })
          .sort((a, b) => a.timestamp - b.timestamp)
          .slice(-24);

        if (loaded.length > 0) {
          setMessages(loaded);
        }
      } catch {
        // fallback cleanly
      }
    };
    loadHistory();
    return () => {
      active = false;
    };
  }, [firebaseUser]);

  const persistMessage = async (role: 'user' | 'model', content: string) => {
    if (!firebaseUser) return;
    try {
      await addDoc(collection(db, 'chats'), {
        userId: firebaseUser.uid,
        role,
        content: content.slice(0, 7900),
        profile: `${specialty}:${detailMode}`,
        timestamp: Date.now(),
        createdAt: serverTimestamp(),
      });
    } catch {
      // non-blocking
    }
  };

  const handleSelectSpecialty = (next: AssistantSpecialty) => {
    setSpecialty(next);
    setErrorMsg(null);
    const desk = SPECIALIST_DESKS.find((d) => d.id === next) || SPECIALIST_DESKS[0];
    setMessages((prev) => {
      if (prev.length <= 1) {
        return [
          {
            id: `welcome-${next}-${Date.now()}`,
            role: 'model',
            specialty: next,
            content: desk.welcome,
            timestamp: Date.now(),
          },
        ];
      }
      return [
        ...prev,
        {
          id: `switch-${next}-${Date.now()}`,
          role: 'model',
          specialty: next,
          content: `Switched to ${desk.label}. ${desk.welcome}`,
          timestamp: Date.now(),
        },
      ];
    });
  };

  const handleToggleMapsGrounding = () => {
    if (groundingMode === 'maps') {
      setGroundingMode('none');
      return;
    }
    setGroundingMode('maps');
    if (navigator.geolocation && !userLocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setUserLocation({
            latitude: pos.coords.latitude,
            longitude: pos.coords.longitude,
          });
        },
        () => {}
      );
    }
  };

  const sendMessage = async (overrideText?: string) => {
    const trimmed = (overrideText !== undefined ? overrideText : input).trim();
    if (!trimmed || isLoading) return;

    setErrorMsg(null);
    const userEntry: ChatEntry = {
      id: `user-${Date.now()}`,
      role: 'user',
      specialty,
      content: trimmed,
      timestamp: Date.now(),
    };

    // Only send real conversation turns (skip client-only welcome banner so model never mimics intros)
    const conversationHistory = [...messages, userEntry]
      .filter((m) => !m.id.startsWith('welcome-') && !m.id.startsWith('switch-'))
      .slice(-12)
      .map((m) => ({
        role: m.role,
        content: m.content,
      }));

    setMessages((prev) => [...prev, userEntry]);
    if (overrideText === undefined) setInput('');
    setIsLoading(true);
    persistMessage('user', trimmed);

    try {
      const response = await fetch('/api/clinical/desk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: conversationHistory,
          profile: detailMode === 'deep' ? 'deep' : 'reference',
          specialty,
          groundingMode,
          userLocation,
        }),
      });

      const parsed = await safeParseJson<{
        reply?: string;
        webSources?: GroundingSource[];
        mapPlaces?: MapPlace[];
        error?: string;
      }>(response, 'Unable to reach consultation desk right now.');

      if (!parsed.ok || !parsed.data) {
        throw new Error(parsed.error || 'Unable to complete consultation request.');
      }

      const replyText =
        parsed.data.reply?.trim() || 'Could you share a little more detail about your symptom?';

      const modelEntry: ChatEntry = {
        id: `model-${Date.now()}`,
        role: 'model',
        specialty,
        content: replyText,
        timestamp: Date.now(),
        webSources: parsed.data.webSources,
        mapPlaces: parsed.data.mapPlaces,
      };

      setMessages((prev) => [...prev, modelEntry]);
      persistMessage('model', replyText);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to send message. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const toggleVoiceDictation = async () => {
    if (isRecording) {
      mediaRecorderRef.current?.stop();
      setIsRecording(false);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = MediaRecorder.isTypeSupported('audio/webm')
        ? 'audio/webm'
        : 'audio/mp4';
      const recorder = new MediaRecorder(stream, { mimeType });
      audioChunksRef.current = [];

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(audioChunksRef.current, { type: mimeType });
        if (blob.size < 200) return;

        setIsTranscribing(true);
        try {
          const reader = new FileReader();
          const base64: string = await new Promise((resolve, reject) => {
            reader.onloadend = () => {
              const result = String(reader.result || '');
              resolve(result.split(',')[1] || '');
            };
            reader.onerror = reject;
            reader.readAsDataURL(blob);
          });

          const res = await fetch('/api/clinical/transcribe', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ audioBase64: base64, mimeType }),
          });
          const parsed = await safeParseJson<{ transcription?: string; error?: string }>(
            res,
            'Audio transcription failed.'
          );
          if (parsed.ok && parsed.data?.transcription) {
            setInput((prev) =>
              prev ? `${prev} ${parsed.data!.transcription}` : parsed.data!.transcription!
            );
          } else {
            setErrorMsg(parsed.error || 'Could not transcribe audio.');
          }
        } catch {
          setErrorMsg('Unable to transcribe voice note.');
        } finally {
          setIsTranscribing(false);
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
    } catch {
      setErrorMsg('Microphone permission is needed for voice dictation.');
    }
  };

  const handleResetChat = () => {
    setErrorMsg(null);
    setMessages([
      {
        id: `welcome-${specialty}-${Date.now()}`,
        role: 'model',
        specialty,
        content: activeDesk.welcome,
        timestamp: Date.now(),
      },
    ]);
  };

  const ActiveIcon = activeDesk.icon;

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm overflow-hidden flex flex-col">
      {/* 5-Specialist Colorful Selector Bar */}
      <div className="p-4 border-b border-slate-200 dark:border-slate-800 bg-gradient-to-r from-teal-50/70 via-amber-50/40 to-rose-50/50 dark:from-slate-900 dark:via-slate-900 dark:to-slate-900 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Choose a Health Specialist Desk
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Concise, direct guidance tailored to your health topic — switch specialists anytime.
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setDetailMode((m) => (m === 'concise' ? 'deep' : 'concise'))}
              className={`h-8 px-3 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
                detailMode === 'deep'
                  ? 'border-amber-400 bg-amber-100 text-amber-950 dark:bg-amber-950/60 dark:text-amber-300'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300'
              }`}
            >
              {detailMode === 'concise' ? 'Concise Replies' : 'Detailed Review'}
            </button>
            <button
              type="button"
              onClick={handleResetChat}
              title="Start new conversation"
              className="h-8 w-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 flex items-center justify-center cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
          {SPECIALIST_DESKS.map((desk) => {
            const Icon = desk.icon;
            const selected = desk.id === specialty;
            return (
              <button
                key={desk.id}
                type="button"
                onClick={() => handleSelectSpecialty(desk.id)}
                className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer flex items-center gap-2 ${
                  selected
                    ? `${desk.accentBg} ${desk.accentBorder} ${desk.accentText} shadow-sm`
                    : 'border-slate-200/80 dark:border-slate-800 bg-white/85 dark:bg-slate-950/50 text-slate-700 dark:text-slate-300 hover:border-teal-300'
                }`}
              >
                <span
                  className={`h-7 w-7 rounded-lg flex items-center justify-center shrink-0 text-white ${desk.badgeBg}`}
                >
                  <Icon className="h-3.5 w-3.5" />
                </span>
                <span className="text-xs font-semibold truncate">{desk.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Active Specialist Strip + Grounding Toggles */}
      <div className="px-4 py-2.5 border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2">
          <span className={`h-6 w-6 rounded-md text-white flex items-center justify-center ${activeDesk.badgeBg}`}>
            <ActiveIcon className="h-3.5 w-3.5" />
          </span>
          <span className="font-semibold text-slate-900 dark:text-white">{activeDesk.label}</span>
          <span className="text-slate-400">·</span>
          <span className="text-slate-600 dark:text-slate-400">{activeDesk.shortRole}</span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setGroundingMode((m) => (m === 'search' ? 'none' : 'search'))}
            className={`h-7 px-2.5 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 border transition-colors cursor-pointer ${
              groundingMode === 'search'
                ? 'border-teal-600 bg-teal-600 text-white'
                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
            }`}
          >
            <Search className="h-3 w-3" />
            <span>Medical Search</span>
          </button>
          <button
            type="button"
            onClick={handleToggleMapsGrounding}
            className={`h-7 px-2.5 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 border transition-colors cursor-pointer ${
              groundingMode === 'maps'
                ? 'border-amber-600 bg-amber-600 text-white'
                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
            }`}
          >
            <MapPin className="h-3 w-3" />
            <span>Find Clinics</span>
          </button>
        </div>
      </div>

      {/* Conversation Transcript */}
      <div
        ref={scrollRef}
        className="h-[400px] overflow-y-auto p-4 sm:p-5 space-y-4 bg-[#FCFBF8] dark:bg-slate-950/60"
      >
        {messages.map((msg) => {
          const isUser = msg.role === 'user';
          const deskMeta =
            SPECIALIST_DESKS.find((d) => d.id === (msg.specialty || specialty)) || activeDesk;
          return (
            <div
              key={msg.id}
              className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
            >
              <div
                className={`max-w-[85%] sm:max-w-[75%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                  isUser
                    ? 'bg-teal-700 text-white rounded-br-sm shadow-sm'
                    : 'bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 border border-slate-200/90 dark:border-slate-800 rounded-bl-sm shadow-xs'
                }`}
              >
                {!isUser && (
                  <div className={`text-[11px] font-bold mb-1 ${deskMeta.accentText}`}>
                    {deskMeta.label} Desk
                  </div>
                )}
                <div>{msg.content}</div>

                {/* Verified Web Medical Sources */}
                {msg.webSources && msg.webSources.length > 0 && (
                  <div className="mt-2.5 pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-wrap gap-1.5">
                    {msg.webSources.slice(0, 4).map((src) => (
                      <a
                        key={src.uri}
                        href={src.uri}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300 text-[11px] font-medium hover:underline"
                      >
                        <span className="truncate max-w-[180px]">{src.title}</span>
                        <ExternalLink className="h-2.5 w-2.5 shrink-0" />
                      </a>
                    ))}
                  </div>
                )}

                {/* Nearby Verified Clinics */}
                {msg.mapPlaces && msg.mapPlaces.length > 0 && (
                  <div className="mt-2.5 pt-2 border-t border-slate-100 dark:border-slate-800 space-y-1.5">
                    {msg.mapPlaces.slice(0, 3).map((place) => (
                      <a
                        key={place.uri}
                        href={place.uri}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-amber-50 dark:bg-amber-950/40 text-amber-950 dark:text-amber-200 text-xs font-medium hover:bg-amber-100/80"
                      >
                        <span className="inline-flex items-center gap-1.5 truncate">
                          <MapPin className="h-3.5 w-3.5 text-amber-600 shrink-0" />
                          <span className="truncate">{place.title}</span>
                        </span>
                        <ExternalLink className="h-3 w-3 shrink-0" />
                      </a>
                    ))}
                  </div>
                )}
              </div>
              <span className="text-[10px] text-slate-400 mt-1 px-1">
                {new Date(msg.timestamp).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </span>
            </div>
          );
        })}

        {isLoading && (
          <div className="flex items-start">
            <div className="rounded-2xl rounded-bl-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-4 py-3 text-xs text-slate-600 dark:text-slate-300 inline-flex items-center gap-2">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-teal-600" />
              <span>Reviewing clinical guidance…</span>
            </div>
          </div>
        )}
      </div>

      {/* Compact Inline Error Notice */}
      {errorMsg && (
        <div className="mx-4 mb-2 rounded-xl border border-rose-200 bg-rose-50 dark:bg-rose-950/40 dark:border-rose-900 px-3 py-2 text-xs text-rose-900 dark:text-rose-200 flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5">
            <AlertCircle className="h-3.5 w-3.5 text-rose-600 shrink-0" />
            <span>{errorMsg}</span>
          </span>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            className="text-rose-700 dark:text-rose-300 cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Quick Starter Prompts + Composer */}
      <div className="p-3.5 sm:p-4 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-2.5">
        <div className="flex flex-wrap gap-1.5">
          {activeDesk.prompts.map((prompt) => (
            <button
              key={prompt}
              type="button"
              onClick={() => sendMessage(prompt)}
              disabled={isLoading}
              className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-teal-50 dark:hover:bg-teal-950/50 text-slate-700 dark:text-slate-300 hover:text-teal-800 dark:hover:text-teal-300 text-[11px] font-medium transition-colors cursor-pointer disabled:opacity-50"
            >
              {prompt}
            </button>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendMessage();
          }}
          className="flex items-center gap-2"
        >
          <button
            type="button"
            onClick={toggleVoiceDictation}
            disabled={isTranscribing || isLoading}
            title={isRecording ? 'Stop dictating' : 'Dictate question'}
            className={`h-11 w-11 rounded-xl border flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
              isRecording
                ? 'border-rose-500 bg-rose-600 text-white'
                : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:border-teal-400'
            }`}
          >
            {isTranscribing ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : isRecording ? (
              <Square className="h-4 w-4" />
            ) : (
              <Mic className="h-4 w-4" />
            )}
          </button>

          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={`Ask the ${activeDesk.label} desk a concise question…`}
            className="flex-1 h-11 px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-500/20"
          />

          <button
            type="submit"
            disabled={isLoading || !input.trim()}
            className="h-11 px-5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold inline-flex items-center gap-2 shadow-sm transition-colors cursor-pointer disabled:opacity-50 shrink-0"
          >
            <Send className="h-4 w-4" />
            <span className="hidden sm:inline">Send</span>
          </button>
        </form>
      </div>
    </div>
  );
};
