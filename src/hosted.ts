/**
 * True when Augury is running as a website (the copy on GitHub Pages) rather than on this
 * computer. A website has no helper behind it, so there's no Claude Code and no saving to files:
 * the campaign lives in the browser, and the story partner needs an API key.
 */
export function hosted(): boolean {
  return typeof location !== 'undefined' && !/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
}
