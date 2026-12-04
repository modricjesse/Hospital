import React, { useEffect, useRef } from 'react';
import { useAccessibility, TextScale } from '../context/AccessibilityContext';
import {
  Volume2,
  Square,
  Type,
  Contrast,
  Ear,
  X,
  Accessibility,
} from 'lucide-react';

export const AccessibilityDrawer: React.FC = () => {
  const {
    isA11yPanelOpen,
    closeA11yPanel,
    textScale,
    setTextScale,
    highContrast,
    toggleHighContrast,
    speakOnFocus,
    setSpeakOnFocus,
    speechRate,
    setSpeechRate,
    isReading,
    speechSupported,
    readPageAloud,
    stopReading,
  } = useAccessibility();

  const closeBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!isA11yPanelOpen) return;
    closeBtnRef.current?.focus();

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeA11yPanel();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isA11yPanelOpen, closeA11yPanel]);

  if (!isA11yPanelOpen) return null;

  const textOptions: { id: TextScale; label: string; sampleClass: string }[] = [
    { id: 'normal', label: 'Normal', sampleClass: 'text-sm' },
    { id: 'large', label: 'Large', sampleClass: 'text-base' },
    { id: 'xlarge', label: 'Extra Large', sampleClass: 'text-lg' },
  ];

  const speedOptions: { value: number; label: string }[] = [
    { value: 0.85, label: 'Slow' },
    { value: 1.0, label: 'Normal' },
    { value: 1.2, label: 'Fast' },
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="a11y-panel-title"
      data-a11y-ignore="true"
      className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-xs p-0 sm:p-4"
      onClick={closeA11yPanel}
    >
      <div
        className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 bg-teal-800 text-white flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Accessibility className="h-6 w-6 text-amber-300 shrink-0" aria-hidden="true" />
            <h2 id="a11y-panel-title" className="text-lg font-bold">
              Accessibility &amp; Read Aloud
            </h2>
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            onClick={closeA11yPanel}
            aria-label="Close accessibility menu"
            className="min-h-[44px] min-w-[44px] rounded-xl bg-white/15 hover:bg-white/25 inline-flex items-center justify-center text-white cursor-pointer"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-6 overflow-y-auto">
          {/* 1. Read Page Aloud */}
          <section aria-labelledby="a11y-read-heading" className="space-y-3">
            <div className="flex items-center gap-2">
              <Volume2 className="h-5 w-5 text-teal-700 dark:text-teal-400" aria-hidden="true" />
              <h3 id="a11y-read-heading" className="text-base font-bold text-slate-900 dark:text-white">
                Screen Reader Audio
              </h3>
            </div>

            {speechSupported ? (
              <div className="space-y-3">
                <button
                  type="button"
                  onClick={isReading ? stopReading : readPageAloud}
                  className={`w-full min-h-[52px] px-5 rounded-xl font-bold text-base inline-flex items-center justify-center gap-2.5 transition-colors cursor-pointer ${
                    isReading
                      ? 'bg-rose-600 hover:bg-rose-700 text-white'
                      : 'bg-teal-700 hover:bg-teal-800 text-white'
                  }`}
                >
                  {isReading ? (
                    <>
                      <Square className="h-5 w-5 fill-current" aria-hidden="true" />
                      <span>Stop Reading</span>
                    </>
                  ) : (
                    <>
                      <Volume2 className="h-5 w-5" aria-hidden="true" />
                      <span>Read This Page Aloud</span>
                    </>
                  )}
                </button>

                {/* Speak Focused Item Toggle */}
                <button
                  type="button"
                  role="switch"
                  aria-checked={speakOnFocus}
                  onClick={() => setSpeakOnFocus(!speakOnFocus)}
                  className={`w-full min-h-[52px] px-4 rounded-xl border text-left flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                    speakOnFocus
                      ? 'border-teal-600 bg-teal-50 dark:bg-teal-950/60 text-teal-950 dark:text-teal-100'
                      : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100'
                  }`}
                >
                  <span className="flex items-center gap-2.5 text-base font-semibold">
                    <Ear className="h-5 w-5 text-teal-700 dark:text-teal-400 shrink-0" aria-hidden="true" />
                    <span>Speak Focused Items</span>
                  </span>
                  <span
                    className={`px-3 py-1 rounded-lg text-sm font-bold ${
                      speakOnFocus
                        ? 'bg-teal-700 text-white'
                        : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {speakOnFocus ? 'ON' : 'OFF'}
                  </span>
                </button>

                {/* Voice Speed */}
                <div className="space-y-1.5">
                  <div className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                    Reading Speed
                  </div>
                  <div className="grid grid-cols-3 gap-2" role="group" aria-label="Reading speed">
                    {speedOptions.map((opt) => {
                      const active = speechRate === opt.value;
                      return (
                        <button
                          key={opt.label}
                          type="button"
                          aria-pressed={active}
                          onClick={() => setSpeechRate(opt.value)}
                          className={`min-h-[44px] rounded-xl text-sm font-bold border transition-colors cursor-pointer ${
                            active
                              ? 'bg-teal-700 text-white border-teal-700'
                              : 'bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200 border-slate-300 dark:border-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            ) : (
              <p className="text-sm text-slate-600 dark:text-slate-300">
                Use your device screen reader (VoiceOver, TalkBack, or NVDA). All pages have full screen reader labels.
              </p>
            )}
          </section>

          {/* 2. Text Size */}
          <section aria-labelledby="a11y-text-heading" className="space-y-3 pt-4 border-t border-slate-200 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <Type className="h-5 w-5 text-teal-700 dark:text-teal-400" aria-hidden="true" />
              <h3 id="a11y-text-heading" className="text-base font-bold text-slate-900 dark:text-white">
                Text Size
              </h3>
            </div>
            <div className="grid grid-cols-3 gap-2" role="group" aria-label="Text size">
              {textOptions.map((opt) => {
                const active = textScale === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setTextScale(opt.id)}
                    className={`min-h-[48px] px-2 rounded-xl border font-bold transition-colors cursor-pointer ${opt.sampleClass} ${
                      active
                        ? 'bg-teal-700 text-white border-teal-700'
                        : 'bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 border-slate-300 dark:border-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </section>

          {/* 3. High Contrast */}
          <section aria-labelledby="a11y-contrast-heading" className="space-y-3 pt-4 border-t border-slate-200 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <Contrast className="h-5 w-5 text-teal-700 dark:text-teal-400" aria-hidden="true" />
              <h3 id="a11y-contrast-heading" className="text-base font-bold text-slate-900 dark:text-white">
                High Contrast
              </h3>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={highContrast}
              onClick={toggleHighContrast}
              className={`w-full min-h-[52px] px-4 rounded-xl border text-left flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                highContrast
                  ? 'border-slate-900 dark:border-amber-400 bg-slate-900 text-white'
                  : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100'
              }`}
            >
              <span className="text-base font-semibold">High Contrast Mode</span>
              <span
                className={`px-3 py-1 rounded-lg text-sm font-bold ${
                  highContrast
                    ? 'bg-amber-400 text-slate-950'
                    : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                }`}
              >
                {highContrast ? 'ON' : 'OFF'}
              </span>
            </button>
          </section>

          <p className="text-xs text-slate-500 dark:text-slate-400 pt-2 border-t border-slate-200 dark:border-slate-800">
            Works with VoiceOver, TalkBack, NVDA, JAWS, and browser Read Aloud. Shortcut: Alt + R to read page.
          </p>
        </div>
      </div>
    </div>
  );
};
