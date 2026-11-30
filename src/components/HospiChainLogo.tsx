import React, { useId } from 'react';

interface HospiChainLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showWordmark?: boolean;
  showSubtitle?: boolean;
  inverted?: boolean;
  className?: string;
}

const SIZE_MAP = {
  sm: { box: 'h-8 w-8', title: 'text-sm', subtitle: 'text-[10px]' },
  md: { box: 'h-9 w-9', title: 'text-[15px]', subtitle: 'text-[11px]' },
  lg: { box: 'h-11 w-11', title: 'text-lg', subtitle: 'text-xs' },
};

export const HospiChainLogo: React.FC<HospiChainLogoProps> = ({
  size = 'md',
  showWordmark = true,
  showSubtitle = false,
  inverted = false,
  className = '',
}) => {
  const uid = useId().replace(/:/g, '');
  const bgId = `hc-bg-${uid}`;
  const linkId = `hc-link-${uid}`;
  const dims = SIZE_MAP[size];

  return (
    <div className={`inline-flex items-center gap-2.5 select-none shrink-0 ${className}`}>
      <svg
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={`${dims.box} shrink-0 drop-shadow-xs`}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={bgId} x1="4" y1="2" x2="36" y2="38" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#0D9488" />
            <stop offset="55%" stopColor="#0F766E" />
            <stop offset="100%" stopColor="#115E59" />
          </linearGradient>
          <linearGradient id={linkId} x1="7" y1="20" x2="33" y2="20" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#CCFBF1" />
            <stop offset="50%" stopColor="#FFFFFF" />
            <stop offset="100%" stopColor="#CCFBF1" />
          </linearGradient>
        </defs>

        {/* Outer Clinical Shield Squircle */}
        <rect x="1.5" y="1.5" width="37" height="37" rx="10" fill={`url(#${bgId})`} />
        <rect
          x="2"
          y="2"
          width="36"
          height="36"
          rx="9.5"
          stroke="#FFFFFF"
          strokeOpacity="0.18"
          strokeWidth="1"
        />

        {/* Interlocking Chain Links forming Clinical Cross */}
        <rect x="15.5" y="7.5" width="9" height="25" rx="4.5" stroke="#FFFFFF" strokeWidth="3" />
        <rect
          x="7.5"
          y="15.5"
          width="25"
          height="9"
          rx="4.5"
          stroke={`url(#${linkId})`}
          strokeWidth="3"
        />

        {/* Alternating Over/Under Weave Bridges */}
        <line x1="12.5" y1="15.5" x2="18.5" y2="15.5" stroke="#0F766E" strokeWidth="5.2" />
        <line x1="12" y1="15.5" x2="19" y2="15.5" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" />

        <line x1="21.5" y1="24.5" x2="27.5" y2="24.5" stroke="#0F766E" strokeWidth="5.2" />
        <line x1="21" y1="24.5" x2="28" y2="24.5" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" />

        <line x1="24.5" y1="12.5" x2="24.5" y2="18.5" stroke="#0F766E" strokeWidth="5.2" />
        <line x1="24.5" y1="12" x2="24.5" y2="19" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" />

        <line x1="15.5" y1="21.5" x2="15.5" y2="27.5" stroke="#0F766E" strokeWidth="5.2" />
        <line x1="15.5" y1="21" x2="15.5" y2="28" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" />

        {/* Vital Clinical Core */}
        <circle cx="20" cy="20" r="2.2" fill="#5EEAD4" />
      </svg>

      {showWordmark && (
        <div className="flex flex-col leading-none">
          <span
            className={`font-bold tracking-tight whitespace-nowrap ${dims.title} ${
              inverted ? 'text-white' : 'text-slate-900 dark:text-white'
            }`}
            style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
          >
            Hospi
            <span className={inverted ? 'text-teal-300' : 'text-teal-700 dark:text-teal-400'}>
              Chain
            </span>
          </span>
          {showSubtitle && (
            <span
              className={`mt-1 font-medium whitespace-nowrap ${dims.subtitle} ${
                inverted ? 'text-teal-200/90' : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              Clinical Health Network
            </span>
          )}
        </div>
      )}
    </div>
  );
};
