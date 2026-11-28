/** Open the spoiler-free initiative board in its own window, for a TV or second monitor. */
export function openPlayerScreen(): void {
  window.open(`${location.pathname}#player`, 'augury-player', 'popup,width=1280,height=720');
}
