import { useEffect, useState } from 'react';
import { useStore } from './store';
import { CommandBar } from './ui/CommandBar';
import { ErrorBoundary } from './ui/ErrorBoundary';
import { LearnView } from './ui/LearnView';
import { PlanView } from './ui/PlanView';
import { PlayerView } from './ui/PlayerView';
import { StoryView } from './ui/StoryView';
import { TableView } from './ui/TableView';
import { openPlayerScreen } from './ui/windows';

function Sigil() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
      <path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z" strokeLinejoin="round" />
      <circle cx="12" cy="12" r="2.7" fill="currentColor" stroke="none" />
    </svg>
  );
}

export default function App() {
  const [hash, setHash] = useState(location.hash);
  const [cmd, setCmd] = useState(false);
  const tab = useStore((s) => s.tab);
  const setTab = useStore((s) => s.setTab);
  const fighting = useStore((s) => !!s.combat);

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

  return (
    <div className="app">
      <header className="top">
        <div className="brand">
          <Sigil />
          Augury
        </div>
        <nav className="tabs" role="tablist">
          <button className="tab" role="tab" aria-selected={tab === 'learn'} onClick={() => setTab('learn')}>
            Learn
          </button>
          <button className="tab" role="tab" aria-selected={tab === 'story'} onClick={() => setTab('story')}>
            Story
          </button>
          <button className="tab" role="tab" aria-selected={tab === 'plan'} onClick={() => setTab('plan')}>
            Plan a fight
          </button>
          <button className="tab" role="tab" aria-selected={tab === 'table'} onClick={() => setTab('table')}>
            Run a fight
            {fighting && <span className="dot" title="A fight is in progress" />}
          </button>
        </nav>
        <div className="top-actions">
          <button className="btn" onClick={() => setCmd(true)}>
            Roll, look up or note <kbd>Ctrl K</kbd>
          </button>
          <button className="btn ghost" onClick={openPlayerScreen} title="A spoiler-free initiative board for a second screen">
            Player screen
          </button>
        </div>
      </header>

      <ErrorBoundary resetKey={tab}>
        {tab === 'learn' ? (
          <LearnView onCommand={() => setCmd(true)} />
        ) : tab === 'story' ? (
          <StoryView />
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

      {cmd && (
        <ErrorBoundary resetKey="command">
          <CommandBar onClose={() => setCmd(false)} />
        </ErrorBoundary>
      )}
    </div>
  );
}
