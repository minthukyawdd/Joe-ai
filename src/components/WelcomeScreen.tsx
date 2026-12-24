import { ArrowUpRight } from 'lucide-react';
import type { LanguagePreference, StarterPrompt } from '../types/chat';
import { STARTER_PROMPTS } from '../utils/chatHelpers';
import { BrandMark } from './BrandMark';

interface WelcomeScreenProps {
  language: LanguagePreference;
  onChangeLanguage: (lang: LanguagePreference) => void;
  onSelectPrompt: (prompt: StarterPrompt) => void;
}

const LANGUAGE_OPTIONS: Array<{ value: LanguagePreference; label: string }> = [
  { value: 'auto', label: 'Auto (မြန်မာ / EN)' },
  { value: 'my', label: 'မြန်မာဘာသာ' },
  { value: 'en', label: 'English' },
];

export function WelcomeScreen({
  language,
  onChangeLanguage,
  onSelectPrompt,
}: WelcomeScreenProps) {
  return (
    <div className="flex-1 flex flex-col items-center justify-center px-4 py-8 sm:py-12">
      <div className="w-full max-w-2xl mx-auto">
        <div className="flex flex-col items-center text-center mb-8">
          <BrandMark size="lg" />
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-[0.02em] text-white mt-4 text-balance">
            JOE AI AGENT
          </h1>
          <p className="text-sm sm:text-base text-slate-300 mt-1.5">
            Your Personal Intelligent Assistant
          </p>
          <p className="text-sm text-slate-400 mt-3 max-w-lg leading-relaxed">
            Ask in Burmese or English for step-by-step technical guides, coding help, translation, and research.
          </p>

          {/* Language Preference Selector */}
          <div
            className="mt-5 inline-flex items-center gap-1 p-1 rounded-xl bg-[#0F1625] border border-slate-800"
            role="group"
            aria-label="Response language preference"
          >
            {LANGUAGE_OPTIONS.map((option) => {
              const active = language === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => onChangeLanguage(option.value)}
                  aria-pressed={active}
                  className={`px-3.5 py-2 min-h-[38px] rounded-lg text-xs leading-normal font-medium transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-gradient-to-r from-blue-600 to-purple-600 text-white shadow-sm'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Starter Prompts */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {STARTER_PROMPTS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectPrompt(item)}
              className="group text-left rounded-2xl bg-[#0F1625] hover:bg-[#141E33] border border-slate-800/90 hover:border-blue-500/40 p-4 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
            >
              <div className="flex items-center justify-between gap-2 text-xs text-slate-400 mb-1.5">
                <span className="truncate">{item.category}</span>
                <ArrowUpRight className="w-3.5 h-3.5 text-slate-500 group-hover:text-blue-400 transition-colors shrink-0" />
              </div>
              <div className="text-sm font-medium text-slate-100 leading-snug">
                {item.title}
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
