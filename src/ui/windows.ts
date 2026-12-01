/**
 * Open the TV window: pictures, handouts and read-aloud text the DM sends it, and the
 * spoiler-free initiative board during a fight. For a TV or second monitor.
 */
export function openPlayerScreen(): void {
  window.open(`${location.pathname}#player`, 'augury-player', 'popup,width=1280,height=720');
}
