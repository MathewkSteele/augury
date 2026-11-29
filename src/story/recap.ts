import { inStory, isOpen } from './campaign';
import { plain } from './text';
import { ENTITY_KINDS, KIND_LABEL, type Campaign } from './types';

const sentence = (s: string): string => (/[.!?…"”')]$/.test(s) ? s : `${s}.`);

export interface Recap {
  session: number;
  /** what happened on screen, in order */
  happened: string[];
  /** promises, debts and questions still open as of that session */
  hanging: string[];
  /** what moved off screen; for the DM only */
  offscreen: string[];
}

/** The session to recap by default: the current one if anything is written in it, else the one before. */
export function recapSession(c: Campaign): number {
  return c.points.some((p) => p.session === c.session && inStory(p)) ? c.session : Math.max(1, c.session - 1);
}

export function recap(c: Campaign, session: number): Recap {
  const of = c.points.filter((p) => p.session === session && inStory(p));
  // An open loose end is listed once, under "still hanging", not also as something that happened.
  const onScreen = of.filter((p) => p.kind !== 'meanwhile' && !(p.kind === 'loose' && isOpen(p)));
  return {
    session,
    happened: onScreen.map((p) => sentence(plain(p.text, c))).filter((s) => s !== '.'),
    hanging: c.points.filter((p) => p.session <= session && p.kind === 'loose' && isOpen(p)).map((p) => sentence(plain(p.text, c))),
    offscreen: of.filter((p) => p.kind === 'meanwhile').map((p) => sentence(plain(p.text, c))),
  };
}

/** The recap as text to paste or read out. Off-screen notes are included only when asked for. */
export function recapText(r: Recap, withOffscreen: boolean): string {
  const lines = [`Last time, in session ${r.session}:`, ...r.happened.map((s) => `- ${s}`)];
  if (!r.happened.length) lines.push('- Nothing was written down.');
  if (r.hanging.length) lines.push('', 'Still hanging:', ...r.hanging.map((s) => `- ${s}`));
  if (withOffscreen && r.offscreen.length) lines.push('', 'Off screen (DM only):', ...r.offscreen.map((s) => `- ${s}`));
  return lines.join('\n');
}

/** The whole campaign as a Markdown document. It contains the DM's secrets. */
export function toMarkdown(c: Campaign): string {
  const out: string[] = [`# ${c.name}`, ''];
  if (c.threads.length) {
    out.push('## Threads', '');
    for (const t of c.threads) {
      const clock = t.clock ? ` (clock ${t.filled}/${t.clock}${t.strikes ? `: ${t.strikes}` : ''})` : '';
      out.push(`- **${t.title}**${t.open ? '' : ' (resolved)'}${clock}${t.truth ? `\n  - Truth: ${t.truth}` : ''}`);
    }
    out.push('');
  }
  for (const k of ENTITY_KINDS) {
    const of = c.entities.filter((e) => e.kind === k.id);
    if (!of.length) continue;
    out.push(`## ${k.plural}`, '');
    for (const e of of) {
      const bits = [e.blurb, e.wants && `Wants: ${e.wants}`, e.secret && `Secret: ${e.secret}`].filter(Boolean);
      const tags = [k.id === 'person' || k.id === 'faction' ? e.stance : '', e.gone ? 'out of the story' : ''].filter(Boolean).join(', ');
      out.push(`- **${e.name}**${tags ? ` (${tags})` : ''}${bits.length ? `\n${bits.map((b) => `  - ${b}`).join('\n')}` : ''}`);
    }
    out.push('');
  }
  const ideas = c.points.filter((p) => !inStory(p));
  if (ideas.length) {
    out.push('## Ideas, not yet part of the story', '', ...ideas.map((p) => `- ${sentence(plain(p.text, c))}`), '');
  }
  for (const s of c.sessions) {
    const of = c.points.filter((p) => p.session === s.n && inStory(p));
    if (!of.length) continue;
    const date = s.started ? ` (${new Date(s.started).toISOString().slice(0, 10)})` : '';
    out.push(`## Session ${s.n}${date}`, '');
    for (const p of of) {
      const state = p.kind === 'choice' || p.kind === 'loose' ? (p.settled ? ', settled' : ', open') : '';
      out.push(`- ${p.kind === 'beat' ? '' : `*${KIND_LABEL[p.kind]}${state}:* `}${sentence(plain(p.text, c))}`);
    }
    out.push('');
  }
  return out.join('\n').trimEnd() + '\n';
}
