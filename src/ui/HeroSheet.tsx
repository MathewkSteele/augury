import { useEffect, useState } from 'react';
import { CLASSES } from '../data/kits';
import { ABILITY_KEYS } from '../engine/types';
import { ABILITY_NAMES, HERO_BY_ID, HEROES, heroNumbers, heroSpec, PROF, showMod, type Hero } from '../learn/heroes';
import { useStore } from '../store';
import { tonight } from '../story/night';
import { playing, setPlaying } from '../story/party';
import { useStory } from '../story/store';

const classLabel = (h: Hero) => CLASSES[h.klass].label.toLowerCase();

/** Opens the printable sheets in their own window: one character, or all of them. */
export function openHeroSheets(id?: string): void {
  window.open(`${location.pathname}#heroes${id ? `/${id}` : ''}`, 'augury-heroes', 'popup,width=960,height=1000');
}

/** A whole character sheet, laid out to fit a printed page. */
export function HeroSheet({ h }: { h: Hero }) {
  const n = heroNumbers(h);
  return (
    <article className="sheet" aria-label={`${h.name}'s character sheet`}>
      <header className="sheet-head">
        <div>
          <h1>{h.name}</h1>
          <p>
            Level 1 {h.race.toLowerCase()} {classLabel(h)}. {h.concept}
          </p>
        </div>
        <div className="sheet-player">
          Played by <span />
        </div>
      </header>

      <div className="sheet-stats">
        <div className="sheet-stat big">
          <b>{h.ac}</b>
          <span>Armor Class</span>
          <small>{h.acNote}</small>
        </div>
        <div className="sheet-stat big">
          <b>{n.hp}</b>
          <span>Hit points</span>
          <small>Right now: ______</small>
        </div>
        <div className="sheet-stat">
          <b>{h.speed} ft</b>
          <span>Speed{h.small ? ' (you’re small)' : ''}</span>
        </div>
        <div className="sheet-stat">
          <b>{showMod(n.initiative)}</b>
          <span>Initiative</span>
        </div>
        <div className="sheet-stat">
          <b>+{PROF}</b>
          <span>Proficiency</span>
        </div>
        <div className="sheet-stat">
          <b>{n.passive}</b>
          <span>Notice things</span>
          <small>Passive Perception</small>
        </div>
      </div>

      <div className="sheet-cols">
        <div className="sheet-col">
          <section>
            <h2>Abilities</h2>
            <div className="sheet-abilities">
              {ABILITY_KEYS.map((k, i) => (
                <div key={k} className="sheet-ability">
                  <span className="sheet-ab-name">{ABILITY_NAMES[k]}</span>
                  <b>{showMod(n.mods[k])}</b>
                  <span className="sheet-ab-score">{h.scores[i]}</span>
                  <span
                    className={`sheet-ab-save${h.saves.includes(k) ? ' on' : ''}`}
                    title={h.saves.includes(k) ? 'Trained in this save' : undefined}
                  >
                    save {showMod(n.saves[k])}
                  </span>
                </div>
              ))}
            </div>
            <p className="sheet-small">Roll a d20 and add the big number. Saves marked in bold are ones you’re trained in.</p>
          </section>

          <section>
            <h2>Skills you’re trained in</h2>
            <ul className="sheet-skills">
              {n.skills.map((s) => (
                <li key={s.id}>
                  <span>
                    {s.label}
                    {s.expert ? ' (expert)' : ''}
                  </span>
                  <b>{showMod(s.bonus)}</b>
                </li>
              ))}
            </ul>
            <p className="sheet-small">For any other skill, roll a d20 and add the modifier of the ability it uses.</p>
            {h.tools && <p className="sheet-small">{h.tools}</p>}
          </section>

          <section>
            <h2>Languages</h2>
            <p>{h.languages}</p>
          </section>

          <section>
            <h2>Gear</h2>
            <p className="sheet-small">{h.equipment}</p>
          </section>
        </div>

        <div className="sheet-col">
          <section>
            <h2>Attacks</h2>
            <table className="sheet-attacks">
              <thead>
                <tr>
                  <th>Weapon or spell</th>
                  <th>To hit</th>
                  <th>Damage</th>
                </tr>
              </thead>
              <tbody>
                {n.attacks.map((a) => (
                  <tr key={a.name}>
                    <td>
                      <b>{a.name}</b>
                      {a.note && <small>{a.note}</small>}
                    </td>
                    <td>{a.hit}</td>
                    <td>{a.damage}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>

          <section>
            <h2>What you can do</h2>
            <dl className="sheet-features">
              {h.features.map((f) => (
                <div key={f.name}>
                  <dt>{f.name}</dt>
                  <dd>{f.text}</dd>
                </div>
              ))}
            </dl>
          </section>

          {h.spells && (
            <section className="sheet-spells">
              <h2>Spells</h2>
              <p className="sheet-spellline">
                <span>
                  Save DC <b>{n.spellDc}</b>
                </span>
                <span>
                  Spell attack <b>{showMod(n.spellAttack ?? 0)}</b>
                </span>
                <span>
                  1st-level slots <b>{'☐ '.repeat(h.spells.slots).trim()}</b>
                </span>
              </p>
              <h3>Cantrips, as often as you like</h3>
              <dl className="sheet-features">
                {h.spells.cantrips.map((s) => (
                  <div key={s.name}>
                    <dt>{s.name}</dt>
                    <dd>{s.text}</dd>
                  </div>
                ))}
              </dl>
              <h3>1st level, one slot each</h3>
              <dl className="sheet-features">
                {h.spells.ready.map((s) => (
                  <div key={s.name}>
                    <dt>{s.name}</dt>
                    <dd>{s.text}</dd>
                  </div>
                ))}
              </dl>
              {h.spells.other && (
                <>
                  <h3>Also in your book</h3>
                  <dl className="sheet-features">
                    {h.spells.other.map((s) => (
                      <div key={s.name}>
                        <dt>{s.name}</dt>
                        <dd>{s.text}</dd>
                      </div>
                    ))}
                  </dl>
                </>
              )}
              <p className="sheet-small">{h.spells.note}</p>
            </section>
          )}
        </div>
      </div>

      <div className="sheet-story">
        <section>
          <h2>Why you’re on the last ferry</h2>
          <p>{h.hook}</p>
        </section>
        <section>
          <h2>Playing {h.name.split(' ')[0]}</h2>
          <p>{h.personality}</p>
          <p className="sheet-say">“{h.say}”</p>
        </section>
        <section className="sheet-turn">
          <h2>On your turn in a fight</h2>
          <p>{h.turn}</p>
          <p className="sheet-small">
            Each turn you can move up to your speed and take one action, like attacking or casting a spell. Some things take a bonus action
            instead, and you get one of those too.
          </p>
        </section>
        <section className="sheet-levels">
          <h2>When you level up</h2>
          {h.levels.map((l) => (
            <p key={l.level}>
              <b>
                Level {l.level}: +{n.hpPerLevel} hit points ({n.hp + n.hpPerLevel * (l.level - 1)} in all).
              </b>{' '}
              {l.text}
            </p>
          ))}
        </section>
      </div>
    </article>
  );
}

/** The ready-made characters on Game night: pick who's playing, read a sheet, print them. */
export function HeroesPanel({ open: startOpen }: { open: boolean }) {
  const c = useStory((s) => s.campaign);
  const update = useStory((s) => s.update);
  const [reading, setReading] = useState<Hero | null>(null);
  // Open or shut is the DM's call once the screen is up; ticking someone shouldn't fold it away.
  const [open, setOpen] = useState(startOpen);
  const chosen = playing(c);
  const forThis = c.entities.some((e) => e.name === 'Mirna Vale') || /hollowmere/i.test(c.name);

  const toggle = (h: Hero) => {
    const ids = chosen.includes(h.id) ? chosen.filter((x) => x !== h.id) : [...chosen, h.id];
    update((x) => setPlaying(x, ids), ids.length > chosen.length ? `${h.name} joined the party` : `${h.name} left the party`);
    if (ids.length) {
      const level = tonight(c).level ?? 1;
      useStore.setState({
        party: HEROES.filter((x) => ids.includes(x.id)).map((x) => heroSpec(x, level)),
      });
    }
  };

  return (
    <>
      <details className="panel heroes" open={open} onToggle={(e) => setOpen(e.currentTarget.open)}>
        <summary>
          <span className="lesson-kicker">Characters for your players</span>
          <span className="hint">
            {chosen.length
              ? `${chosen.length} playing: ${HEROES.filter((h) => chosen.includes(h.id))
                  .map((h) => h.name.split(' ')[0])
                  .join(', ')}`
              : 'Five ready-made level 1 characters, ready to print'}
          </span>
        </summary>
        <p className="hint">
          Let each player pick one, print the sheets, and tick who’s playing. The ones you tick become the party on the fight screens, and
          Claude is told who they are.{' '}
          {forThis
            ? ''
            : 'They were written for Last Ferry to Hollowmere, so their reasons for being there name people from it. The rules on the sheets work anywhere.'}
        </p>
        <div className="heroes-grid">
          {HEROES.map((h) => {
            const on = chosen.includes(h.id);
            return (
              <div key={h.id} className={`hero-card${on ? ' on' : ''}`}>
                <div className="hero-name">
                  {h.name}
                  <span>
                    {h.race} {classLabel(h)}
                  </span>
                </div>
                <p>{h.concept}</p>
                <p className="secret">
                  <i>For you</i> {h.dm}
                </p>
                <div className="row" style={{ flexWrap: 'wrap', marginTop: 'auto' }}>
                  <label className="check">
                    <input type="checkbox" checked={on} onChange={() => toggle(h)} />
                    Playing
                  </label>
                  <span className="spacer" />
                  <button className="btn small ghost" onClick={() => setReading(h)}>
                    Sheet
                  </button>
                  <button className="btn small ghost" onClick={() => openHeroSheets(h.id)}>
                    Print
                  </button>
                </div>
              </div>
            );
          })}
        </div>
        <div className="row" style={{ marginTop: 12 }}>
          <button className="btn" onClick={() => openHeroSheets()}>
            Print all five
          </button>
          <span className="hint">One page each. Your notes for each character aren’t on the printout.</span>
        </div>
      </details>
      {reading && (
        <div className="scrim" onClick={() => setReading(null)}>
          <div
            className="modal sheet-modal"
            role="dialog"
            aria-label={`${reading.name}'s sheet`}
            onClick={(e) => e.stopPropagation()}
            onKeyDown={(e) => e.key === 'Escape' && setReading(null)}
          >
            <HeroSheet h={reading} />
            <div className="foot">
              <button className="btn" onClick={() => openHeroSheets(reading.id)}>
                Print it
              </button>
              <button className="btn primary" autoFocus onClick={() => setReading(null)}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

/** The print window: `#heroes` for all of them, `#heroes/<id>` for one. */
export function HeroesPage({ id }: { id?: string }) {
  const one = id ? HERO_BY_ID.get(id) : undefined;
  const list = one ? [one] : HEROES;
  useEffect(() => {
    document.title = one ? `${one.name} · Augury` : 'Characters · Augury';
    document.body.classList.add('print-page');
    return () => document.body.classList.remove('print-page');
  }, [one]);
  return (
    <div className="sheets">
      <div className="sheets-bar">
        <span>{list.length === 1 ? list[0].name : `${list.length} characters`} for Last Ferry to Hollowmere. One page each.</span>
        <button className="btn primary" onClick={() => window.print()}>
          Print
        </button>
        <button className="btn" onClick={() => window.close()}>
          Close
        </button>
      </div>
      {list.map((h) => (
        <HeroSheet key={h.id} h={h} />
      ))}
    </div>
  );
}
