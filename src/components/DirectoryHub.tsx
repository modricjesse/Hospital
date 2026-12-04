import React, { useState } from 'react';
import type { AssistantSpecialty } from '../types/hospital';
import { HospitalDirectory } from './HospitalDirectory';
import { DepartmentsGuide } from './DepartmentsGuide';
import { WellnessStreakHub } from './WellnessStreakHub';
import { CommunityHealthTips } from './CommunityHealthTips';
import {
  Building2,
  LayoutGrid,
  Flame,
  MessageCircleHeart,
} from 'lucide-react';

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
      {/* Warm Colorful Directory Header & 4-Page Switcher */}
      <div className="rounded-2xl border border-teal-200/70 dark:border-slate-800 bg-gradient-to-r from-teal-50 via-[#FFFDF9] to-rose-50/70 dark:from-slate-900 dark:via-slate-900 dark:to-slate-900 p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-widest text-teal-700 dark:text-teal-400">
            Hospital Directory &amp; Community Hub
          </span>
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white mt-0.5">
            Explore Hospitals, Departments &amp; Daily Wellness
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-1">
            Browse verified doctors worldwide, explore 8 hospital wings, build your daily wellness streak, and swap tips with the community.
          </p>
        </div>

        <div className="inline-flex flex-wrap items-center gap-1.5 bg-white/90 dark:bg-slate-950 p-1.5 rounded-xl border border-slate-200 dark:border-slate-800 self-start">
          {(
            [
              { id: 'hospitals', label: 'Hospitals & Doctors', icon: Building2, active: 'bg-teal-700 text-white' },
              { id: 'departments', label: 'Departments', icon: LayoutGrid, active: 'bg-amber-600 text-white' },
              { id: 'wellness', label: 'Wellness Streak', icon: Flame, active: 'bg-rose-600 text-white' },
              { id: 'community', label: 'Community Tips', icon: MessageCircleHeart, active: 'bg-emerald-700 text-white' },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const isSelected = activeSubTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveSubTab(tab.id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                  isSelected
                    ? `${tab.active} shadow-sm`
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white hover:bg-slate-100/70 dark:hover:bg-slate-900'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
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
