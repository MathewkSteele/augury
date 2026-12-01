import { useEffect, useRef, useState } from 'react';
import { useStore, type Combat, type Combatant } from '../store';
import { useStory } from '../story/store';
import { Sigil } from './icons';
import { getPicture, useScreen, type Shown } from './screen';

/** Monsters show a word, never a number, so the screen gives nothing away. */
function health(c: Combatant): { word: string; color: string } {
  if (c.dead) return { word: 'Dead', color: 'var(--muted)' };
  if (c.hp === 0) return { word: 'Down', color: 'var(--critical)' };
  const f = c.maxHp ? c.hp / c.maxHp : 1;
  if (f >= 1) return { word: 'Unharmed', color: 'var(--good)' };
  if (f > 0.5) return { word: 'Wounded', color: 'var(--good)' };
  if (f > 0.25) return { word: 'Bloodied', color: 'var(--warning)' };
  return { word: 'Nearly dead', color: 'var(--critical)' };
}

function Initiative({ combat }: { combat: Combat }) {
  const rows = combat.order.map((id) => combat.byId[id]).filter((c) => c && !c.hidden);
  const active = combat.turnId ? combat.byId[combat.turnId] : undefined;
  return (
    <div className="tv-fight">
      <h1>Round {combat.round}</h1>
      <p className="sub">{active && !active.hidden ? `${active.name} is up` : 'Something stirs…'}</p>
      <div className="p-list">
        {rows.map((c) => {
          const h = health(c);
          const tags = [...c.conditions, ...(c.concentrating ? ['concentrating'] : [])];
          return (
            <div key={c.id} className={`p-row${c.id === combat.turnId ? ' active' : ''}${c.dead ? ' dead' : ''}`}>
              <span className="i">{c.init}</span>
              <span className="n">
                {c.name}
                {tags.length > 0 && <div className="tags">{tags.join(' · ')}</div>}
              </span>
              <span className="state">
                <i style={{ background: h.color }} />
                {c.side === 'pc' && !c.dead && c.hp > 0 ? `${c.hp} / ${c.maxHp}` : h.word}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** Smaller type for longer text, so a long handout still fits on the screen. */
const textSize = (text: string, split: boolean): string => {
  const n = text.length;
  const vw = n < 160 ? 3.4 : n < 360 ? 2.8 : n < 700 ? 2.2 : 1.7;
  return `clamp(18px, ${split ? vw * 0.62 : vw}vw, 60px)`;
};

function PictureShown({ id, title }: { id: string; title: string }) {
  const [url, setUrl] = useState<string | null>(null);
  const [missing, setMissing] = useState(false);
  useEffect(() => {
    let made: string | null = null;
    let live = true;
    setMissing(false);
    getPicture(id)
      .then((blob) => {
        if (!live) return;
        if (!blob) return setMissing(true);
        made = URL.createObjectURL(blob);
        setUrl(made);
      })
      .catch(() => live && setMissing(true));
    return () => {
      live = false;
      if (made) URL.revokeObjectURL(made);
    };
  }, [id]);
  if (missing) return <p className="tv-caption">That picture isn’t on this computer any more.</p>;
  return (
    <figure className="tv-picture">
      {url && <img src={url} alt={title || 'A picture from the DM'} />}
      {title && <figcaption className="tv-caption">{title}</figcaption>}
    </figure>
  );
}

function ShownItem({ s, split }: { s: Shown; split: boolean }) {
  if (s.kind === 'picture') return <PictureShown id={s.picture} title={s.title} />;
  return (
    <div className={`tv-text ${s.style}`}>
      {s.title && <div className="tv-text-title">{s.title}</div>}
      {s.text.split(/\n{2,}/).map((para, i) => (
        <p key={i} style={{ fontSize: textSize(s.text, split) }}>
          {para}
        </p>
      ))}
    </div>
  );
}

/**
 * The second window, for the TV the players can see: whatever the DM sends to it, and the
 * initiative board during a fight. Nothing here is secret, and nothing here saves anything.
 */
export function PlayerView() {
  const combat = useStore((s) => s.combat);
  const shown = useScreen((s) => s.shown);
  const name = useStory((s) => s.campaign.name);
  const session = useStory((s) => s.campaign.session);
  const [chrome, setChrome] = useState(true);
  const [full, setFull] = useState(false);
  const hide = useRef<number | undefined>(undefined);

  useEffect(() => {
    document.title = 'Augury · TV';
    const sync = (e: StorageEvent) => {
      if (e.key === 'augury') void useStore.persist.rehydrate();
      if (e.key === 'augury-screen') void useScreen.persist.rehydrate();
      if (e.key === 'augury-story') void useStory.persist.rehydrate();
    };
    const onFull = () => setFull(!!document.fullscreenElement);
    // The buttons fade out after a moment, so they don't sit on the TV all night.
    const wake = () => {
      setChrome(true);
      window.clearTimeout(hide.current);
      hide.current = window.setTimeout(() => setChrome(false), 2500);
    };
    wake();
    window.addEventListener('storage', sync);
    window.addEventListener('mousemove', wake);
    document.addEventListener('fullscreenchange', onFull);
    return () => {
      window.removeEventListener('storage', sync);
      window.removeEventListener('mousemove', wake);
      document.removeEventListener('fullscreenchange', onFull);
      window.clearTimeout(hide.current);
    };
  }, []);

  const toggleFull = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void document.documentElement.requestFullscreen().catch(() => undefined);
  };

  const split = !!(shown && combat);
  return (
    <div className={`player tv${split ? ' split' : ''}${chrome ? '' : ' quiet'}`} onDoubleClick={toggleFull}>
      <button className="btn small tv-full" onClick={toggleFull}>
        {full ? 'Leave full screen' : 'Full screen'}
      </button>
      {shown && (
        <section className="tv-shown" key={shown.at}>
          <ShownItem s={shown} split={split} />
        </section>
      )}
      {combat && <Initiative combat={combat} />}
      {!shown && !combat && (
        <div className="tv-idle">
          <Sigil />
          <h1>{name || 'Augury'}</h1>
          <p className="sub">Session {session}</p>
          {chrome && <p className="tv-hint">Drag this window to the TV, then double-click it to fill the screen.</p>}
        </div>
      )}
    </div>
  );
}
