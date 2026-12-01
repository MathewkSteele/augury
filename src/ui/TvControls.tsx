import { useEffect, useState } from 'react';
import { addPicture, clearScreen, isShowing, listPictures, removePicture, showPicture, showText, useScreen, type Picture } from './screen';
import { openPlayerScreen } from './windows';

/** The button that sits on a piece of read-aloud text and sends it to the TV, or takes it off again. */
export function TvSend({ text, title = '', style = 'read' }: { text: string; title?: string; style?: 'read' | 'handout' }) {
  const shown = useScreen((s) => s.shown);
  const on = isShowing(shown, text);
  return (
    <button
      className={`btn small tv-send${on ? ' on' : ''}`}
      aria-pressed={on}
      title={on ? 'Take it off the TV' : 'Put these words up on the TV for the players to read along'}
      onClick={() => (on ? clearScreen() : showText(text, title, style))}
    >
      {on ? 'On the TV' : 'Show on the TV'}
    </button>
  );
}

function describe(s: ReturnType<typeof useScreen.getState>['shown']): string {
  if (!s) return '';
  if (s.kind === 'picture') return s.title ? `the picture “${s.title}”` : 'a picture';
  const words = s.text.split(/\s+/).slice(0, 8).join(' ');
  return s.title ? `“${s.title}”` : `“${words}${s.text.split(/\s+/).length > 8 ? '…' : ''}”`;
}

function Pictures({ current }: { current: string | null }) {
  const [pics, setPics] = useState<(Picture & { url: string })[]>([]);
  const [error, setError] = useState('');
  const [over, setOver] = useState(false);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let urls: string[] = [];
    let live = true;
    listPictures()
      .then((list) => {
        if (!live) return;
        const withUrls = list.map((p) => ({
          ...p,
          url: URL.createObjectURL(p.blob),
        }));
        urls = withUrls.map((p) => p.url);
        setPics(withUrls);
      })
      .catch(() => live && setError('This browser won’t store pictures. Is it in private mode?'));
    return () => {
      live = false;
      urls.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [tick]);

  const add = async (files: FileList | null) => {
    setError('');
    const list = [...(files ?? [])];
    let last: Picture | null = null;
    for (const f of list) {
      try {
        last = await addPicture(f, f.name);
      } catch (e) {
        setError(e instanceof Error ? e.message : 'That picture couldn’t be kept.');
      }
    }
    if (last) showPicture(last.id, '');
    setTick((t) => t + 1);
  };

  return (
    <>
      <label
        className={`tv-drop${over ? ' over' : ''}`}
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          void add(e.dataTransfer.files);
        }}
      >
        <input type="file" accept="image/*" multiple onChange={(e) => void add(e.target.files)} />
        Choose a picture, or drop one here. It goes straight up on the TV.
      </label>
      {error && (
        <p className="xchg-error" role="alert">
          {error}
        </p>
      )}
      {pics.length > 0 && (
        <div className="tv-pics" aria-label="Pictures you’ve shown before">
          {pics.map((p) => (
            <div key={p.id} className={`tv-pic${current === p.id ? ' on' : ''}`}>
              <button
                style={{
                  all: 'unset',
                  display: 'block',
                  width: '100%',
                  height: '100%',
                  cursor: 'pointer',
                }}
                title={current === p.id ? 'On the TV now. Click to take it off.' : `Show “${p.name}”`}
                onClick={() => (current === p.id ? clearScreen() : showPicture(p.id, ''))}
              >
                <img src={p.url} alt={p.name} />
              </button>
              <button
                className="tv-pic-x"
                aria-label={`Forget ${p.name}`}
                title="Forget this picture"
                onClick={() => {
                  if (current === p.id) clearScreen();
                  void removePicture(p.id).then(() => setTick((t) => t + 1));
                }}
              >
                ×
              </button>
            </div>
          ))}
        </div>
      )}
      <p className="hint" style={{ marginTop: 6 }}>
        Pictures stay in this browser, up to 40 of them, so you can show them again.
      </p>
    </>
  );
}

function Handout({ onDone }: { onDone: () => void }) {
  const [title, setTitle] = useState('');
  const [text, setText] = useState('');
  return (
    <form
      className="tv-handout"
      onSubmit={(e) => {
        e.preventDefault();
        showText(text, title, 'handout');
        onDone();
      }}
    >
      <input
        className="field"
        placeholder="A title, if it has one: A letter, The notice on the door"
        value={title}
        onChange={(e) => setTitle(e.target.value.slice(0, 80))}
      />
      <textarea
        className="field"
        rows={5}
        placeholder="What it says. A letter, a wanted poster, a page from a diary…"
        value={text}
        onChange={(e) => setText(e.target.value.slice(0, 3000))}
      />
      <div className="row" style={{ justifyContent: 'flex-end' }}>
        <button type="button" className="btn small ghost" onClick={onDone}>
          Cancel
        </button>
        <button className="btn small primary" disabled={!text.trim()}>
          Show it
        </button>
      </div>
    </form>
  );
}

/** What's on the TV, and the ways to put something there. */
export function TvPanel() {
  const shown = useScreen((s) => s.shown);
  const [open, setOpen] = useState<'pictures' | 'handout' | null>(null);
  return (
    <section className="panel tv-panel">
      <h2>On the TV</h2>
      <p className="tv-now">
        {shown ? (
          <>
            Showing <b>{describe(shown)}</b>
          </>
        ) : (
          'Nothing yet. A fight’s initiative order shows up there on its own.'
        )}
      </p>
      <div className="row">
        <button className="btn small" onClick={openPlayerScreen} title="Opens the TV window. Drag it onto the TV and double-click it.">
          Open the TV window
        </button>
        <button
          className={`btn small${open === 'pictures' ? ' on' : ''}`}
          aria-expanded={open === 'pictures'}
          onClick={() => setOpen(open === 'pictures' ? null : 'pictures')}
        >
          Pictures
        </button>
        <button
          className={`btn small${open === 'handout' ? ' on' : ''}`}
          aria-expanded={open === 'handout'}
          onClick={() => setOpen(open === 'handout' ? null : 'handout')}
        >
          A handout
        </button>
        {shown && (
          <button className="btn small ghost" onClick={clearScreen}>
            Clear it
          </button>
        )}
      </div>
      {open === 'pictures' && <Pictures current={shown?.kind === 'picture' ? shown.picture : null} />}
      {open === 'handout' && <Handout onDone={() => setOpen(null)} />}
    </section>
  );
}
