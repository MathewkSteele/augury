import { useEffect } from 'react';
import { useStore, type Combatant } from '../store';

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

export function PlayerView() {
  const combat = useStore((s) => s.combat);

  useEffect(() => {
    document.title = 'Augury · Player screen';
    const sync = (e: StorageEvent) => {
      if (e.key === 'augury') void useStore.persist.rehydrate();
    };
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);

  if (!combat) {
    return (
      <div className="player">
        <h1>Augury</h1>
        <p className="sub">Waiting for the fight to begin…</p>
      </div>
    );
  }

  const rows = combat.order.map((id) => combat.byId[id]).filter((c) => c && !c.hidden);
  const active = combat.turnId ? combat.byId[combat.turnId] : undefined;

  return (
    <div className="player">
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
