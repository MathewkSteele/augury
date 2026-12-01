import { useEffect, useState } from 'react';
import { useStore } from './store';
import { startAutosave } from './story/store';
import { BendModal } from './ui/BendModal';
import { CommandBar } from './ui/CommandBar';
import { ErrorBoundary } from './ui/ErrorBoundary';
import { HeroesPage } from './ui/HeroSheet';
import { LearnView } from './ui/LearnView';
import { NightView } from './ui/NightView';
import { PlanView } from './ui/PlanView';
import { PlayerView } from './ui/PlayerView';
import { StoryView } from './ui/StoryView';
import { TableView } from './ui/TableView';
import { DiceTray } from './ui/DiceTray';
import { ArcaneCircle, D20Icon, Sigil, TabIcon } from './ui/icons';
import { openPlayerScreen } from './ui/windows';

export default function App() {
  const [hash, setHash] = useState(location.hash);
  const [cmd, setCmd] = useState(false);
  const [dice, setDice] = useState(false);
  const tab = useStore((s) => s.tab);
  const setTab = useStore((s) => s.setTab);
  const fighting = useStore((s) => !!s.combat);

  // The player screen and the print window are second windows onto the same campaign; only the main window saves it.
  useEffect(() => (location.hash === '#player' || location.hash.startsWith('#heroes') ? undefined : startAutosave()), []);

  useEffect(() => {
    const onHash = () => setHash(location.hash);
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmd((c) => !c);
        return;
      }
      const el = e.target as HTMLElement | null;
      if (e.key === '/' && !(el && /^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName))) {
        e.preventDefault();
        setCmd(true);
      }
    };
    window.addEventListener('hashchange', onHash);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('hashchange', onHash);
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  if (hash === '#player') return <PlayerView />;
  if (hash === '#heroes' || hash.startsWith('#heroes/')) return <HeroesPage id={hash.slice('#heroes/'.length) || undefined} />;

  return (
    <div className="app">
      <div className="backdrop" aria-hidden>
        <ArcaneCircle />
      </div>
      <header className="top">
        <div className="brand">
          <Sigil />
          <span className="word">Augury</span>
        </div>
        <nav className="tabs" role="tablist">
          <button className="tab" role="tab" aria-selected={tab === 'learn'} onClick={() => setTab('learn')}>
            <TabIcon tab="learn" />
            Learn
          </button>
          <button className="tab" role="tab" aria-selected={tab === 'story'} onClick={() => setTab('story')}>
            <TabIcon tab="story" />
            Story
          </button>
          <button className="tab" role="tab" aria-selected={tab === 'night'} onClick={() => setTab('night')}>
            <TabIcon tab="night" />
            Game night
          </button>
          <button className="tab" role="tab" aria-selected={tab === 'plan'} onClick={() => setTab('plan')}>
            <TabIcon tab="plan" />
            Plan a fight
          </button>
          <button className="tab" role="tab" aria-selected={tab === 'table'} onClick={() => setTab('table')}>
            <TabIcon tab="table" />
            Run a fight
            {fighting && <span className="dot" title="A fight is in progress" />}
          </button>
        </nav>
        <div className="top-actions">
          <button className={`btn dice-btn${dice ? ' on' : ''}`} aria-pressed={dice} onClick={() => setDice(!dice)}>
            <D20Icon />
            Dice
          </button>
          <button className="btn" onClick={() => setCmd(true)}>
            Roll, look up or note <kbd>Ctrl K</kbd>
          </button>
          <button
            className="btn ghost"
            onClick={openPlayerScreen}
            title="A second window for the TV: pictures, handouts and read-aloud text you send it, and the initiative order in a fight. Nothing secret shows."
          >
            TV screen
          </button>
        </div>
      </header>

      <ErrorBoundary resetKey={tab}>
        {tab === 'learn' ? (
          <LearnView onCommand={() => setCmd(true)} />
        ) : tab === 'story' ? (
          <StoryView />
        ) : tab === 'night' ? (
          <NightView />
        ) : tab === 'plan' ? (
          <PlanView />
        ) : (
          <TableView onCommand={() => setCmd(true)} />
        )}
      </ErrorBoundary>

      <footer className="legal">
        Monster and class rules are drawn from the System Reference Document 5.1 by Wizards of the Coast LLC, used under the{' '}
        <a href="https://creativecommons.org/licenses/by/4.0/legalcode" target="_blank" rel="noreferrer">
          Creative Commons Attribution 4.0 International License
        </a>
        . Monster records come from the open{' '}
        <a href="https://github.com/5e-bits/5e-database" target="_blank" rel="noreferrer">
          5e-database
        </a>{' '}
        project (MIT License). Augury is an independent tool, not affiliated with or endorsed by Wizards of the Coast.
      </footer>

      <ErrorBoundary resetKey="bend">
        <BendModal />
      </ErrorBoundary>

      {dice && (
        <ErrorBoundary resetKey="dice">
          <DiceTray onClose={() => setDice(false)} />
        </ErrorBoundary>
      )}

      {cmd && (
        <ErrorBoundary resetKey="command">
          <CommandBar onClose={() => setCmd(false)} />
        </ErrorBoundary>
      )}
    </div>
  );
}
