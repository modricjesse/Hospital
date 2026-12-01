import React, { useState, useRef, useEffect } from 'react';
import { useHospital } from '../context/HospitalContext';
import { db } from '../firebase';
import {
  collection,
  addDoc,
  query,
  where,
  orderBy,
  limit,
  getDocs,
  serverTimestamp,
} from 'firebase/firestore';
import { Button } from './ui/button';
import { Card } from './ui/card';
import { AudioTranscriber } from './AudioTranscriber';
import { safeParseJson } from '../lib/http';
import {
  Send,
  BookOpen,
  MapPin,
  FileText,
  ExternalLink,
  Loader2,
  Trash2,
  Stethoscope,
  Globe,
  Pill,
  ShieldCheck,
  Navigation,
} from 'lucide-react';

interface WebSource {
  title: string;
  uri: string;
}

interface MapPlace {
  title: string;
  uri: string;
  reviewSnippets?: string[];
}

interface DeskMessage {
  id: string;
  role: 'user' | 'model';
  content: string;
  timestamp: number;
  webSources?: WebSource[];
  mapPlaces?: MapPlace[];
}

type ClinicalProfile = 'rapid' | 'reference' | 'complex' | 'deep';
type GroundingMode = 'none' | 'search' | 'maps';
type SpecialtyKey = 'clinical' | 'epidemiology' | 'pharmacology' | 'governance';

const QUICK_PROMPTS = [
  {
    label: 'Lassa Fever Triage Protocol',
    prompt:
      'Summarize early clinical presentation, confirmatory lab tests, and isolation precautions for suspected Lassa fever.',
    mode: 'none' as GroundingMode,
  },
  {
    label: 'WHO Mpox Guidelines',
    prompt:
      'What are the latest WHO clinical management and antiviral guidance updates for Mpox Clade II?',
    mode: 'search' as GroundingMode,
  },
  {
    label: 'Nearby Infectious Disease Hospitals',
    prompt:
      'Find major teaching hospitals and infectious disease treatment centers near Enugu, Nigeria.',
    mode: 'maps' as GroundingMode,
  },
  {
    label: 'Ribavirin Dosing & Monitoring',
    prompt:
      'Outline adult Ribavirin dosing schedule, hematologic monitoring, and contraindications for viral hemorrhagic fever.',
    mode: 'none' as GroundingMode,
  },
];

export const GeminiChatbot: React.FC = () => {
  const { firebaseUser, currentUser } = useHospital();

  const [messages, setMessages] = useState<DeskMessage[]>([
    {
      id: 'desk-welcome',
      role: 'model',
      content:
        'Welcome to the Hospi-Chain Clinical Reference Desk. Ask a clinical triage question, search peer-reviewed public health guidelines, or locate nearby specialist medical facilities.',
      timestamp: Date.now(),
    },
  ]);

  const [input, setInput] = useState('');
  const [profile, setProfile] = useState<ClinicalProfile>('reference');
  const [groundingMode, setGroundingMode] = useState<GroundingMode>('none');
  const [specialty, setSpecialty] = useState<SpecialtyKey>('clinical');
  const [isLoading, setIsLoading] = useState(false);
  const [userCoords, setUserCoords] = useState<{ latitude: number; longitude: number } | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  // Load authenticated user's prior Clinical Desk threads from Firestore
  useEffect(() => {
    if (!firebaseUser) return;
    let cancelled = false;

    const loadHistory = async () => {
      try {
        const q = query(
          collection(db, 'chats'),
          where('userId', '==', firebaseUser.uid),
          orderBy('timestamp', 'asc'),
          limit(24)
        );
        const snap = await getDocs(q);
        if (cancelled || snap.empty) return;
        const loaded: DeskMessage[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            role: data.role === 'user' ? 'user' : 'model',
            content: String(data.content || ''),
            timestamp: Number(data.timestamp || Date.now()),
          };
        });
        if (loaded.length > 0) {
          setMessages(loaded);
        }
      } catch {
        // Ignore if index or history is empty
      }
    };

    loadHistory();
    return () => {
      cancelled = true;
    };
  }, [firebaseUser]);

  // Request geolocation when switching to Nearby Facilities grounding
  useEffect(() => {
    if (groundingMode === 'maps' && !userCoords && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setUserCoords({
            latitude: pos.coords.latitude,
            longitude: pos.coords.longitude,
          });
        },
        () => {
          // Default to Enugu Medical District if browser geolocation denied
          setUserCoords({ latitude: 6.4584, longitude: 7.5464 });
        }
      );
    }
  }, [groundingMode, userCoords]);

  const persistMessage = async (role: 'user' | 'model', content: string, ts: number) => {
    if (!firebaseUser || !content.trim()) return;
    try {
      await addDoc(collection(db, 'chats'), {
        userId: firebaseUser.uid,
        role,
        content: content.slice(0, 8000),
        profile,
        timestamp: ts,
        createdAt: serverTimestamp(),
      });
    } catch {
      // Non-blocking persistence
    }
  };

  const sendMessage = async (overrideText?: string, overrideMode?: GroundingMode) => {
    const textToSend = (overrideText ?? input).trim();
    if (!textToSend || isLoading) return;

    const activeMode = overrideMode ?? groundingMode;
    if (overrideMode) setGroundingMode(overrideMode);

    setErrorMsg(null);
    const now = Date.now();
    const userMsg: DeskMessage = {
      id: `user-${now}`,
      role: 'user',
      content: textToSend,
      timestamp: now,
    };

    const nextHistory = [...messages.filter((m) => m.id !== 'desk-welcome'), userMsg];
    setMessages((prev) => [...prev, userMsg]);
    if (!overrideText) setInput('');
    setIsLoading(true);

    persistMessage('user', textToSend, now);

    try {
      const response = await fetch('/api/clinical/desk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: nextHistory.slice(-12).map((m) => ({
            role: m.role,
            content: m.content,
          })),
          profile,
          specialty,
          groundingMode: activeMode,
          userLocation: activeMode === 'maps' ? userCoords || { latitude: 6.4584, longitude: 7.5464 } : undefined,
        }),
      });

      const parsed = await safeParseJson<{
        reply?: string;
        webSources?: { title: string; uri: string }[];
        mapPlaces?: { title: string; uri: string; reviewSnippets?: string[] }[];
        error?: string;
      }>(response, 'Unable to retrieve clinical guidance.');

      if (!parsed.ok || parsed.error || !parsed.data) {
        throw new Error(parsed.error || 'Unable to retrieve clinical guidance.');
      }

      const data = parsed.data;
      const replyTs = Date.now();
      const replyMsg: DeskMessage = {
        id: `desk-${replyTs}`,
        role: 'model',
        content: data.reply || 'No clinical summary returned.',
        timestamp: replyTs,
        webSources: Array.isArray(data.webSources) ? data.webSources : [],
        mapPlaces: Array.isArray(data.mapPlaces) ? data.mapPlaces : [],
      };

      setMessages((prev) => [...prev, replyMsg]);
      persistMessage('model', replyMsg.content, replyTs);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to reach Clinical Reference Desk.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendMessage();
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Clinical Reference Desk
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Evidence-based infectious disease reference, live public health literature lookup, and regional facility finder.
          </p>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={() =>
            setMessages([
              {
                id: 'desk-welcome',
                role: 'model',
                content:
                  'Conversation cleared. Select a specialty and reference mode below to start a new clinical inquiry.',
                timestamp: Date.now(),
              },
            ])
          }
          className="self-start sm:self-auto"
        >
          <Trash2 className="h-3.5 w-3.5" />
          <span>New Inquiry</span>
        </Button>
      </div>

      {/* Control Strip: Reference Mode + Clinical Depth + Specialty */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-3 space-y-4">
          <Card className="p-4 space-y-4">
            <div className="space-y-2">
              <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Reference Source
              </div>
              <div className="space-y-1.5">
                {(
                  [
                    {
                      id: 'none',
                      label: 'Clinical Protocol',
                      desc: 'Standard infectious disease guidance',
                      icon: FileText,
                    },
                    {
                      id: 'search',
                      label: 'Medical Literature',
                      desc: 'Live web citations & WHO updates',
                      icon: BookOpen,
                    },
                    {
                      id: 'maps',
                      label: 'Nearby Facilities',
                      desc: 'Verified hospitals & clinics on Maps',
                      icon: MapPin,
                    },
                  ] as const
                ).map((mode) => {
                  const Icon = mode.icon;
                  const active = groundingMode === mode.id;
                  return (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() => setGroundingMode(mode.id)}
                      className={`w-full text-left p-2.5 rounded-lg border transition-colors cursor-pointer ${
                        active
                          ? 'bg-teal-50 dark:bg-teal-950/60 border-teal-300 dark:border-teal-700 text-teal-900 dark:text-teal-200'
                          : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                      }`}
                    >
                      <div className="flex items-center gap-2 text-xs font-semibold">
                        <Icon className="h-3.5 w-3.5 shrink-0" />
                        <span>{mode.label}</span>
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 pl-5.5">
                        {mode.desc}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block">
                Clinical Specialty
              </label>
              <div className="grid grid-cols-1 gap-1.5">
                {(
                  [
                    { id: 'clinical', label: 'Infectious Disease', icon: Stethoscope },
                    { id: 'epidemiology', label: 'Epidemiology', icon: Globe },
                    { id: 'pharmacology', label: 'Pharmacology', icon: Pill },
                    { id: 'governance', label: 'Records Governance', icon: ShieldCheck },
                  ] as const
                ).map((spec) => {
                  const Icon = spec.icon;
                  const active = specialty === spec.id;
                  return (
                    <button
                      key={spec.id}
                      type="button"
                      onClick={() => setSpecialty(spec.id)}
                      className={`flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                        active
                          ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-950'
                          : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5 shrink-0" />
                      <span>{spec.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block">
                Consultation Depth
              </label>
              <select
                value={profile}
                onChange={(e) => setProfile(e.target.value as ClinicalProfile)}
                className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-teal-600/25"
              >
                <option value="rapid">Rapid Triage Brief</option>
                <option value="reference">Standard Clinical Reference</option>
                <option value="complex">Complex Case Analysis</option>
                <option value="deep">Deep Differential Review</option>
              </select>
            </div>
          </Card>
        </div>

        {/* Main Consultation Thread */}
        <Card className="lg:col-span-9 flex flex-col h-[640px] overflow-hidden">
          {/* Quick Prompts Bar */}
          <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 flex items-center gap-2 overflow-x-auto">
            {QUICK_PROMPTS.map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={() => sendMessage(item.prompt, item.mode)}
                disabled={isLoading}
                className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-teal-500 text-xs font-medium text-slate-700 dark:text-slate-300 whitespace-nowrap shrink-0 transition-colors cursor-pointer disabled:opacity-50"
              >
                {item.label}
              </button>
            ))}
          </div>

          {/* Messages Viewport */}
          <div className="flex-1 overflow-y-auto p-5 space-y-5">
            {messages.map((msg) => {
              const isUser = msg.role === 'user';
              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                >
                  <div className="text-[11px] text-slate-400 dark:text-slate-500 mb-1 px-1">
                    {isUser ? currentUser.name : 'Clinical Reference Desk'} ·{' '}
                    {new Date(msg.timestamp).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </div>

                  <div
                    className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                      isUser
                        ? 'bg-teal-700 dark:bg-teal-600 text-white rounded-br-sm'
                        : 'bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 rounded-bl-sm'
                    }`}
                  >
                    {msg.content}

                    {/* Grounded Web Literature Citations */}
                    {msg.webSources && msg.webSources.length > 0 && (
                      <div className="mt-4 pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
                        <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                          <BookOpen className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400" />
                          <span>Referenced Sources</span>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {msg.webSources.map((src, idx) => (
                            <a
                              key={`${src.uri}-${idx}`}
                              href={src.uri}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-teal-500 text-xs text-teal-800 dark:text-teal-300 transition-colors"
                            >
                              <span className="truncate max-w-[220px]">{src.title}</span>
                              <ExternalLink className="h-3 w-3 shrink-0" />
                            </a>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Grounded Google Maps Places & Review Snippets */}
                    {msg.mapPlaces && msg.mapPlaces.length > 0 && (
                      <div className="mt-4 pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
                        <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                          <Navigation className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400" />
                          <span>Verified Facilities on Google Maps</span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {msg.mapPlaces.map((place, idx) => (
                            <div
                              key={`${place.uri}-${idx}`}
                              className="p-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 space-y-1.5"
                            >
                              <a
                                href={place.uri}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-800 dark:text-teal-300 hover:underline"
                              >
                                <MapPin className="h-3.5 w-3.5 shrink-0" />
                                <span className="truncate">{place.title}</span>
                                <ExternalLink className="h-3 w-3 shrink-0" />
                              </a>
                              {place.reviewSnippets && place.reviewSnippets.length > 0 && (
                                <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2">
                                  “{place.reviewSnippets[0]}”
                                </p>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}

            {isLoading && (
              <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 px-2">
                <Loader2 className="h-4 w-4 animate-spin text-teal-700 dark:text-teal-400" />
                <span>
                  {groundingMode === 'search'
                    ? 'Reviewing medical literature…'
                    : groundingMode === 'maps'
                    ? 'Locating nearby facilities…'
                    : 'Preparing clinical reference…'}
                </span>
              </div>
            )}

            {errorMsg && (
              <div className="p-3 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 text-xs text-red-700 dark:text-red-300">
                {errorMsg}
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Composer */}
          <form
            onSubmit={handleSubmit}
            className="p-4 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-2.5"
          >
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={
                  groundingMode === 'search'
                    ? 'Search infectious disease guidelines or clinical updates…'
                    : groundingMode === 'maps'
                    ? 'Find hospitals, diagnostic laboratories, or isolation clinics…'
                    : 'Enter clinical symptoms, pathogen protocol, or dosing question…'
                }
                className="flex-1 h-10 px-3.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-600/25 focus:border-teal-600"
              />
              <Button type="submit" variant="primary" disabled={isLoading || !input.trim()}>
                <Send className="h-4 w-4" />
                <span className="hidden sm:inline">Send</span>
              </Button>
            </div>

            <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
              <AudioTranscriber
                buttonLabel="Dictate Question"
                onTranscriptionComplete={(text) =>
                  setInput((prev) => (prev ? `${prev} ${text}` : text))
                }
              />
              <span className="hidden sm:inline">
                Clinical support tool — verify all treatment decisions with attending physician.
              </span>
            </div>
          </form>
        </Card>
      </div>
    </div>
  );
};
