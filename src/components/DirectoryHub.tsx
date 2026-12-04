import React, { useState } from 'react';
import type { AssistantSpecialty } from '../types/hospital';
import { HospitalDirectory } from './HospitalDirectory';
import { DepartmentsGuide } from './DepartmentsGuide';
import { WellnessStreakHub } from './WellnessStreakHub';
import { CommunityHealthTips } from './CommunityHealthTips';
import { Building2, LayoutGrid, Flame, MessageCircleHeart } from 'lucide-react';

type DirectorySubTab = 'hospitals' | 'departments' | 'wellness' | 'community';

interface DirectoryHubProps {
  onLaunchCall?: (consultId: string) => void;
  onConsultSpecialty: (specialty: AssistantSpecialty) => void;
}

export const DirectoryHub: React.FC<DirectoryHubProps> = ({
  onLaunchCall,
  onConsultSpecialty,
}) => {
  const [activeSubTab, setActiveSubTab] = useState<DirectorySubTab>('hospitals');

  return (
    <div className="space-y-6">
      {/* Clean Big-Text Header & Switcher */}
      <div className="rounded-2xl border border-teal-200/70 dark:border-slate-800 bg-gradient-to-r from-teal-50 via-[#FFFDF9] to-amber-50/70 dark:from-slate-900 dark:to-slate-900 p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
          Directory &amp; Wellness
        </h1>

        <div
          role="tablist"
          aria-label="Directory sections"
          className="inline-flex flex-wrap items-center gap-1.5 bg-white/90 dark:bg-slate-950 p-1.5 rounded-xl border border-slate-200 dark:border-slate-800 self-start"
        >
          {(
            [
              { id: 'hospitals', label: 'Hospitals', icon: Building2, active: 'bg-teal-700 text-white' },
              { id: 'departments', label: 'Departments', icon: LayoutGrid, active: 'bg-amber-600 text-white' },
              { id: 'wellness', label: 'Daily Streak', icon: Flame, active: 'bg-rose-600 text-white' },
              { id: 'community', label: 'Tips', icon: MessageCircleHeart, active: 'bg-emerald-700 text-white' },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const isSelected = activeSubTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => setActiveSubTab(tab.id)}
                className={`inline-flex items-center gap-2 min-h-[44px] px-4 rounded-lg text-sm sm:text-base font-bold transition-all cursor-pointer whitespace-nowrap ${
                  isSelected
                    ? `${tab.active} shadow-sm`
                    : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-900'
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {activeSubTab === 'hospitals' && <HospitalDirectory onLaunchCall={onLaunchCall} />}
      {activeSubTab === 'departments' && (
        <DepartmentsGuide onConsultSpecialty={onConsultSpecialty} />
      )}
      {activeSubTab === 'wellness' && <WellnessStreakHub />}
      {activeSubTab === 'community' && <CommunityHealthTips />}
    </div>
  );
};
