import React, { useState, useEffect } from 'react';
import { useHospital } from '../context/HospitalContext';
import { db } from '../firebase';
import type { WellnessCheckinEntry } from '../types/hospital';
import {
  collection,
  doc,
  setDoc,
  getDocs,
  query,
  where,
  serverTimestamp,
} from 'firebase/firestore';
import {
  Flame,
  Droplets,
  Footprints,
  Moon,
  Wind,
  CheckCircle2,
  BookOpen,
  Bookmark,
  BookmarkCheck,
  Sparkles,
} from 'lucide-react';

const MOODS: WellnessCheckinEntry['mood'][] = [
  'Energized',
  'Calm',
  'Steady',
  'Tired',
  'Recovering',
];

const HEALTH_LIBRARY_ARTICLES = [
  {
    id: 'lib-1',
    topic: 'Hydration Science',
    readTime: '2 min',
    title: 'Why Morning Water Before Coffee Boosts Focus & Digestion',
    summary: 'Overnight breathing uses nearly half a liter of water. Starting with 300ml of plain water restores plasma volume and steadies energy before caffeine.',
  },
  {
    id: 'lib-2',
    topic: 'Heart Health',
    readTime: '3 min',
    title: 'Ten-Minute Post-Meal Walks: Small Habit, Big Vascular Payoff',
    summary: 'Gentle walking after lunch or dinner activates leg muscles that absorb glucose smoothly without demanding intense gym workouts.',
  },
  {
    id: 'lib-3',
    topic: 'Oral Wellness',
    readTime: '2 min',
    title: 'Why Gum Health Connects Directly to Whole-Body Immunity',
    summary: 'Daily flossing and gentle evening brushing reduce chronic low-grade inflammation that otherwise burdens blood vessels.',
  },
  {
    id: 'lib-4',
    topic: 'Sleep Recovery',
    readTime: '3 min',
    title: 'Keeping a Steady Wake Time Matters More Than Perfect Bedtimes',
    summary: 'Waking within the same 30-minute window anchors your internal circadian clock, making falling asleep easier the very next night.',
  },
];

function getTodayKey(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export const WellnessStreakHub: React.FC = () => {
  const { firebaseUser, addToast } = useHospital();
  const todayKey = getTodayKey();

  const [waterGlasses, setWaterGlasses] = useState(0);
  const [movementMins, setMovementMins] = useState(0);
  const [sleepHours, setSleepHours] = useState(0);
  const [calmMinutes, setCalmMinutes] = useState(0);
  const [mood, setMood] = useState<WellnessCheckinEntry['mood']>('Calm');
  const [historyKeys, setHistoryKeys] = useState<string[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const [savedToday, setSavedToday] = useState(false);
  const [savedArticles, setSavedArticles] = useState<Set<string>>(() => {
    try {
      const raw = localStorage.getItem('hospichain_saved_articles');
      return raw ? new Set(JSON.parse(raw)) : new Set();
    } catch {
      return new Set();
    }
  });

  useEffect(() => {
    if (!firebaseUser) return;
    let active = true;
    const loadCheckins = async () => {
      try {
        const snap = await getDocs(
          query(collection(db, 'wellnessCheckins'), where('userId', '==', firebaseUser.uid))
        );
        if (!active || snap.empty) return;
        const dates: string[] = [];
        snap.docs.forEach((d) => {
          const data = d.data() as any;
          if (typeof data.dateKey === 'string') {
            dates.push(data.dateKey);
            if (data.dateKey === todayKey) {
              setWaterGlasses(Number(data.waterGlasses ?? 0));
              setMovementMins(Number(data.movementMins ?? 0));
              setSleepHours(Number(data.sleepHours ?? 0));
              setCalmMinutes(Number(data.calmMinutes ?? 0));
              if (MOODS.includes(data.mood)) setMood(data.mood);
              setSavedToday(true);
            }
          }
        });
        if (dates.length > 0) {
          setHistoryKeys(Array.from(new Set(dates)).sort());
        }
      } catch {
        // leave empty if none loaded
      }
    };
    loadCheckins();
    return () => {
      active = false;
    };
  }, [firebaseUser, todayKey]);

  const handleSaveToday = async () => {
    if (!firebaseUser) {
      addToast({
        type: 'warning',
        title: 'Sign In Required',
        message: 'Please sign in to save your wellness check-in.',
      });
      return;
    }
    setIsSaving(true);
    try {
      const docId = `${firebaseUser.uid}_${todayKey}`.replace(/[^a-zA-Z0-9_-]/g, '_');
      await setDoc(doc(db, 'wellnessCheckins', docId), {
        userId: firebaseUser.uid,
        dateKey: todayKey,
        waterGlasses,
        movementMins,
        sleepHours,
        calmMinutes,
        mood,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setSavedToday(true);
      setHistoryKeys((prev) => Array.from(new Set([...prev, todayKey])).sort());
      addToast({
        type: 'success',
        title: 'Daily Wellness Logged',
        message: 'Your real daily wellness check-in has been saved to your account.',
      });
    } catch (err) {
      console.error('Failed to save wellness check-in:', err);
      addToast({
        type: 'error',
        title: 'Could Not Save Check-In',
        message: 'Please check your connection and try saving again.',
      });
    } finally {
      setIsSaving(false);
    }
  };

  // Real count of saved check-in days (0 when none logged yet)
  const streakDays = historyKeys.length;

  // Build 7-day rolling calendar strip
  const last7Days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
      d.getDate()
    ).padStart(2, '0')}`;
    const label = d.toLocaleDateString(undefined, { weekday: 'short' });
    return { key, label, completed: historyKeys.includes(key) || (key === todayKey && savedToday) };
  });

  const toggleArticle = (id: string) => {
    setSavedArticles((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      try {
        localStorage.setItem('hospichain_saved_articles', JSON.stringify(Array.from(next)));
      } catch {
        // ignore storage quota errors
      }
      return next;
    });
  };

  return (
    <div className="space-y-6">
      {/* Top Streak & Daily Check-In Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Colorful Daily Check-In Controls */}
        <div className="lg:col-span-7 rounded-2xl border border-amber-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-widest text-amber-700 dark:text-amber-400">
                Daily Habits · {todayKey}
              </span>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white mt-0.5">
                Log Today’s Wellness Check-In
              </h3>
            </div>
            {savedToday && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300 text-xs font-semibold">
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>Checked In Today</span>
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Water */}
            <div className="rounded-xl border border-teal-200/70 dark:border-slate-800 bg-teal-50/50 dark:bg-slate-950/60 p-4 space-y-2">
              <div className="flex items-center justify-between text-xs font-semibold text-teal-900 dark:text-teal-300">
                <span className="inline-flex items-center gap-1.5">
                  <Droplets className="h-4 w-4 text-teal-600" />
                  <span>Hydration</span>
                </span>
                <span className="font-mono tabular-nums">{waterGlasses} / 8 glasses</span>
              </div>
              <input
                type="range"
                min={0}
                max={12}
                value={waterGlasses}
                onChange={(e) => setWaterGlasses(Number(e.target.value))}
                className="w-full accent-teal-600 cursor-pointer"
              />
            </div>

            {/* Movement */}
            <div className="rounded-xl border border-amber-200/70 dark:border-slate-800 bg-amber-50/50 dark:bg-slate-950/60 p-4 space-y-2">
              <div className="flex items-center justify-between text-xs font-semibold text-amber-950 dark:text-amber-300">
                <span className="inline-flex items-center gap-1.5">
                  <Footprints className="h-4 w-4 text-amber-600" />
                  <span>Movement</span>
                </span>
                <span className="font-mono tabular-nums">{movementMins} mins</span>
              </div>
              <input
                type="range"
                min={0}
                max={120}
                step={5}
                value={movementMins}
                onChange={(e) => setMovementMins(Number(e.target.value))}
                className="w-full accent-amber-600 cursor-pointer"
              />
            </div>

            {/* Sleep */}
            <div className="rounded-xl border border-cyan-200/70 dark:border-slate-800 bg-cyan-50/50 dark:bg-slate-950/60 p-4 space-y-2">
              <div className="flex items-center justify-between text-xs font-semibold text-cyan-950 dark:text-cyan-300">
                <span className="inline-flex items-center gap-1.5">
                  <Moon className="h-4 w-4 text-cyan-600" />
                  <span>Restful Sleep</span>
                </span>
                <span className="font-mono tabular-nums">{sleepHours} hrs</span>
              </div>
              <input
                type="range"
                min={3}
                max={12}
                step={0.5}
                value={sleepHours}
                onChange={(e) => setSleepHours(Number(e.target.value))}
                className="w-full accent-cyan-600 cursor-pointer"
              />
            </div>

            {/* Calm Breathing */}
            <div className="rounded-xl border border-rose-200/70 dark:border-slate-800 bg-rose-50/50 dark:bg-slate-950/60 p-4 space-y-2">
              <div className="flex items-center justify-between text-xs font-semibold text-rose-950 dark:text-rose-300">
                <span className="inline-flex items-center gap-1.5">
                  <Wind className="h-4 w-4 text-rose-600" />
                  <span>Calm Breathing</span>
                </span>
                <span className="font-mono tabular-nums">{calmMinutes} mins</span>
              </div>
              <input
                type="range"
                min={0}
                max={60}
                step={5}
                value={calmMinutes}
                onChange={(e) => setCalmMinutes(Number(e.target.value))}
                className="w-full accent-rose-600 cursor-pointer"
              />
            </div>
          </div>

          {/* Mood Selector */}
          <div className="space-y-2">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              How are you feeling today?
            </span>
            <div className="flex flex-wrap gap-2">
              {MOODS.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMood(m)}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                    mood === m
                      ? 'border-teal-700 bg-teal-700 text-white'
                      : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300 hover:border-teal-400'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            disabled={isSaving}
            onClick={handleSaveToday}
            className="h-10 px-5 rounded-xl bg-gradient-to-r from-teal-700 to-emerald-600 hover:from-teal-800 hover:to-emerald-700 text-white text-xs font-bold inline-flex items-center gap-2 shadow-sm cursor-pointer disabled:opacity-60"
          >
            <Sparkles className="h-4 w-4" />
            <span>{isSaving ? 'Saving Check-In…' : 'Save Today’s Check-In'}</span>
          </button>
        </div>

        {/* Right: Warm Streak Counter Card */}
        <div className="lg:col-span-5 rounded-2xl bg-gradient-to-br from-teal-900 via-teal-800 to-amber-900 text-white p-6 flex flex-col justify-between gap-6 shadow-md">
          <div className="flex items-start justify-between">
            <div>
              <span className="text-xs font-bold uppercase tracking-widest text-amber-300">
                Personal Wellness Streak
              </span>
              <div className="flex items-baseline gap-2 mt-2">
                <span className="text-5xl font-extrabold tabular-nums">{streakDays}</span>
                <span className="text-sm font-semibold text-teal-100">
                  {streakDays === 1 ? 'Day Active' : 'Days Logged'}
                </span>
              </div>
              <p className="text-xs text-teal-100/90 mt-2 leading-relaxed">
                Checking in daily builds simple, lasting energy habits and keeps your care history ready for your next doctor visit.
              </p>
            </div>
            <div className="h-12 w-12 rounded-2xl bg-amber-400/20 border border-amber-300/40 flex items-center justify-center shrink-0">
              <Flame className="h-6 w-6 text-amber-300" />
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="text-xs font-semibold text-amber-200">Last 7 Days</div>
            <div className="grid grid-cols-7 gap-2">
              {last7Days.map((day) => (
                <div
                  key={day.key}
                  className={`rounded-xl py-2.5 text-center border text-xs font-semibold ${
                    day.completed
                      ? 'bg-amber-400 text-slate-950 border-amber-300 shadow-xs'
                      : 'bg-white/10 text-teal-100 border-white/15'
                  }`}
                >
                  <div>{day.label}</div>
                  <div className="mt-1 text-[10px]">{day.completed ? '✓' : '·'}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Preventive Health Reading Library */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h4 className="text-base font-bold text-slate-900 dark:text-white inline-flex items-center gap-2">
            <BookOpen className="h-4 w-4 text-teal-700 dark:text-teal-400" />
            <span>Quick Health Reading Library</span>
          </h4>
          <span className="text-xs text-slate-500">{savedArticles.size} bookmarked</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {HEALTH_LIBRARY_ARTICLES.map((art) => {
            const bookmarked = savedArticles.has(art.id);
            return (
              <div
                key={art.id}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between gap-3"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-bold uppercase tracking-wider text-teal-700 dark:text-teal-400">
                      {art.topic} · {art.readTime} read
                    </span>
                    <button
                      type="button"
                      onClick={() => toggleArticle(art.id)}
                      className="text-slate-400 hover:text-rose-600 cursor-pointer"
                      aria-label="Bookmark article"
                    >
                      {bookmarked ? (
                        <BookmarkCheck className="h-4 w-4 text-rose-500" />
                      ) : (
                        <Bookmark className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                  <h5 className="text-sm font-bold text-slate-900 dark:text-white leading-snug">
                    {art.title}
                  </h5>
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    {art.summary}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
