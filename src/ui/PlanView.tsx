import { useEffect, useMemo, useState } from 'react';
import { MONSTER_BY_ID, MONSTERS, searchMonsters } from '../data';
import { buildPc, CLASSES, defaultsFor } from '../data/kits';
import { expandMonsters, rateByTheBook } from '../engine/encounter';
import { crLabel } from '../engine/rules';
import { simulate, type SimSummary } from '../engine/sim';
import { CLASS_IDS, type ClassId, type MonsterDef, type PartyCondition, type PcSpec } from '../engine/types';
import { AREA_SHARE, useStore, type Formation, type Tab } from '../store';
import { StatBlock } from './StatBlock';
import { Term } from './Term';
import { Verdict } from './Verdict';

const CONDITION_HINT: Record<PartyCondition, string> = {
  fresh: 'Full hit points, every slot and power ready.',
  worn: 'Three-quarters hit points and half their spell slots.',
  spent: 'Half hit points, no slots, no once-per-rest powers.',
};

const FORMATION_HINT: Record<Formation, string> = {
  bunched: 'A breath weapon or other big area can catch the whole party.',
  loose: 'A big area catches at most three characters in four.',
  spread: 'A big area catches at most half the party.',
};

function Override({
  label,
  value,
  fallback,
  max,
  onChange,
}: {
  label: string;
  value: number | undefined;
  fallback: number;
  max: number;
  onChange: (v: number | undefined) => void;
}) {
  return (
    <label className="lf">
      <span>{label}</span>
      <input
        className="field"
        type="number"
        min={1}
        max={max}
        value={value ?? ''}
        placeholder={String(fallback)}
        title={`Leave blank to use ${fallback}, the usual for this class and level`}
        onChange={(e) => {
          const n = Math.round(Number(e.target.value));
          onChange(e.target.value === '' || !Number.isFinite(n) || n < 1 ? undefined : Math.min(max, n));
        }}
      />
    </label>
  );
}

function PcCard({ pc }: { pc: PcSpec }) {
  const updatePc = useStore((s) => s.updatePc);
  const removePc = useStore((s) => s.removePc);
  const usual = useMemo(() => defaultsFor(pc.klass, pc.level), [pc.klass, pc.level]);
  return (
    <div className="pc">
      <input
        className="field name"
        aria-label="Character name"
        value={pc.name}
        onChange={(e) => updatePc(pc.id, { name: e.target.value })}
      />
      <button className="x" aria-label={`Remove ${pc.name}`} onClick={() => removePc(pc.id)}>
        ×
      </button>
      <div className="stats">
        <label className="lf">
          <span>Class</span>
          <select
            className="field"
            value={pc.klass}
            title={CLASSES[pc.klass].build}
            onChange={(e) => updatePc(pc.id, { klass: e.target.value as ClassId })}
          >
            {CLASS_IDS.map((k) => (
              <option key={k} value={k}>
                {CLASSES[k].label}
              </option>
            ))}
          </select>
        </label>
        <label className="lf">
          <span>Level</span>
          <select className="field" value={pc.level} onChange={(e) => updatePc(pc.id, { level: Number(e.target.value) })}>
            {Array.from({ length: 20 }, (_, i) => i + 1).map((l) => (
              <option key={l} value={l}>
                {l}
              </option>
            ))}
          </select>
        </label>
        <Override label="AC" value={pc.ac} fallback={usual.ac} max={30} onChange={(ac) => updatePc(pc.id, { ac })} />
        <Override label="HP" value={pc.hp} fallback={usual.hp} max={999} onChange={(hp) => updatePc(pc.id, { hp })} />
      </div>
    </div>
  );
}

function PartyPanel() {
  const party = useStore((s) => s.party);
  const condition = useStore((s) => s.condition);
  const addPc = useStore((s) => s.addPc);
  const setCondition = useStore((s) => s.setCondition);
  const formation = useStore((s) => s.formation);
  const setFormation = useStore((s) => s.setFormation);
  const updatePc = useStore((s) => s.updatePc);
  const level = party.length && party.every((p) => p.level === party[0].level) ? party[0].level : '';

  return (
    <section className="panel">
      <h2>
        <Term id="party">The party</Term>
        <label className="row" style={{ textTransform: 'none', letterSpacing: 0, fontWeight: 400 }}>
          Everyone to level
          <select
            className="field"
            style={{ width: 58 }}
            value={level}
            onChange={(e) => party.forEach((p) => updatePc(p.id, { level: Number(e.target.value) }))}
          >
            <option value="" disabled>
              –
            </option>
            {Array.from({ length: 20 }, (_, i) => i + 1).map((l) => (
              <option key={l} value={l}>
                {l}
              </option>
            ))}
          </select>
        </label>
      </h2>
      {party.map((pc) => (
        <PcCard key={pc.id} pc={pc} />
      ))}
      <select
        className="field"
        value=""
        aria-label="Add a character"
        onChange={(e) => e.target.value && addPc(e.target.value as ClassId)}
      >
        <option value="">+ Add a character…</option>
        {CLASS_IDS.map((k) => (
          <option key={k} value={k}>
            {CLASSES[k].label}
          </option>
        ))}
      </select>

      <div className="section-title" style={{ marginTop: 18 }}>
        <Term id="walking-in">Walking in</Term>
      </div>
      <div className="seg" role="group" aria-label="Party condition">
        {(['fresh', 'worn', 'spent'] as PartyCondition[]).map((c) => (
          <button key={c} aria-pressed={condition === c} onClick={() => setCondition(c)}>
            {c[0].toUpperCase() + c.slice(1)}
          </button>
        ))}
      </div>
      <p className="hint" style={{ marginTop: 8 }}>
        {CONDITION_HINT[condition]}
      </p>

      <div className="section-title" style={{ marginTop: 18 }}>
        <Term id="formation">Formation</Term>
      </div>
      <div className="seg" role="group" aria-label="Party formation">
        {(['bunched', 'loose', 'spread'] as Formation[]).map((f) => (
          <button key={f} aria-pressed={formation === f} onClick={() => setFormation(f)}>
            {f[0].toUpperCase() + f.slice(1)}
          </button>
        ))}
      </div>
      <p className="hint" style={{ marginTop: 8 }}>
        {FORMATION_HINT[formation]}
      </p>
    </section>
  );
}

/** Rolling initiative to start the fight on the table. `returnTo` is where to go when it ends. */
export function StartDialog({ onClose, returnTo }: { onClose: () => void; returnTo?: Tab }) {
  const party = useStore((s) => s.party);
  const running = useStore((s) => !!s.combat);
  const startCombat = useStore((s) => s.startCombat);
  const [inits, setInits] = useState<Record<string, string>>({});
  const [rollHp, setRollHp] = useState(false);

  const go = () => {
    const pcInit: Record<string, number | undefined> = {};
    for (const p of party) {
      const v = inits[p.id]?.trim();
      if (v && Number.isFinite(Number(v))) pcInit[p.id] = Math.round(Number(v));
    }
    startCombat({ pcInit, rollHp, returnTo });
    onClose();
  };

  return (
    <div className="scrim" onClick={onClose}>
      <div
        className="modal"
        role="dialog"
        aria-label="Roll initiative"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          if (e.key === 'Enter') go();
          if (e.key === 'Escape') onClose();
        }}
      >
        <div className="body">
          <h3>
            <Term id="initiative">Roll initiative</Term>
          </h3>
          <p className="hint">
            Type what each player rolled, or leave it blank and Augury rolls for them. Monsters are rolled for you.
            {running ? ' This replaces the fight already on the table.' : ''}
          </p>
          <div className="init-grid">
            {party.map((p, i) => (
              <label key={p.id} style={{ display: 'contents' }}>
                <span>{p.name}</span>
                <input
                  className="field"
                  type="number"
                  autoFocus={i === 0}
                  placeholder="roll"
                  value={inits[p.id] ?? ''}
                  onChange={(e) => setInits({ ...inits, [p.id]: e.target.value })}
                />
              </label>
            ))}
          </div>
          <label className="check">
            <input type="checkbox" checked={rollHp} onChange={(e) => setRollHp(e.target.checked)} />
            Roll monster hit points instead of using the average
          </label>
        </div>
        <div className="foot">
          <button className="btn ghost" onClick={onClose}>
            Cancel
          </button>
          <button className="btn primary" onClick={go}>
            Start the fight
          </button>
        </div>
      </div>
    </div>
  );
}

function EncounterPanel({ ready, xpLine }: { ready: boolean; xpLine: string }) {
  const groups = useStore((s) => s.groups);
  const ruthless = useStore((s) => s.ruthless);
  const addMonster = useStore((s) => s.addMonster);
  const setCount = useStore((s) => s.setCount);
  const clearEncounter = useStore((s) => s.clearEncounter);
  const setRuthless = useStore((s) => s.setRuthless);
  const [q, setQ] = useState('');
  const [preview, setPreview] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);
  const results = useMemo(() => searchMonsters(q), [q]);
  const previewDef = preview ? MONSTER_BY_ID.get(preview) : undefined;

  return (
    <section className="panel">
      <h2>
        <Term id="encounter">The encounter</Term>
        {groups.length > 0 && (
          <button className="btn small ghost" onClick={clearEncounter}>
            Clear
          </button>
        )}
      </h2>

      {groups.length === 0 && <p className="hint">Nothing here yet. Pick monsters from the list below.</p>}
      {groups.map((g) => {
        const def = MONSTER_BY_ID.get(g.monsterId);
        if (!def) return null;
        return (
          <div className="group" key={g.monsterId}>
            <span className="stepper">
              <button aria-label={`One fewer ${def.name}`} onClick={() => setCount(g.monsterId, g.count - 1)}>
                −
              </button>
              <span>{g.count}</span>
              <button aria-label={`One more ${def.name}`} onClick={() => setCount(g.monsterId, g.count + 1)}>
                +
              </button>
            </span>
            <button className="name" title="Show stat block" onClick={() => setPreview(preview === def.id ? null : def.id)}>
              {def.name}
            </button>
            <span className="chip">CR {crLabel(def.cr)}</span>
            <button className="x" aria-label={`Remove ${def.name}`} onClick={() => setCount(g.monsterId, 0)}>
              ×
            </button>
          </div>
        );
      })}
      {groups.length > 0 && (
        <p className="hint" style={{ margin: '8px 0 12px' }}>
          {xpLine}
        </p>
      )}

      <div className="stack">
        <button className="btn primary" style={{ justifyContent: 'center' }} disabled={!ready} onClick={() => setStarting(true)}>
          Run this fight
        </button>
        <label className="check">
          <input type="checkbox" checked={ruthless} onChange={(e) => setRuthless(e.target.checked)} />
          <span>
            <Term id="ruthless">Ruthless monsters</Term>
            <span className="hint"> · they finish off anyone who goes down</span>
          </span>
        </label>
        <input
          className="field"
          placeholder={`Search ${MONSTERS.length} monsters: name, type, or "cr 5"…`}
          aria-label="Search monsters"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && results[0]) {
              addMonster(results[0].id);
              setPreview(results[0].id);
            }
          }}
        />
        <div className="results">
          {results.length === 0 && <div className="hint" style={{ padding: 10 }}>No monster by that name.</div>}
          {results.map((m: MonsterDef) => (
            <button
              key={m.id}
              className={`result${preview === m.id ? ' active' : ''}`}
              title={`Add a ${m.name}`}
              onClick={() => {
                addMonster(m.id);
                setPreview(m.id);
              }}
            >
              <span>{m.name}</span>
              <span className="type">{m.type}</span>
              <span className="chip">CR {crLabel(m.cr)}</span>
            </button>
          ))}
        </div>
      </div>

      {previewDef && (
        <div className="preview">
          <StatBlock def={previewDef} />
        </div>
      )}
      {starting && <StartDialog onClose={() => setStarting(false)} />}
    </section>
  );
}

export function PlanView() {
  const party = useStore((s) => s.party);
  const condition = useStore((s) => s.condition);
  const groups = useStore((s) => s.groups);
  const ruthless = useStore((s) => s.ruthless);
  const formation = useStore((s) => s.formation);
  const seed = useStore((s) => s.seed);
  const reroll = useStore((s) => s.reroll);

  const pcs = useMemo(() => party.map((p) => buildPc(p, condition)), [party, condition]);
  const monsters = useMemo(
    () =>
      expandMonsters(
        groups.flatMap((g) => {
          const def = MONSTER_BY_ID.get(g.monsterId);
          return def ? [{ def, count: g.count }] : [];
        }),
      ),
    [groups],
  );
  const book = useMemo(() => rateByTheBook(pcs, monsters), [pcs, monsters]);
  const [summary, setSummary] = useState<SimSummary | null>(null);
  const ready = pcs.length > 0 && monsters.length > 0;

  useEffect(() => {
    if (!ready) {
      setSummary(null);
      return;
    }
    const size = pcs.length + monsters.length;
    const t = setTimeout(() => {
      setSummary(
        simulate(pcs, monsters, {
          iterations: size > 24 ? 1000 : size > 14 ? 2000 : 3000,
          seed,
          ruthless,
          areaShare: AREA_SHARE[formation],
        }),
      );
    }, 120);
    return () => clearTimeout(t);
  }, [pcs, monsters, seed, ruthless, formation, ready]);

  const blind = useMemo(() => {
    const seen = new Map<string, string[]>();
    for (const g of groups) {
      const def = MONSTER_BY_ID.get(g.monsterId);
      // Imported notes carry the SRD's full sentence; here the feature's name is enough. The stat block has the rest.
      if (def && def.unmodeled.length) {
        seen.set(
          def.name,
          def.unmodeled.map((n) => {
            const multi = /^(Multiattack is played as .+?)\. The full wording:/.exec(n);
            if (multi) return multi[1];
            const at = n.indexOf(': ');
            return (n.length > 90 && at > 0 && at <= 48 ? n.slice(0, at) : n).replace(/\.$/, '');
          }),
        );
      }
    }
    return [...seen].map(([name, notes]) => ({ name, notes }));
  }, [groups]);

  const xpLine = `${monsters.length} monster${monsters.length === 1 ? '' : 's'} · ${book.rawXp.toLocaleString()} XP${
    book.multiplier !== 1 ? ` (× ${book.multiplier} for numbers = ${book.adjustedXp.toLocaleString()})` : ''
  }`;

  return (
    <main className="plan">
      <PartyPanel />
      <EncounterPanel ready={ready} xpLine={xpLine} />
      <section className="panel verdict" aria-live="polite">
        <h2>
          <Term id="simulator">How this fight tends to go</Term>
        </h2>
        {summary && ready ? (
          <Verdict summary={summary} book={book} party={pcs} blind={blind} onReroll={reroll} />
        ) : (
          <div className="empty">
            <h3>{ready ? 'Playing it out…' : 'Nothing to check yet'}</h3>
            {!ready && <p>Add at least one character and one monster, and Augury will play the fight out a few thousand times.</p>}
          </div>
        )}
      </section>
    </main>
  );
}
