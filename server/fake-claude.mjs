// A stand-in for the `claude` command, for tests. It speaks just enough of Claude Code's
// stream-json to exercise the bridge: it answers --version and `auth status`, and for a
// question it echoes back what it was given so a test can check it.
import { readFileSync, writeFileSync } from 'node:fs';

const args = process.argv.slice(2);
const out = (o) => process.stdout.write(JSON.stringify(o) + '\n');

if (args.includes('--version')) {
  console.log('9.9.9 (Fake Claude Code)');
  process.exit(0);
}
if (args[0] === 'auth' && args[1] === 'status') {
  console.log(JSON.stringify({ loggedIn: process.env.FAKE_LOGGED_OUT !== '1', subscriptionType: 'max', email: 'private@example.com' }));
  process.exit(0);
}

if (process.env.AUGURY_FAKE_PIDFILE) writeFileSync(process.env.AUGURY_FAKE_PIDFILE, String(process.pid));
const stdin = readFileSync(0, 'utf8');
const at = (flag) => args[args.indexOf(flag) + 1];

out({ type: 'system', subtype: 'init', model: at('--model') });
out({ type: 'system', subtype: 'status', status: 'requesting' });

if (stdin.includes('FAIL-LOGIN')) {
  out({ type: 'result', subtype: 'success', is_error: true, result: 'Not logged in · Please run /login' });
  process.exit(0);
}
if (stdin.includes('FAIL-LIMIT')) {
  out({ type: 'result', subtype: 'success', is_error: true, result: "You've hit your usage limit. It resets at 9pm." });
  process.exit(0);
}
if (stdin.includes('CRASH')) {
  process.stderr.write('something went badly wrong inside\n');
  process.exit(3);
}
if (stdin.includes('SLOW')) {
  setInterval(() => {}, 1000);
} else {
  const echo = {
    args,
    stdin,
    hasApiKey: 'ANTHROPIC_API_KEY' in process.env || 'ANTHROPIC_AUTH_TOKEN' in process.env,
    cwd: process.cwd(),
  };
  const text = JSON.stringify(echo);
  const half = Math.floor(text.length / 2);
  for (const piece of [text.slice(0, half), text.slice(half)]) {
    out({ type: 'stream_event', event: { type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: piece } } });
  }
  out({
    type: 'result',
    subtype: 'success',
    is_error: false,
    result: text,
    stop_reason: 'end_turn',
    usage: { input_tokens: 11, output_tokens: 22, cache_read_input_tokens: 33, cache_creation_input_tokens: 44 },
  });
  process.exit(0);
}
