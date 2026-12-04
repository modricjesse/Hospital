import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';

export type TextScale = 'normal' | 'large' | 'xlarge';

interface AccessibilityContextValue {
  textScale: TextScale;
  setTextScale: (scale: TextScale) => void;
  highContrast: boolean;
  setHighContrast: (enabled: boolean) => void;
  toggleHighContrast: () => void;
  speakOnFocus: boolean;
  setSpeakOnFocus: (enabled: boolean) => void;
  speechRate: number;
  setSpeechRate: (rate: number) => void;
  isReading: boolean;
  speechSupported: boolean;
  readPageAloud: () => void;
  speakText: (text: string) => void;
  stopReading: () => void;
  announce: (message: string, priority?: 'polite' | 'assertive') => void;
  isA11yPanelOpen: boolean;
  openA11yPanel: () => void;
  closeA11yPanel: () => void;
}

const AccessibilityContext = createContext<AccessibilityContextValue | undefined>(undefined);

const STORAGE_KEY = 'hospichain_a11y_prefs_v1';

interface StoredPrefs {
  textScale?: TextScale;
  highContrast?: boolean;
  speakOnFocus?: boolean;
  speechRate?: number;
}

function loadPrefs(): StoredPrefs {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as StoredPrefs;
  } catch {
    return {};
  }
}

function extractReadableLabel(el: HTMLElement): string {
  const ariaLabel = el.getAttribute('aria-label');
  if (ariaLabel && ariaLabel.trim()) return ariaLabel.trim();

  const labelledBy = el.getAttribute('aria-labelledby');
  if (labelledBy) {
    const parts = labelledBy
      .split(/\s+/)
      .map((id) => document.getElementById(id)?.textContent?.trim() || '')
      .filter(Boolean);
    if (parts.length > 0) return parts.join(' ');
  }

  if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement) {
    if (el.id) {
      const lbl = document.querySelector(`label[for="${CSS.escape(el.id)}"]`);
      if (lbl?.textContent?.trim()) {
        return `${lbl.textContent.trim()} input`;
      }
    }
    if ('placeholder' in el && el.placeholder) return `${el.placeholder} field`;
  }

  const text = (el.innerText || el.textContent || '').replace(/\s+/g, ' ').trim();
  if (!text) return '';
  return text.length > 180 ? `${text.slice(0, 180)}…` : text;
}

function collectPageReadableText(): string {
  const main = document.getElementById('main-content') || document.querySelector('main') || document.body;
  if (!main) return '';

  const nodes = main.querySelectorAll(
    'h1, h2, h3, h4, p, li, button, a, label, [role="status"], [role="alert"]'
  );
  const segments: string[] = [];
  const seen = new Set<string>();

  nodes.forEach((node) => {
    const el = node as HTMLElement;
    if (el.closest('[aria-hidden="true"]') || el.closest('[data-a11y-ignore="true"]')) return;
    const style = window.getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden') return;

    // Skip containers whose children will be read individually if this is a large block
    const text = (el.getAttribute('aria-label') || el.innerText || '').replace(/\s+/g, ' ').trim();
    if (!text || text.length < 2) return;
    const normalized = text.toLowerCase();
    if (seen.has(normalized)) return;
    seen.add(normalized);

    const tag = el.tagName.toLowerCase();
    if (tag === 'button') {
      segments.push(`Button: ${text}.`);
    } else if (tag === 'a') {
      segments.push(`Link: ${text}.`);
    } else {
      segments.push(text.endsWith('.') || text.endsWith('?') || text.endsWith('!') ? text : `${text}.`);
    }
  });

  return segments.join(' ').slice(0, 6000);
}

export const AccessibilityProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const initial = typeof window !== 'undefined' ? loadPrefs() : {};
  const [textScale, setTextScaleState] = useState<TextScale>(initial.textScale || 'normal');
  const [highContrast, setHighContrastState] = useState<boolean>(Boolean(initial.highContrast));
  const [speakOnFocus, setSpeakOnFocusState] = useState<boolean>(Boolean(initial.speakOnFocus));
  const [speechRate, setSpeechRateState] = useState<number>(initial.speechRate || 1.0);
  const [isReading, setIsReading] = useState(false);
  const [isA11yPanelOpen, setIsA11yPanelOpen] = useState(false);

  const [politeAnnouncement, setPoliteAnnouncement] = useState('');
  const [assertiveAnnouncement, setAssertiveAnnouncement] = useState('');
  const announceTimerRef = useRef<number | null>(null);

  const speechSupported =
    typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';

  // Persist & apply root accessibility classes
  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove('text-scale-normal', 'text-scale-large', 'text-scale-xlarge');
    root.classList.add(`text-scale-${textScale}`);

    if (highContrast) {
      root.classList.add('high-contrast');
    } else {
      root.classList.remove('high-contrast');
    }

    try {
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ textScale, highContrast, speakOnFocus, speechRate })
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [textScale, highContrast, speakOnFocus, speechRate]);

  const announce = useCallback((message: string, priority: 'polite' | 'assertive' = 'polite') => {
    if (!message.trim()) return;
    if (announceTimerRef.current) {
      window.clearTimeout(announceTimerRef.current);
    }
    if (priority === 'assertive') {
      setAssertiveAnnouncement('');
      window.setTimeout(() => setAssertiveAnnouncement(message), 40);
    } else {
      setPoliteAnnouncement('');
      window.setTimeout(() => setPoliteAnnouncement(message), 40);
    }
    announceTimerRef.current = window.setTimeout(() => {
      setPoliteAnnouncement('');
      setAssertiveAnnouncement('');
    }, 4500);
  }, []);

  const stopReading = useCallback(() => {
    if (speechSupported) {
      window.speechSynthesis.cancel();
    }
    setIsReading(false);
  }, [speechSupported]);

  const speakText = useCallback(
    (text: string) => {
      if (!speechSupported || !text.trim()) return;
      try {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(text.trim());
        utterance.rate = speechRate;
        utterance.lang = 'en-US';
        utterance.onstart = () => setIsReading(true);
        utterance.onend = () => setIsReading(false);
        utterance.onerror = () => setIsReading(false);
        window.speechSynthesis.speak(utterance);
      } catch {
        setIsReading(false);
      }
    },
    [speechSupported, speechRate]
  );

  const readPageAloud = useCallback(() => {
    if (!speechSupported) {
      announce('Read aloud is not supported in this browser.', 'polite');
      return;
    }
    if (isReading) {
      stopReading();
      announce('Stopped reading page aloud.', 'polite');
      return;
    }
    const content = collectPageReadableText();
    if (!content) {
      announce('No readable content found on this screen.', 'polite');
      return;
    }
    speakText(content);
  }, [speechSupported, isReading, stopReading, speakText, announce]);

  // Speak focused interactive element when "Speak Focused Items" mode is active
  useEffect(() => {
    if (!speakOnFocus || !speechSupported) return;
    const handleFocusIn = (e: FocusEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target || target.closest('[data-a11y-ignore="true"]')) return;
      const label = extractReadableLabel(target);
      if (label) {
        speakText(label);
      }
    };
    document.addEventListener('focusin', handleFocusIn);
    return () => document.removeEventListener('focusin', handleFocusIn);
  }, [speakOnFocus, speechSupported, speakText]);

  // Keyboard shortcuts: Alt+R toggles Read Aloud, Alt+A opens Accessibility Options
  useEffect(() => {
    const handleShortcut = (e: KeyboardEvent) => {
      if (e.altKey && e.key.toLowerCase() === 'r') {
        e.preventDefault();
        readPageAloud();
      } else if (e.altKey && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        setIsA11yPanelOpen((prev) => !prev);
      } else if (e.key === 'Escape' && isReading) {
        stopReading();
      }
    };
    window.addEventListener('keydown', handleShortcut);
    return () => window.removeEventListener('keydown', handleShortcut);
  }, [readPageAloud, isReading, stopReading]);

  // Stop speech when unmounting
  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const setTextScale = (scale: TextScale) => {
    setTextScaleState(scale);
    announce(
      scale === 'xlarge'
        ? 'Text size set to extra large.'
        : scale === 'large'
        ? 'Text size set to large.'
        : 'Text size set to standard.'
    );
  };

  const setHighContrast = (enabled: boolean) => {
    setHighContrastState(enabled);
    announce(enabled ? 'High contrast mode turned on.' : 'High contrast mode turned off.');
  };

  const toggleHighContrast = () => setHighContrast(!highContrast);

  const setSpeakOnFocus = (enabled: boolean) => {
    setSpeakOnFocusState(enabled);
    if (enabled) {
      speakText('Speak focused items turned on. Tab or tap any button to hear it read aloud.');
    } else {
      stopReading();
    }
    announce(enabled ? 'Speak focused items turned on.' : 'Speak focused items turned off.');
  };

  const setSpeechRate = (rate: number) => {
    setSpeechRateState(rate);
    announce(`Reading speed set to ${rate === 0.85 ? 'slow' : rate === 1.2 ? 'fast' : 'normal'}.`);
  };

  return (
    <AccessibilityContext.Provider
      value={{
        textScale,
        setTextScale,
        highContrast,
        setHighContrast,
        toggleHighContrast,
        speakOnFocus,
        setSpeakOnFocus,
        speechRate,
        setSpeechRate,
        isReading,
        speechSupported,
        readPageAloud,
        speakText,
        stopReading,
        announce,
        isA11yPanelOpen,
        openA11yPanel: () => setIsA11yPanelOpen(true),
        closeA11yPanel: () => setIsA11yPanelOpen(false),
      }}
    >
      {children}

      {/* Global WCAG ARIA Live Regions for NVDA, JAWS, VoiceOver & TalkBack */}
      <div
        role="status"
        aria-live="polite"
        aria-atomic="true"
        className="sr-only"
      >
        {politeAnnouncement}
      </div>
      <div
        role="alert"
        aria-live="assertive"
        aria-atomic="true"
        className="sr-only"
      >
        {assertiveAnnouncement}
      </div>
    </AccessibilityContext.Provider>
  );
};

export const useAccessibility = (): AccessibilityContextValue => {
  const ctx = useContext(AccessibilityContext);
  if (!ctx) {
    throw new Error('useAccessibility must be used within AccessibilityProvider');
  }
  return ctx;
};
