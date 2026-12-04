import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  HEALTH_MEDIA_CATALOG,
  HealthMediaItem,
  MediaKind,
} from '../data/mediaCatalog';
import {
  Play,
  Pause,
  Volume2,
  VolumeX,
  Search,
  Bookmark,
  BookmarkCheck,
  Film,
  GraduationCap,
  Tv,
  CheckCircle2,
  SkipForward,
  Mic,
  Sparkles,
} from 'lucide-react';

export const HealthMediaHub: React.FC = () => {
  const [filterKind, setFilterKind] = useState<'all' | MediaKind | 'saved'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedItem, setSelectedItem] = useState<HealthMediaItem>(HEALTH_MEDIA_CATALOG[0]);
  const [playerMode, setPlayerMode] = useState<'reel' | 'youtube'>('reel');
  const [isPlaying, setIsPlaying] = useState(true);
  const [audioEnabled, setAudioEnabled] = useState(false);
  const [voiceNarration, setVoiceNarration] = useState(false);
  const [chapterIndex, setChapterIndex] = useState(0);
  const [progress, setProgress] = useState(0);
  const [savedIds, setSavedIds] = useState<Set<string>>(() => new Set(['edu-01', 'ent-01']));
  const [watchedIds, setWatchedIds] = useState<Set<string>>(() => new Set());

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const gainNodeRef = useRef<GainNode | null>(null);
  const oscNodesRef = useRef<OscillatorNode[]>([]);

  const educationalCount = HEALTH_MEDIA_CATALOG.filter((m) => m.kind === 'educational').length;
  const entertainmentCount = HEALTH_MEDIA_CATALOG.filter((m) => m.kind === 'entertainment').length;

  const filteredItems = HEALTH_MEDIA_CATALOG.filter((item) => {
    if (filterKind === 'saved' && !savedIds.has(item.id)) return false;
    if ((filterKind === 'educational' || filterKind === 'entertainment') && item.kind !== filterKind) {
      return false;
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        item.title.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.summary.toLowerCase().includes(q)
      );
    }
    return true;
  });

  // Stop soothing harmonic WebAudio chords cleanly
  const stopAmbientSound = useCallback(() => {
    oscNodesRef.current.forEach((osc) => {
      try {
        osc.stop();
        osc.disconnect();
      } catch {}
    });
    oscNodesRef.current = [];
    try {
      audioCtxRef.current?.close();
    } catch {}
    audioCtxRef.current = null;
    gainNodeRef.current = null;
  }, []);

  // Start warm, gentle harmonic ambient pad tailored to the selected channel's root frequency
  const startAmbientSound = useCallback(
    (rootFreq: number) => {
      stopAmbientSound();
      try {
        const ctx = new AudioContext();
        const masterGain = ctx.createGain();
        masterGain.gain.setValueAtTime(0.001, ctx.currentTime);
        masterGain.gain.exponentialRampToValueAtTime(0.045, ctx.currentTime + 1.2);
        masterGain.connect(ctx.destination);

        // Warm major-9th harmonic triad (root, major 3rd, perfect 5th)
        const ratios = [1, 1.25, 1.5];
        const oscs: OscillatorNode[] = ratios.map((ratio, idx) => {
          const osc = ctx.createOscillator();
          const oscGain = ctx.createGain();
          osc.type = idx === 0 ? 'sine' : 'triangle';
          osc.frequency.setValueAtTime(rootFreq * ratio, ctx.currentTime);
          oscGain.gain.setValueAtTime(idx === 0 ? 0.5 : 0.22, ctx.currentTime);
          osc.connect(oscGain);
          oscGain.connect(masterGain);
          osc.start();
          return osc;
        });

        audioCtxRef.current = ctx;
        gainNodeRef.current = masterGain;
        oscNodesRef.current = oscs;
      } catch {
        // ignore audio autoplay block until user interacts
      }
    },
    [stopAmbientSound]
  );

  // Sync ambient audio state
  useEffect(() => {
    if (playerMode === 'reel' && isPlaying && audioEnabled) {
      startAmbientSound(selectedItem.ambientFreq);
    } else {
      stopAmbientSound();
    }
    return () => {
      stopAmbientSound();
    };
  }, [playerMode, isPlaying, audioEnabled, selectedItem.ambientFreq, startAmbientSound, stopAmbientSound]);

  // Spoken voice narration via browser Web Speech API when toggled on
  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    if (playerMode === 'reel' && isPlaying && voiceNarration) {
      const ch = selectedItem.chapters[chapterIndex];
      if (ch) {
        try {
          const utter = new SpeechSynthesisUtterance(`${ch.heading}. ${ch.caption}`);
          utter.rate = 0.94;
          utter.pitch = 1.0;
          window.speechSynthesis.speak(utter);
        } catch {}
      }
    }
    return () => {
      try {
        window.speechSynthesis.cancel();
      } catch {}
    };
  }, [playerMode, isPlaying, voiceNarration, selectedItem, chapterIndex]);

  // Chapter auto-advance & smooth progress bar for the interactive animated reel
  useEffect(() => {
    if (playerMode !== 'reel' || !isPlaying) return;
    const interval = window.setInterval(() => {
      setProgress((prev) => {
        if (prev >= 100) {
          setChapterIndex((ch) => {
            const next = (ch + 1) % selectedItem.chapters.length;
            if (next === 0) {
              setWatchedIds((w) => new Set(w).add(selectedItem.id));
            }
            return next;
          });
          return 0;
        }
        return prev + 1.25;
      });
    }, 100);
    return () => window.clearInterval(interval);
  }, [playerMode, isPlaying, selectedItem]);

  // Rich interactive HTML5 Canvas animation tailored to each video's visual theme
  useEffect(() => {
    if (playerMode !== 'reel') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
    let t = 0;

    const draw = () => {
      const w = canvas.width;
      const h = canvas.height;
      if (isPlaying) t += 0.018;

      const [c1, c2, c3] = selectedItem.palette;

      // Rich layered gradient sky/backdrop
      const grad = ctx.createLinearGradient(0, 0, w, h);
      grad.addColorStop(0, c1);
      grad.addColorStop(0.55, '#0F172A');
      grad.addColorStop(1, c2);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      if (selectedItem.canvasTheme === 'breath') {
        // Luminous 4-7-8 breathing rings
        const cycle = (Math.sin(t * 0.65) + 1) / 2;
        const radius = 58 + cycle * 64;
        for (let ring = 3; ring >= 1; ring--) {
          ctx.beginPath();
          ctx.arc(w / 2, h / 2 - 10, radius + ring * 26, 0, Math.PI * 2);
          ctx.fillStyle = ring === 1 ? `${c2}55` : ring === 2 ? `${c3}25` : `${c1}22`;
          ctx.fill();
        }
        ctx.beginPath();
        ctx.arc(w / 2, h / 2 - 10, radius, 0, Math.PI * 2);
        ctx.fillStyle = `${c3}CC`;
        ctx.fill();
      } else if (selectedItem.canvasTheme === 'waves') {
        // Layered flowing ocean tides
        for (let layer = 0; layer < 4; layer++) {
          ctx.beginPath();
          ctx.moveTo(0, h);
          const baseY = h * (0.48 + layer * 0.12);
          for (let x = 0; x <= w; x += 12) {
            const y =
              baseY +
              Math.sin(x * 0.012 + t * (1.2 + layer * 0.3) + layer) * (16 - layer * 2) +
              Math.cos(x * 0.006 - t * 0.8) * 8;
            ctx.lineTo(x, y);
          }
          ctx.lineTo(w, h);
          ctx.closePath();
          ctx.fillStyle = layer % 2 === 0 ? `${c2}55` : `${c3}44`;
          ctx.fill();
        }
      } else if (selectedItem.canvasTheme === 'pulse') {
        // Smooth calm cardiology ECG wave & glowing ambient orbs
        ctx.strokeStyle = `${c3}EE`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        for (let x = 0; x <= w; x += 4) {
          const phase = ((x * 0.035 - t * 4) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
          let beat = 0;
          if (phase > 2.6 && phase < 3.0) beat = -48 * Math.sin(((phase - 2.6) / 0.4) * Math.PI);
          else if (phase >= 3.0 && phase < 3.25) beat = 22 * Math.sin(((phase - 3.0) / 0.25) * Math.PI);
          else if (phase > 3.6 && phase < 4.3) beat = -14 * Math.sin(((phase - 3.6) / 0.7) * Math.PI);
          const y = h * 0.5 + beat;
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      } else if (selectedItem.canvasTheme === 'rain') {
        // Gentle raindrops & expanding courtyard ripples
        ctx.strokeStyle = `${c2}77`;
        ctx.lineWidth = 1.5;
        for (let i = 0; i < 36; i++) {
          const rx = ((i * 73 + t * 22) % (w + 40)) - 20;
          const ry = ((i * 47 + t * 180) % (h + 40)) - 20;
          ctx.beginPath();
          ctx.moveTo(rx, ry);
          ctx.lineTo(rx - 3, ry + 14);
          ctx.stroke();
        }
        for (let r = 0; r < 6; r++) {
          const cx = ((r * 137 + 80) % (w - 100)) + 50;
          const cy = h * 0.65 + (r % 3) * 24;
          const rad = ((t * 32 + r * 28) % 60) + 6;
          ctx.beginPath();
          ctx.ellipse(cx, cy, rad, rad * 0.35, 0, 0, Math.PI * 2);
          ctx.strokeStyle = `${c3}${Math.max(15, 90 - Math.round(rad)).toString(16).padStart(2, '0')}`;
          ctx.stroke();
        }
      } else if (selectedItem.canvasTheme === 'sunbeams') {
        // Warm golden sunbeams drifting across garden canopy
        for (let i = 0; i < 7; i++) {
          const x = (w / 7) * i + Math.sin(t * 0.5 + i) * 30;
          const beam = ctx.createLinearGradient(x, 0, x + 90, h);
          beam.addColorStop(0, `${c3}55`);
          beam.addColorStop(1, 'rgba(255,255,255,0)');
          ctx.fillStyle = beam;
          ctx.beginPath();
          ctx.moveTo(x, 0);
          ctx.lineTo(x + 70, 0);
          ctx.lineTo(x + 160, h);
          ctx.lineTo(x + 50, h);
          ctx.closePath();
          ctx.fill();
        }
      } else {
        // Floating botanical petals & warm aurora orbs
        for (let i = 0; i < 14; i++) {
          const cx = ((i * 89 + Math.sin(t * 0.6 + i) * 65 + w) % w);
          const cy = ((i * 53 + Math.cos(t * 0.5 + i * 0.7) * 45 + h) % h);
          const r = 24 + (i % 4) * 18;
          const orb = ctx.createRadialGradient(cx, cy, 2, cx, cy, r);
          orb.addColorStop(0, i % 2 === 0 ? `${c3}99` : `${c2}88`);
          orb.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = orb;
          ctx.beginPath();
          ctx.arc(cx, cy, r, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      animId = window.requestAnimationFrame(draw);
    };

    animId = window.requestAnimationFrame(draw);
    return () => window.cancelAnimationFrame(animId);
  }, [playerMode, isPlaying, selectedItem]);

  const handleSelectItem = (item: HealthMediaItem) => {
    setSelectedItem(item);
    setChapterIndex(0);
    setProgress(0);
    setIsPlaying(true);
  };

  const handleNextItem = () => {
    const idx = HEALTH_MEDIA_CATALOG.findIndex((m) => m.id === selectedItem.id);
    const next = HEALTH_MEDIA_CATALOG[(idx + 1) % HEALTH_MEDIA_CATALOG.length];
    handleSelectItem(next);
  };

  const toggleSave = (id: string) => {
    setSavedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const activeChapter = selectedItem.chapters[chapterIndex] || selectedItem.chapters[0];

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="rounded-2xl border border-amber-200/80 dark:border-slate-800 bg-gradient-to-r from-teal-50 via-[#FFFDF9] to-amber-50 dark:from-slate-900 dark:to-slate-900 p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-widest text-amber-700 dark:text-amber-400">
            Waiting Room Media &amp; Wellness Studio
          </span>
          <h3 className="text-xl font-bold text-slate-900 dark:text-white mt-0.5">
            {HEALTH_MEDIA_CATALOG.length} Health &amp; Relaxation Channels
          </h3>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-1">
            {educationalCount} practical health videos and {entertainmentCount} calming entertainment channels—play built-in narrated reels or switch to YouTube video anytime.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0 text-xs">
          <div className="rounded-xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 px-3.5 py-2 text-center">
            <div className="font-bold text-teal-700 dark:text-teal-400 tabular-nums text-base">
              {watchedIds.size}
            </div>
            <div className="text-[11px] text-slate-500">Watched</div>
          </div>
          <div className="rounded-xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 px-3.5 py-2 text-center">
            <div className="font-bold text-rose-600 dark:text-rose-400 tabular-nums text-base">
              {savedIds.size}
            </div>
            <div className="text-[11px] text-slate-500">Saved</div>
          </div>
        </div>
      </div>

      {/* Featured Dual-Mode Player Stage */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-8 rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-950 text-white shadow-lg flex flex-col">
          {/* Mode Switcher Bar */}
          <div className="px-4 py-3 bg-slate-900/95 border-b border-white/10 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span
                className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider shrink-0 ${
                  selectedItem.kind === 'educational'
                    ? 'bg-teal-500/20 text-teal-300 border border-teal-400/30'
                    : 'bg-amber-500/20 text-amber-300 border border-amber-400/30'
                }`}
              >
                {selectedItem.kind === 'educational' ? 'Educational' : 'Entertainment'}
              </span>
              <span className="text-xs font-semibold text-white truncate">
                {selectedItem.title}
              </span>
            </div>

            <div className="inline-flex items-center gap-1 bg-slate-950 p-1 rounded-lg border border-white/10 shrink-0">
              <button
                type="button"
                onClick={() => setPlayerMode('reel')}
                className={`px-2.5 py-1 rounded-md text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                  playerMode === 'reel'
                    ? 'bg-teal-600 text-white'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Sparkles className="h-3 w-3" />
                <span>Interactive Reel</span>
              </button>
              <button
                type="button"
                onClick={() => setPlayerMode('youtube')}
                className={`px-2.5 py-1 rounded-md text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                  playerMode === 'youtube'
                    ? 'bg-rose-600 text-white'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Tv className="h-3 w-3" />
                <span>YouTube Video</span>
              </button>
            </div>
          </div>

          {/* Video / Interactive Animated Stage */}
          <div className="relative aspect-video w-full bg-slate-950 overflow-hidden">
            {playerMode === 'youtube' ? (
              <iframe
                key={selectedItem.id}
                src={`https://www.youtube-nocookie.com/embed/${selectedItem.youtubeId}?rel=0&modestbranding=1`}
                title={selectedItem.title}
                className="h-full w-full border-0"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            ) : (
              <>
                {/* Subtle Editorial Photo Background Blended With Live Canvas Motion */}
                <img
                  src={selectedItem.thumbnail}
                  alt={selectedItem.title}
                  className="absolute inset-0 h-full w-full object-cover opacity-30"
                />
                <canvas
                  ref={canvasRef}
                  width={960}
                  height={540}
                  className="absolute inset-0 h-full w-full opacity-85"
                />

                {/* Overlay Captions & Chapter Progress */}
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/92 via-slate-950/25 to-transparent flex flex-col justify-between p-5 sm:p-7">
                  <div className="flex items-center justify-between text-xs">
                    <span className="px-2.5 py-1 rounded-lg bg-slate-950/65 backdrop-blur-sm border border-white/15 font-medium text-amber-200">
                      {selectedItem.category} · {selectedItem.duration}
                    </span>
                    <span className="px-2.5 py-1 rounded-lg bg-slate-950/65 backdrop-blur-sm border border-white/15 font-mono text-[11px] text-teal-200">
                      Chapter {chapterIndex + 1} / {selectedItem.chapters.length}
                    </span>
                  </div>

                  <div className="space-y-3 max-w-2xl">
                    <div className="space-y-1">
                      <p className="text-xs font-bold uppercase tracking-wider text-amber-300">
                        {activeChapter.heading}
                      </p>
                      <p className="text-base sm:text-xl font-semibold text-white leading-snug">
                        {activeChapter.caption}
                      </p>
                    </div>

                    {/* Progress Bar */}
                    <div className="grid grid-cols-3 gap-2 pt-1">
                      {selectedItem.chapters.map((ch, idx) => (
                        <button
                          key={ch.heading}
                          type="button"
                          onClick={() => {
                            setChapterIndex(idx);
                            setProgress(0);
                          }}
                          className="h-1.5 rounded-full bg-white/25 overflow-hidden cursor-pointer"
                          title={ch.heading}
                        >
                          <div
                            className="h-full bg-amber-400 transition-all duration-100"
                            style={{
                              width:
                                idx < chapterIndex
                                  ? '100%'
                                  : idx === chapterIndex
                                  ? `${progress}%`
                                  : '0%',
                            }}
                          />
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Player Controls Footer */}
          <div className="px-4 py-3 bg-slate-900 border-t border-white/10 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {playerMode === 'reel' && (
                <>
                  <button
                    type="button"
                    onClick={() => setIsPlaying((p) => !p)}
                    className="h-9 px-3.5 rounded-lg bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                    <span>{isPlaying ? 'Pause' : 'Play'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setAudioEnabled((a) => !a)}
                    className={`h-9 px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 border cursor-pointer ${
                      audioEnabled
                        ? 'border-amber-400/50 bg-amber-500/20 text-amber-200'
                        : 'border-white/15 bg-white/5 text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    {audioEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
                    <span>{audioEnabled ? 'Calm Audio On' : 'Calm Audio'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setVoiceNarration((v) => !v)}
                    className={`h-9 px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 border cursor-pointer ${
                      voiceNarration
                        ? 'border-teal-400/50 bg-teal-500/20 text-teal-200'
                        : 'border-white/15 bg-white/5 text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    <Mic className="h-3.5 w-3.5" />
                    <span>{voiceNarration ? 'Narration On' : 'Read Aloud'}</span>
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={handleNextItem}
                className="h-9 px-3 rounded-lg border border-white/15 bg-white/5 hover:bg-white/15 text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <SkipForward className="h-3.5 w-3.5" />
                <span>Next Channel</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => toggleSave(selectedItem.id)}
              className={`h-9 px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 border cursor-pointer ${
                savedIds.has(selectedItem.id)
                  ? 'border-rose-400/50 bg-rose-500/20 text-rose-200'
                  : 'border-white/15 bg-white/5 text-slate-300 hover:bg-white/10'
              }`}
            >
              {savedIds.has(selectedItem.id) ? (
                <BookmarkCheck className="h-3.5 w-3.5" />
              ) : (
                <Bookmark className="h-3.5 w-3.5" />
              )}
              <span>{savedIds.has(selectedItem.id) ? 'Saved' : 'Save'}</span>
            </button>
          </div>
        </div>

        {/* Right: Active Channel Guide & Chapter Takeaways */}
        <div className="lg:col-span-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-teal-700 dark:text-teal-400">
                Now Playing · {selectedItem.category}
              </span>
              <h4 className="text-lg font-bold text-slate-900 dark:text-white mt-0.5 leading-snug">
                {selectedItem.title}
              </h4>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-1.5 leading-relaxed">
                {selectedItem.summary}
              </p>
            </div>

            <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                Channel Chapters
              </div>
              {selectedItem.chapters.map((ch, idx) => {
                const active = idx === chapterIndex && playerMode === 'reel';
                return (
                  <button
                    key={ch.heading}
                    type="button"
                    onClick={() => {
                      setPlayerMode('reel');
                      setChapterIndex(idx);
                      setProgress(0);
                      setIsPlaying(true);
                    }}
                    className={`w-full text-left p-3 rounded-xl border transition-colors cursor-pointer ${
                      active
                        ? 'border-teal-400 bg-teal-50/80 dark:bg-teal-950/50 dark:border-teal-800'
                        : 'border-slate-200/80 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                    }`}
                  >
                    <div className="text-xs font-bold text-slate-900 dark:text-white">
                      {ch.heading}
                    </div>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5 leading-relaxed">
                      {ch.caption}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="rounded-xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200/70 dark:border-amber-900/50 p-3 text-[11px] text-amber-950 dark:text-amber-200 leading-relaxed">
            Tip: If YouTube embeds are restricted on hospital Wi-Fi, stay in <strong>Interactive Reel</strong> mode for instant animated motion, calm harmonic audio, and spoken narration.
          </div>
        </div>
      </div>

      {/* Filter Tabs & Search Bar for All 30 Media Channels */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
        <div className="inline-flex flex-wrap items-center gap-1.5 bg-slate-100 dark:bg-slate-900 p-1 rounded-xl border border-slate-200 dark:border-slate-800">
          {(
            [
              { id: 'all', label: `All Channels (${HEALTH_MEDIA_CATALOG.length})`, icon: Film },
              { id: 'educational', label: `Educational Health (${educationalCount})`, icon: GraduationCap },
              { id: 'entertainment', label: `Calm & Entertainment (${entertainmentCount})`, icon: Tv },
              { id: 'saved', label: `Saved (${savedIds.size})`, icon: Bookmark },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = filterKind === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterKind(tab.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'bg-teal-700 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search 30 videos & channels…"
            className="w-full h-9 pl-9 pr-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-teal-600"
          />
        </div>
      </div>

      {/* 30-Channel Colorful Media Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredItems.map((item) => {
          const isSelected = item.id === selectedItem.id;
          const isSaved = savedIds.has(item.id);
          const isWatched = watchedIds.has(item.id);
          return (
            <div
              key={item.id}
              onClick={() => handleSelectItem(item)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') handleSelectItem(item);
              }}
              className={`group rounded-2xl overflow-hidden border transition-all cursor-pointer flex flex-col bg-white dark:bg-slate-900 ${
                isSelected
                  ? 'border-teal-600 ring-2 ring-teal-500/25 shadow-md'
                  : 'border-slate-200 dark:border-slate-800 hover:border-teal-400 hover:shadow-sm'
              }`}
            >
              <div className="relative h-40 overflow-hidden bg-slate-900">
                <img
                  src={item.thumbnail}
                  alt={item.title}
                  className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-500"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/20 to-transparent" />
                <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
                  <span
                    className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider text-white ${
                      item.kind === 'educational' ? 'bg-teal-700/90' : 'bg-amber-600/90'
                    }`}
                  >
                    {item.category}
                  </span>
                </div>
                <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleSave(item.id);
                    }}
                    aria-label="Save video"
                    className="h-7 w-7 rounded-lg bg-slate-950/65 hover:bg-slate-950 text-white flex items-center justify-center cursor-pointer"
                  >
                    {isSaved ? (
                      <BookmarkCheck className="h-3.5 w-3.5 text-rose-400" />
                    ) : (
                      <Bookmark className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>

                <div className="absolute bottom-2.5 left-2.5 right-2.5 flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/95 text-slate-900 text-[11px] font-bold shadow-sm">
                    <Play className="h-3 w-3 fill-teal-700 text-teal-700" />
                    <span>{isSelected ? 'Playing Now' : 'Watch'}</span>
                  </span>
                  <span className="px-2 py-0.5 rounded-md bg-slate-950/75 text-white font-mono text-[11px] tabular-nums">
                    {item.duration}
                  </span>
                </div>
              </div>

              <div className="p-4 flex-1 flex flex-col justify-between gap-2">
                <div>
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white leading-snug line-clamp-2">
                    {item.title}
                  </h4>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 line-clamp-2 leading-relaxed">
                    {item.summary}
                  </p>
                </div>
                <div className="flex items-center justify-between text-[11px] pt-2 border-t border-slate-100 dark:border-slate-800 text-slate-500">
                  <span>{item.kind === 'educational' ? 'Health Guide' : 'Waiting Lounge'}</span>
                  {isWatched ? (
                    <span className="inline-flex items-center gap-1 text-teal-700 dark:text-teal-400 font-semibold">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>Completed</span>
                    </span>
                  ) : (
                    <span>Reel + YouTube</span>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
