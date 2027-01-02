import '@fontsource-variable/nunito/wght.css';
import './styles.css';
import type { App, Mode, ViewName } from './App';
import { Achievements } from './systems/Achievements';
import { SoundManager } from './systems/SoundManager';
import { store } from './systems/Storage';
import { ClassicView } from './ui/ClassicView';
import { HudController } from './ui/HudController';

const root = document.getElementById('app')!, loader = document.getElementById('loader')!, bar = loader.querySelector<HTMLElement>('[role="progressbar"]')!, fill = bar.firstElementChild as HTMLElement, skip = loader.querySelector<HTMLAnchorElement>('a')!;
const mobile = matchMedia('(pointer: coarse)').matches || /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
const themeMeta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
let mode = store.get<Mode>('mode', 'day'), app: App | null = null, starting: Promise<void> | null = null, view: Exclude<ViewName, 'classic'> = location.hash === '#3d' ? 'house' : location.hash === '#fpp' ? 'fpp' : 'tpp';

const sound = new SoundManager();
const feats = new Achievements((id, index) => { hud.achieved(id); sound.chime(); app?.celebrate(index); });
const hud = new HudController(root, {
  theme: () => setMode(mode === 'day' ? 'night' : 'day'), mute: () => { sound.unlock(); sound.setMuted(!sound.muted); hud.setMuted(sound.muted); sound.click(); }, quality: () => app?.toggleQuality(), blur: () => app?.toggleBlur(), fps: () => app?.toggleFps(), view: v => go(v),
  teleport: r => app?.teleport(r), interact: () => app?.interact(), second: () => app?.second(), carry: () => app?.carry(), reset: () => app?.recover(), seat: () => app?.changeSeat(), horn: on => app?.honk(on), cat: () => { sound.unlock(); app?.callCat(); }, stand: () => app?.stand(), autoDoors: on => app?.setAutoDoors(on), modal: n => app?.onModal(n), resetAchievements: () => { feats.reset(); app?.resetTrophies(); }, played: () => feats.unlock('arcade'),
}, feats, sound, mobile);
const classic = new ClassicView(root, v => go(v), () => setMode(mode === 'day' ? 'night' : 'day'));

function setMode(m: Mode): void { mode = m; store.set('mode', m); document.documentElement.dataset.theme = m; if (themeMeta) themeMeta.content = m === 'night' ? '#171a3d' : '#fbf3e1'; hud.setTheme(m === 'night'); app?.setMode(m); }
const setHash = (h: string): void => { if (location.hash !== h) history.replaceState(null, '', h || location.pathname + location.search); };
/** Moves between the open 3D house, the third-person view and the 2D page. The address follows, so each view can be linked to. */
function go(v: ViewName): void {
  if (v === 'classic') { hud.close(); classic.show(); hud.el.inert = true; app?.setPaused('classic', true); setHash('#classic'); return; }
  const fromPage = classic.open; view = v; classic.hide(); hud.el.inert = false; setHash(v === 'tpp' ? '' : v === 'house' ? '#3d' : '#' + v); if (!app) { hud.setView(v); void startHouse(); return; } app.setView(v, fromPage); if (fromPage) app.setPaused('classic', false);
}

const progress = (f: number): void => { const p = Math.round(Math.min(1, f) * 100); fill.style.transform = `scaleX(${Math.max(.04, f)})`; bar.setAttribute('aria-valuenow', String(p)); };
/** The 3D code is only downloaded when the house is actually wanted. */
function startHouse(): Promise<void> {
  return starting ??= (async () => {
    loader.hidden = false; loader.classList.remove('done'); progress(.04);
    try {
      const { App } = await import('./App'); const a = new App(root, { hud, sound, feats, mode, mobile, toggleView: () => go(view === 'house' ? 'tpp' : view === 'tpp' ? 'fpp' : 'house') }); await a.load(progress); app = a; a.setMode(mode, true); if (view !== 'house') a.setView(view, true); document.documentElement.classList.add('ready'); loader.classList.add('done'); setTimeout(() => { loader.hidden = true; }, 520);
      a.start(); if (classic.open) a.setPaused('classic', true); (window as unknown as { house?: App }).house = a;
    } catch (e) { console.warn('The 3D house could not start, showing the 2D view instead.', e); loader.hidden = true; classic.standalone(); go('classic'); }
  })();
}

setMode(mode); hud.setMuted(sound.muted); skip.addEventListener('click', e => { e.preventDefault(); go('classic'); });
window.addEventListener('hashchange', () => { const h = location.hash; if (h === '#classic') go('classic'); else if (h === '#3d') go('house'); else if (h === '#fpp') go('fpp'); else if (!h || h === '#tpp') go('tpp'); });
window.addEventListener('pagehide', e => { if (!e.persisted) { app?.dispose(); sound.dispose(); } });
if (location.hash === '#classic') { loader.hidden = true; go('classic'); } else void startHouse();
