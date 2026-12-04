import React, { useState, useEffect } from 'react';
import { useHospital } from '../context/HospitalContext';
import { db } from '../firebase';
import type { CommunityTip } from '../types/hospital';
import {
  collection,
  addDoc,
  getDocs,
  updateDoc,
  doc,
  serverTimestamp,
} from 'firebase/firestore';
import {
  ThumbsUp,
  MessageCircle,
  Send,
  ShieldCheck,
  Sparkles,
  CheckCircle2,
} from 'lucide-react';

const TIP_CATEGORIES = [
  'All Topics',
  'Everyday Wellness',
  'Sleep & Calm',
  'Family Care',
  'Nutrition',
  'Visit Prep',
];

const STARTER_TIPS: CommunityTip[] = [
  {
    id: 'starter-1',
    authorUid: 'community-1',
    authorName: 'Dr. Clara Henderson',
    authorRole: 'Doctor',
    category: 'Visit Prep',
    title: 'Snap a clear daylight photo before rashes fade',
    body: 'Skin rashes often change appearance by the time your appointment begins. Taking one sharp photo near a sunlit window helps your doctor compare changes accurately.',
    helpfulCount: 19,
    createdAt: Date.now() - 86400000 * 2,
  },
  {
    id: 'starter-2',
    authorUid: 'community-2',
    authorName: 'Tunde A.',
    authorRole: 'Patient',
    category: 'Sleep & Calm',
    title: 'Ten minutes of 4-7-8 breathing before evening consults',
    body: 'Using the Waiting Room breathing reel for just five minutes lowered my resting pulse before my blood pressure check.',
    helpfulCount: 14,
    createdAt: Date.now() - 86400000,
  },
  {
    id: 'starter-3',
    authorUid: 'community-3',
    authorName: 'Dr. Wei Chen',
    authorRole: 'Doctor',
    category: 'Everyday Wellness',
    title: 'Keep a glass of water next to every prescription bottle',
    body: 'Taking oral capsules with a full glass of water protects the esophagus and helps you remember doses consistently.',
    helpfulCount: 23,
    createdAt: Date.now() - 43200000,
  },
];

export const CommunityHealthTips: React.FC = () => {
  const { currentUser, firebaseUser, addToast } = useHospital();
  const [tips, setTips] = useState<CommunityTip[]>(STARTER_TIPS);
  const [selectedCategory, setSelectedCategory] = useState('All Topics');
  const [newCategory, setNewCategory] = useState('Everyday Wellness');
  const [newTitle, setNewTitle] = useState('');
  const [newBody, setNewBody] = useState('');
  const [isPosting, setIsPosting] = useState(false);
  const [upvotedIds, setUpvotedIds] = useState<Set<string>>(() => new Set());

  useEffect(() => {
    let active = true;
    const loadTips = async () => {
      try {
        const snap = await getDocs(collection(db, 'communityTips'));
        if (!active || snap.empty) return;
        const loaded: CommunityTip[] = snap.docs.map((d) => {
          const data = d.data() as any;
          return {
            id: d.id,
            authorUid: String(data.authorUid || ''),
            authorName: String(data.authorName || 'Member'),
            authorRole: data.authorRole || 'Patient',
            category: String(data.category || 'Everyday Wellness'),
            title: String(data.title || ''),
            body: String(data.body || ''),
            helpfulCount: Number(data.helpfulCount || 0),
            createdAt: data.createdAt?.toMillis ? data.createdAt.toMillis() : Date.now(),
          };
        });
        setTips([...loaded, ...STARTER_TIPS].sort((a, b) => b.createdAt - a.createdAt));
      } catch {
        // stay with starter tips cleanly
      }
    };
    loadTips();
    return () => {
      active = false;
    };
  }, []);

  const handlePublishTip = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = newTitle.trim();
    const cleanBody = newBody.trim();
    if (cleanTitle.length < 3 || cleanBody.length < 6) {
      addToast({
        type: 'warning',
        title: 'Add a Few More Words',
        message: 'Include a clear headline and at least one helpful sentence.',
      });
      return;
    }

    setIsPosting(true);
    try {
      const uid = firebaseUser?.uid || currentUser.id;
      const newEntry: CommunityTip = {
        id: `tip-${Date.now()}`,
        authorUid: uid,
        authorName: currentUser.name,
        authorRole: currentUser.role,
        category: newCategory,
        title: cleanTitle.slice(0, 140),
        body: cleanBody.slice(0, 1200),
        helpfulCount: 0,
        createdAt: Date.now(),
      };

      if (firebaseUser) {
        const ref = await addDoc(collection(db, 'communityTips'), {
          authorUid: firebaseUser.uid,
          authorName: currentUser.name.slice(0, 120),
          authorRole: currentUser.role,
          category: newCategory.slice(0, 48),
          title: cleanTitle.slice(0, 140),
          body: cleanBody.slice(0, 1200),
          helpfulCount: 0,
          createdAt: serverTimestamp(),
        });
        newEntry.id = ref.id;
      }

      setTips((prev) => [newEntry, ...prev]);
      setNewTitle('');
      setNewBody('');
      addToast({
        type: 'success',
        title: 'Community Tip Shared',
        message: 'Thank you for helping other patients and families on Hospi-Chain.',
      });
    } catch {
      addToast({
        type: 'error',
        title: 'Could Not Post Tip',
        message: 'Please check your connection and try again.',
      });
    } finally {
      setIsPosting(false);
    }
  };

  const handleUpvote = async (tip: CommunityTip) => {
    if (upvotedIds.has(tip.id)) return;
    setUpvotedIds((prev) => new Set(prev).add(tip.id));
    setTips((prev) =>
      prev.map((item) =>
        item.id === tip.id ? { ...item, helpfulCount: item.helpfulCount + 1 } : item
      )
    );

    if (!tip.id.startsWith('starter-') && firebaseUser) {
      try {
        await updateDoc(doc(db, 'communityTips', tip.id), {
          helpfulCount: tip.helpfulCount + 1,
          updatedAt: serverTimestamp(),
        });
      } catch {
        // non-blocking
      }
    }
  };

  const visibleTips =
    selectedCategory === 'All Topics'
      ? tips
      : tips.filter((t) => t.category === selectedCategory);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Left: Share a Community Health Tip Form */}
      <div className="lg:col-span-5">
        <form
          onSubmit={handlePublishTip}
          className="rounded-2xl border border-rose-200/70 dark:border-slate-800 bg-gradient-to-br from-rose-50/60 via-white to-amber-50/40 dark:from-slate-900 dark:to-slate-900 p-5 sm:p-6 space-y-4 sticky top-20"
        >
          <div>
            <span className="text-[11px] font-bold uppercase tracking-widest text-rose-700 dark:text-rose-400 inline-flex items-center gap-1">
              <Sparkles className="h-3.5 w-3.5" />
              <span>Community Wellness Board</span>
            </span>
            <h3 className="text-lg font-bold text-slate-900 dark:text-white mt-0.5">
              Share a Practical Health Tip or Q&amp;A
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
              Exchange everyday wellness habits, visit prep advice, and general health questions. Keep posts general—never share private phone numbers or medical IDs.
            </p>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Topic Category
            </label>
            <select
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value)}
              className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-white"
            >
              {TIP_CATEGORIES.filter((c) => c !== 'All Topics').map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Headline
            </label>
            <input
              type="text"
              required
              maxLength={140}
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="e.g., Warm ginger water helped soothe my seasonal cough"
              className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-teal-600"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Your Tip or General Question
            </label>
            <textarea
              required
              rows={4}
              maxLength={1200}
              value={newBody}
              onChange={(e) => setNewBody(e.target.value)}
              placeholder="Share what worked for you or ask a general wellness question…"
              className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-teal-600 resize-none"
            />
          </div>

          <button
            type="submit"
            disabled={isPosting}
            className="w-full h-10 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold inline-flex items-center justify-center gap-2 shadow-sm cursor-pointer disabled:opacity-60"
          >
            <Send className="h-3.5 w-3.5" />
            <span>{isPosting ? 'Publishing…' : 'Publish to Community Board'}</span>
          </button>
        </form>
      </div>

      {/* Right: Filterable Community Health Tips Feed */}
      <div className="lg:col-span-7 space-y-4">
        <div className="flex flex-wrap gap-1.5">
          {TIP_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                selectedCategory === cat
                  ? 'bg-teal-700 text-white'
                  : 'bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="space-y-3.5">
          {visibleTips.map((tip) => {
            const isClinician =
              tip.authorRole === 'Doctor' ||
              tip.authorRole === 'Dentist' ||
              tip.authorRole === 'Surgeon' ||
              tip.authorRole === 'Admin';
            const upvoted = upvotedIds.has(tip.id);

            return (
              <div
                key={tip.id}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-slate-900 dark:text-white">
                      {tip.authorName}
                    </span>
                    {isClinician && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300 text-[10px] font-bold">
                        <ShieldCheck className="h-3 w-3" />
                        <span>Verified {tip.authorRole}</span>
                      </span>
                    )}
                  </div>
                  <span className="px-2.5 py-0.5 rounded-md bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-300 text-[11px] font-semibold">
                    {tip.category}
                  </span>
                </div>

                <div className="space-y-1">
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white leading-snug">
                    {tip.title}
                  </h4>
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    {tip.body}
                  </p>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => handleUpvote(tip)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                      upvoted
                        ? 'bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-teal-50'
                    }`}
                  >
                    {upvoted ? (
                      <CheckCircle2 className="h-3.5 w-3.5 text-teal-600" />
                    ) : (
                      <ThumbsUp className="h-3.5 w-3.5" />
                    )}
                    <span>Helpful ({tip.helpfulCount})</span>
                  </button>
                  <span className="text-[11px] text-slate-400 inline-flex items-center gap-1">
                    <MessageCircle className="h-3 w-3" />
                    <span>{new Date(tip.createdAt).toLocaleDateString()}</span>
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
