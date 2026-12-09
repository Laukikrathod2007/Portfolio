import { useEffect, useState } from 'react';
import { PORTFOLIO_CONTENT, type CityTheme } from './content';
import { Header } from './components/Header';
import { Hero } from './components/Hero';
import { StreetStrip } from './components/StreetStrip';
import { ResumeModal } from './components/ResumeModal';
import { InkFilter } from './site/Receipt';
import { Heartbeat } from './site/Heartbeat';
import { Grind } from './site/Grind';
import { Ledger } from './site/Ledger';
import { Work } from './site/Work';
import { Journey } from './site/Journey';
import { Genkou } from './site/Genkou';
import { Strings } from './site/Strings';
import { Contact } from './site/Closing';
import { scrollToTarget } from './site/fx/engine';
import { PROJECTS } from './work/projects';
import { navigate } from './work/router';
import { CursorGlow } from './site/fx/react';
import { Seams } from './site/fx/Seams';
import { StoryRail } from './site/fx/StoryRail';
import { CursorHint } from './site/fx/CursorHint';
import { ChapterOpener } from './site/fx/ChapterOpener';

export default function App() {
  const [darkMode, setDarkMode] = useState(false);
  const [cityTheme, setCityTheme] = useState<CityTheme>('pune');
  const [resumeOpen, setResumeOpen] = useState(false);
  const [activeProjectId, setActiveProjectId] = useState<string>(PORTFOLIO_CONTENT.projects[0]?.id ?? 'navcore');

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
  }, [darkMode]);

  const openResume = () => setResumeOpen(true);

  return (
    <div className="min-h-screen text-stone-900 dark:text-[#EDEDEA]">
      <InkFilter />
      <Header darkMode={darkMode} onToggleDarkMode={() => setDarkMode((d) => !d)} onOpenResume={openResume} />

      <main>
        {/* Landing, kept as you liked it */}
        <div className="relative space-atrium">
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 ambient-grain" />
          <CursorGlow />
          <div className="relative">
            <Hero />
            <StreetStrip
              projects={PORTFOLIO_CONTENT.projects}
              activeProjectId={activeProjectId}
              onSelectProject={(id) => {
                setActiveProjectId(id);
                // open the project's own page; projects without one land on the Work section
                if (PROJECTS.some((p) => p.slug === id)) navigate(`/work/${id}`);
                else scrollToTarget('#work');
              }}
              cityTheme={cityTheme}
              onChangeCityTheme={setCityTheme}
              darkMode={darkMode}
            />
          </div>
        </div>

        {/* One story in three acts, a different element for each chapter */}
        <ChapterOpener chapter="origin" word="ORIGIN" range="01—02" jp="始まり" tone="paper" line="A doctor plan, a flat line, and the first variable that changed it." />
        <Heartbeat />
        <Grind />
        {/* the NavCore kiosk demo now lives on /work/navcore */}
        <ChapterOpener chapter="journey" word="BUILD" range="03—04" jp="作る" line="Systems I built, and what happened when they met real users and real judges." />
        <Ledger />
        <Work />
        <ChapterOpener chapter="experience" word="ONWARD" range="05—08" jp="前へ" line="Four lines out of Pune, all pointing outward. Remote, on-site, any time zone." />
        {/* the camera flight; its stops come from Lines.tsx */}
        <Journey />
        <Genkou />
        <Strings />
        <Contact onOpenResume={openResume} />
        <Seams />
      </main>

      <StoryRail />
      <CursorHint />
      <ResumeModal open={resumeOpen} onClose={() => setResumeOpen(false)} />
    </div>
  );
}
