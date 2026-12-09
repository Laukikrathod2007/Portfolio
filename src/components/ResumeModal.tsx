import React, { useEffect } from 'react';
import { Download, Printer, X } from 'lucide-react';
import { PORTFOLIO_CONTENT } from '../content';

interface ResumeModalProps {
  open: boolean;
  onClose: () => void;
}

export const ResumeModal: React.FC<ResumeModalProps> = ({ open, onClose }) => {
  const { profile, projects, arena, experience } = PORTFOLIO_CONTENT;

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const hasExternalPdf =
    Boolean(profile.resumeUrl) && !profile.resumeUrl.startsWith('#');

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="resume-modal-title"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-3xl max-h-[88vh] overflow-y-auto rounded-xl border border-stone-300 dark:border-white/15 bg-[#F4F4F2] dark:bg-[#13121C] text-stone-900 dark:text-[#EDEDEA] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Modal Bar */}
        <div className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-3 border-b border-stone-200 dark:border-white/10 bg-[#EDEDEA] px-5 py-3 text-[#0E0E0F]" style={{ borderTop: '3px solid #E82C20' }}>
          <div>
            <span
              id="resume-modal-title"
              className="font-mono-label text-xs font-semibold tracking-wide"
            >
              Portfolio / Résumé_Preview.pdf
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded border border-[#0E0D15]/25 bg-white/75 hover:bg-white px-2.5 py-1 text-xs font-semibold text-[#0E0D15] transition-colors cursor-pointer"
            >
              <Printer className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Print / PDF</span>
            </button>

            {hasExternalPdf && (
              <a
                href={profile.resumeUrl}
                download
                className="inline-flex items-center gap-1.5 rounded bg-[#0E0D15] hover:bg-[#1D1B2B] px-2.5 py-1 text-xs font-semibold text-[#EDEDEA] transition-colors"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Download</span>
              </a>
            )}

            <button
              type="button"
              onClick={onClose}
              aria-label="Close résumé preview"
              className="inline-flex h-7 w-7 items-center justify-center rounded border border-[#0E0D15]/25 hover:bg-black/10 transition-colors cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* 1-Page Architectural Résumé Sheet */}
        <div className="p-6 sm:p-8 space-y-6 text-sm">
          {/* Header */}
          <div className="border-b border-stone-300/80 dark:border-white/12 pb-4">
            <h2 className="font-display text-2xl font-bold tracking-tight">
              {profile.fullName}
            </h2>
            <p className="text-stone-600 dark:text-[#A4A0B2] mt-0.5">
              {profile.tagline} · {profile.university}
            </p>
            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 font-mono-label text-xs text-stone-500 dark:text-[#8E899E]">
              <span>{profile.location}</span>
              <span>{profile.email}</span>
              {profile.phone && <span>{profile.phone}</span>}
              {profile.socials.filter((s) => !s.handle.startsWith('[')).slice(0, 3).map((s) => (
                <span key={s.label}>{s.handle}</span>
              ))}
            </div>
          </div>

          {/* Experience */}
          <div>
            <h3 className="font-mono-label text-[11px] font-semibold uppercase tracking-wider text-[#E82C20] dark:text-[#FF3B2F] mb-2.5">
              Experience
            </h3>
            <div className="space-y-3">
              {experience.items.map((exp) => (
                <div key={exp.id} className="grid grid-cols-1 sm:grid-cols-12 gap-1 sm:gap-4">
                  <div className="sm:col-span-4">
                    <div className="font-semibold text-stone-900 dark:text-[#EDEDEA]">
                      {exp.role}
                    </div>
                    <div className="text-xs text-stone-500 dark:text-[#8E899E]">
                      {exp.organization} · {exp.period}
                    </div>
                  </div>
                  <div className="sm:col-span-8 text-xs leading-relaxed text-stone-700 dark:text-[#C5C0D1]">
                    <span className="font-mono-label font-semibold text-stone-900 dark:text-[#EDEDEA] mr-1.5">
                      [{exp.metricValue}]
                    </span>
                    {exp.story}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Selected Projects */}
          <div>
            <h3 className="font-mono-label text-[11px] font-semibold uppercase tracking-wider text-[#E82C20] dark:text-[#FF3B2F] mb-2.5">
              Selected Engineering Builds
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {projects.map((proj) => (
                <div
                  key={proj.id}
                  className="rounded-lg border border-stone-300/75 dark:border-white/10 bg-white/75 dark:bg-[#181724] p-3"
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-display font-semibold text-stone-900 dark:text-[#EDEDEA]">
                      {proj.name}
                    </span>
                    <span className="font-mono-label text-[11px] text-[#E82C20] dark:text-[#FF3B2F] font-semibold">
                      {proj.heroStat}
                    </span>
                  </div>
                  <p className="text-xs text-stone-600 dark:text-[#A4A0B2] mt-1 leading-relaxed">
                    {proj.summary}
                  </p>
                  <div className="font-mono-label text-[10px] text-stone-500 dark:text-[#8E899E] mt-2">
                    {proj.stack.join(' · ')}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Wins & competitive programming */}
          <div className="border-t border-stone-300/80 dark:border-white/12 pt-4">
            <h3 className="font-mono-label text-[11px] font-semibold uppercase tracking-wider text-[#E82C20] dark:text-[#FF3B2F] mb-2">
              Competitive Programming & Achievements
            </h3>
            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1 text-xs text-stone-700 dark:text-[#C5C0D1]">
              {arena.trophies.map((t) => (
                <li key={t.d}>
                  <span className="font-semibold text-stone-900 dark:text-[#EDEDEA]">{t.t}</span> · {t.d}
                </li>
              ))}
              <li>
                <span className="font-semibold text-stone-900 dark:text-[#EDEDEA]">500+</span> DSA problems (350+ on LeetCode)
              </li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
};
