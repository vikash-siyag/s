// Fullscreen + Focus mode + gesture blocking.
const root = document.documentElement;
export const canFullscreen = () => !!(root.requestFullscreen || root.webkitRequestFullscreen);
export const isFullscreen = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
export async function toggleFullscreen() {
  try {
    if (isFullscreen()) await (document.exitFullscreen || document.webkitExitFullscreen).call(document);
    else await (root.requestFullscreen || root.webkitRequestFullscreen).call(root);
  } catch { /* e.g. iOS Safari: use Focus mode instead */ }
}
export const isFocus = () => document.body.classList.contains('focus');
export function setFocus(on) { document.body.classList.toggle('focus', on); window.dispatchEvent(new Event('sb:focus')); }
export function lockGestures(on) {
  document.body.classList.toggle('lesson-mode', on);
  document.querySelector('meta[name=viewport]').content = 'width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no';
}
for (const t of ['gesturestart', 'gesturechange']) document.addEventListener(t, (e) => document.body.classList.contains('lesson-mode') && e.preventDefault());
document.addEventListener('touchmove', (e) => { if (e.touches.length > 1 && document.body.classList.contains('lesson-mode')) e.preventDefault(); }, { passive: false });
document.addEventListener('wheel', (e) => { if (e.ctrlKey && document.body.classList.contains('lesson-mode')) e.preventDefault(); }, { passive: false });
