import { achievements, channels, links, profile } from '../data/portfolioData';
import type { AchievementId } from '../data/portfolioData';
import { ROOMS, ROOM_IDS } from '../world/layout';
import type { RoomId } from '../world/layout';
import type { ViewName } from '../App';
import type { Achievements } from '../systems/Achievements';
import type { SoundManager } from '../systems/SoundManager';
import { store } from '../systems/Storage';
import type { ArcadeGame, GameHost } from '../games/ArcadeGame';
import { icon } from './icons';
import type { IconName } from './icons';
import { aboutTabs, achievementList, contactList, esc, explorerTabs, picture, projectActions } from './content';

export type ModalName = 'tv' | 'projects' | 'about' | 'contact' | 'achievements' | 'arcade';
export type GameId = 'snake' | 'breaker';
/** Where the buttons at the bottom lead: the rooms, and the race track. */
export type Place = Exclude<RoomId, 'outside'> | 'track';
/** What the clock at the race track shows. */
export interface Clock { time: string; lap: string; last: string; best: string; speed: number; gear: string; cut: boolean }
export interface HudHandlers { theme(): void; mute(): void; quality(): void; view(v: ViewName): void; teleport(room: Place): void; interact(): void; /** the second button for the same object */ second(): void; /** back on the track */ reset(): void; /** on to the next seat */ seat(): void; /** the horn, pressed or let go */ horn(on: boolean): void; /** call the cat, or let it go */ cat(): void; stand(): void; autoDoors(on: boolean): void; modal(name: ModalName | null): void; resetAchievements(): void; played(id: GameId): void }

const GAMES: Record<GameId, { title: string; how: string; touch: string; load: () => Promise<{ create(h: GameHost): ArcadeGame }> }> = {
  snake: { title: 'Data Snake', how: 'Arrow keys or WASD to steer. Eat tokens quickly to build a combo. Edges wrap around.', touch: 'Swipe on the screen or use the arrows. Eat tokens quickly to build a combo.', load: () => import('../games/ArcadeSnake') },
  breaker: { title: 'Neural Breaker', how: 'Move with the mouse or arrow keys. Space launches the ball. Clear every neuron.', touch: 'Drag to move, lift to launch the ball. Clear every neuron.', load: () => import('../games/NeuralBreaker') },
};
const ROOM_ICON: Record<Exclude<RoomId, 'outside'>, [IconName, string]> = { living: ['sofa', 'Living'], projects: ['code', 'Projects'], achievements: ['trophy', 'Achievements'], gaming: ['gamepad', 'Gaming'], garage: ['garage', 'Garage'] };

/** The switch between the three views, shared by the house and the 2D page. */
export const viewSwitch = (now: ViewName): string => `<div class="views" role="group" aria-label="Choose a view">${([['house', 'house', '3D', 'Open 3D house, seen from above'], ['tpp', 'person', 'TPP', 'Third-person view, walk behind the character'], ['fpp', 'eye', 'FPP', 'First-person view, through his eyes'], ['classic', 'page', '2D', 'Plain 2D page']] as [ViewName, IconName, string, string][]).map(([v, ic, l, t]) => `<button type="button" data-view="${v}" aria-pressed="${v === now}" title="${t}" aria-label="${l} view: ${t}">${icon[ic]}<span>${l}<i> View</i></span></button>`).join('')}</div>`;
const HINT = {
  house: ['<kbd>WASD</kbd> / Click floor to move · <kbd>Shift</kbd> to run · <kbd>Space</kbd> to jump · <kbd>E</kbd> to interact', 'Tap the floor or use the stick to walk. Tap things to use them.'],
  tpp: ['Click to look around with the mouse · <kbd>WASD</kbd> to walk · <kbd>Space</kbd> to jump · <kbd>E</kbd> to interact', 'Left thumb walks, right thumb looks around. Tap things to use them.'],
  locked: ['<kbd>WASD</kbd> to walk · <kbd>Shift</kbd> to run · <kbd>Space</kbd> to jump · <kbd>E</kbd> to interact · <kbd>Esc</kbd> to free the mouse', ''],
  rideHouse: ['<kbd>W</kbd> gas · <kbd>S</kbd> brake and reverse · <kbd>A</kbd> <kbd>D</kbd> steer · <kbd>Shift</kbd> for speed · or click where to ride · <kbd>H</kbd> horn · <kbd>E</kbd> to get off', 'Point the stick where you want to ride. Push it all the way for speed.'],
  driveHouse: ['<kbd>W</kbd> gas · <kbd>S</kbd> brake and reverse · <kbd>A</kbd> <kbd>D</kbd> steer · <kbd>Shift</kbd> full power · <kbd>Space</kbd> handbrake · <kbd>H</kbd> horn · <kbd>E</kbd> to get out', 'Point the stick where you want to drive. Push it all the way for full power.'],
  driveTpp: ['<kbd>W</kbd> gas · <kbd>S</kbd> brake and reverse · <kbd>A</kbd> <kbd>D</kbd> steer · <kbd>Shift</kbd> full power · <kbd>Space</kbd> handbrake · <kbd>H</kbd> horn · <kbd>E</kbd> to get out', 'Stick up for gas, all the way for full power, sideways to steer.'],
  fpp: ['Click to look around with the mouse · <kbd>WASD</kbd> to walk · <kbd>Space</kbd> to jump · <kbd>E</kbd> to interact', 'Left thumb walks, right thumb looks around. Tap things to use them.'],
  rideTpp: ['<kbd>W</kbd> gas · <kbd>S</kbd> brake and reverse · <kbd>A</kbd> <kbd>D</kbd> steer · <kbd>Shift</kbd> for speed · <kbd>H</kbd> horn · <kbd>E</kbd> to get off', 'Stick up for gas, sideways to steer, down to reverse.'],
};

/** Everything drawn on top of the house: name badge, tools, room bar, toasts and the windows. */
export class HudController {
  readonly el: HTMLElement; readonly world: HTMLElement; readonly stick: HTMLElement; /** where a thumb brings up the stick */ readonly zone: HTMLElement; /** the big round button */ readonly pad: HTMLElement; current: ModalName | null = null;
  private readonly $ = <T extends HTMLElement>(s: string): T => this.el.querySelector<T>(s)!;
  private readonly dialog: HTMLDialogElement; private readonly body: HTMLElement; private readonly title: HTMLElement; private readonly toasts: HTMLElement;
  private game: ArcadeGame | null = null; private channel = 0; private tvTimer = 0; private cleanup: (() => void) | null = null; private hintTimer = 0;

  constructor(parent: HTMLElement, private readonly on: HudHandlers, private readonly feats: Achievements, private readonly sound: SoundManager, private touch: boolean) {
    const el = this.el = document.createElement('div'); el.className = 'hud' + (touch ? ' is-touch' : '');
    const tool = (id: string, ic: string, label: string, word: string, extra = '', cls = '') => `<button class="tool ${cls}" type="button" data-tool="${id}" aria-label="${label}" title="${label}">${ic}<span class="word">${word}</span>${extra}</button>`, rooms = ROOM_IDS.map(id => `<button type="button" data-room="${id}" aria-label="Go to the ${ROOMS[id].name}">${icon[ROOM_ICON[id][0]]}<span>${ROOM_ICON[id][1]}</span></button>`).join('') + `<button type="button" data-room="track" aria-label="Go to the race track and the cars">${icon.flag}<span>Race</span></button>`;
    el.innerHTML = `<div class="world"></div><div class="zone"><div class="stick"><i></i></div></div>
      <header class="top"><div class="badge"><strong>${profile.name}</strong><span class="where" aria-live="polite">Living Room</span></div>
        <div class="tools"><div class="menu" id="house-menu"><div class="menu-rooms" role="group" aria-label="Go to a room">${rooms}</div><div class="tool-row">${tool('theme', icon.moon, 'Switch to night', 'Night')}${tool('mute', icon.sound, 'Mute sound', 'Sound on')}${tool('quality', icon.gauge, 'Graphics quality', 'Quality', '<small>High</small>')}${tool('feats', icon.trophy, 'House achievements', 'Trophies', `<small>0/${feats.total}</small>`)}${tool('cat', icon.paw, 'Call the cat', 'Call the cat')}${tool('stick', icon.stick, 'Thumbstick', 'Thumbstick', '', 'touch-only')}${tool('full', icon.full, 'Full screen', 'Full screen', '', 'touch-only')}</div></div>${viewSwitch('house')}<button class="tool menu-btn" type="button" data-tool="menu" aria-expanded="false" aria-controls="house-menu" aria-label="Menu">${icon.menu}</button></div></header>
      <button class="scrim" type="button" tabindex="-1" aria-hidden="true"></button><div class="race" hidden><div class="r-speed"><b data-r="speed">0</b><span>km/h <em data-r="gear">1</em></span></div><div class="r-time"><b data-r="time"></b><span data-r="lap"></span></div><dl><div><dt>Last</dt><dd data-r="last"></dd></div><div><dt>Best</dt><dd data-r="best"></dd></div></dl></div><div class="lights" hidden aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div><p class="call" role="status"></p><div class="acts"></div><button class="pad" type="button" aria-label="Jump">${icon.jump}<span>Jump</span></button>
      <footer class="bottom"><p class="hint">${HINT.house[touch ? 1 : 0]}</p><nav class="rooms" aria-label="Go to a room">${rooms}</nav></footer><i class="dot" aria-hidden="true"></i>
      <div class="toasts" role="status" aria-live="polite"></div>`;
    parent.append(el); this.world = this.$('.world'); this.stick = this.$('.stick'); this.zone = this.$('.zone'); this.pad = this.$('.pad'); this.toasts = this.$('.toasts');
    this.dialog = document.createElement('dialog'); this.dialog.className = 'modal'; this.dialog.setAttribute('aria-labelledby', 'modal-title'); this.dialog.innerHTML = `<header><h2 id="modal-title"></h2><button class="tool" type="button" data-close aria-label="Close">${icon.close}</button></header><div class="modal-body"></div>`; parent.append(this.dialog); this.body = this.dialog.querySelector('.modal-body')!; this.title = this.dialog.querySelector('h2')!;
    this.dialog.addEventListener('close', () => this.closed()); this.dialog.addEventListener('click', e => { if (e.target === this.dialog) this.close(); }); this.dialog.querySelector('[data-close]')!.addEventListener('click', () => this.close());
    this.dialog.addEventListener('keydown', e => { if (this.current !== 'arcade' && e.target === this.dialog && e.key === ' ') e.preventDefault(); });
    el.addEventListener('click', e => { const t = (e.target as HTMLElement).closest<HTMLElement>('[data-tool],[data-room],[data-view]'); if ((e.target as HTMLElement).closest('.scrim')) { this.menu(false); return; } if (!t) return; if (t.dataset.view) { this.menu(false); on.view(t.dataset.view as ViewName); t.blur(); return; } if (t.dataset.room) { this.menu(false); on.teleport(t.dataset.room as Place); t.blur(); return; } switch (t.dataset.tool) { case 'theme': on.theme(); break; case 'mute': on.mute(); break; case 'quality': on.quality(); break; case 'feats': this.menu(false); this.openAchievements(); break; case 'stick': this.toggleStick(); break; case 'cat': this.menu(false); on.cat(); break; case 'menu': this.menu(!el.classList.contains('menu-open')); break; case 'full': this.menu(false); this.fullScreen(); break; } if (e.detail) t.blur(); });
    parent.addEventListener('click', e => { const c = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-copy]'); if (c) void this.copy(c); }); this.toggleStick(store.get('stick', true), false); this.count();
    const full = this.$('[data-tool="full"]'); full.hidden = !document.fullscreenEnabled; document.addEventListener('fullscreenchange', () => { const on = !!document.fullscreenElement; full.querySelector('.ic')!.outerHTML = on ? icon.shrink : icon.full; full.querySelector('.word')!.textContent = on ? 'Leave full screen' : 'Full screen'; full.setAttribute('aria-label', on ? 'Leave full screen' : 'Full screen'); });
    el.addEventListener('keydown', e => { if (e.key === 'Escape' && el.classList.contains('menu-open')) { e.stopPropagation(); this.menu(false); this.$('.menu-btn').focus(); } });
  }
  private async copy(b: HTMLButtonElement): Promise<void> { let ok = true; try { await navigator.clipboard.writeText(b.dataset.copy!); } catch { ok = false; } b.innerHTML = ok ? icon.check : icon.copy; if (ok) { this.sound.click(); setTimeout(() => { b.innerHTML = icon.copy; }, 1600); } this.toast(ok ? 'Email address copied' : b.dataset.copy!, ok ? icon.check : icon.mail); }
  private toggleStick(on = this.el.classList.contains('no-stick'), save = true): void { this.el.classList.toggle('no-stick', !on); const b = this.$('[data-tool="stick"]'); b.setAttribute('aria-pressed', String(on)); b.title = on ? 'Hide thumbstick' : 'Show thumbstick'; b.setAttribute('aria-label', b.title); b.querySelector('.word')!.textContent = on ? 'Stick on' : 'Stick off'; if (save) store.set('stick', on); }
  /** The menu that holds the rooms and settings on small screens. */
  private menu(on: boolean): void { this.el.classList.toggle('menu-open', on); const b = this.$('.menu-btn'); b.setAttribute('aria-expanded', String(on)); b.innerHTML = on ? icon.close : icon.menu; if (on) this.sound.click(); }
  private fullScreen(): void { if (document.fullscreenElement) void document.exitFullscreen(); else void document.documentElement.requestFullscreen({ navigationUI: 'hide' }).catch(() => this.toast('Full screen is not available here', icon.full)); }
  /** A finger has touched the screen: bring out the thumb controls, also on laptops with a touch screen. */
  setTouch(): void { if (this.touch) return; this.touch = true; this.el.classList.add('is-touch'); this.showHint(); }

  /* ---------- state shown in the corners ---------- */
  setRoom(id: RoomId | 'track', name: string): void { const w = this.$('.where'); if (w.textContent !== name) w.textContent = name; this.el.querySelectorAll<HTMLElement>('[data-room]').forEach(b => b.dataset.room === id ? b.setAttribute('aria-current', 'location') : b.removeAttribute('aria-current')); }
  setTheme(night: boolean): void { const b = this.$('[data-tool="theme"]'); b.innerHTML = `${night ? icon.sun : icon.moon}<span class="word">${night ? 'Day' : 'Night'}</span>`; b.title = night ? 'Switch to day' : 'Switch to night'; b.setAttribute('aria-label', b.title); }
  setMuted(m: boolean): void { const b = this.$('[data-tool="mute"]'); b.innerHTML = `${m ? icon.mute : icon.sound}<span class="word">${m ? 'Sound off' : 'Sound on'}</span>`; b.title = m ? 'Turn sound on' : 'Mute sound'; b.setAttribute('aria-label', b.title); }
  /** The paw button: calls the cat, or sends it off again. */
  setCat(on: boolean): void { const b = this.$('[data-tool="cat"]'); b.setAttribute('aria-pressed', String(on)); b.title = on ? 'Tell the cat to stay (C)' : 'Call the cat (C)'; b.setAttribute('aria-label', on ? 'Tell the cat to stay' : 'Call the cat'); b.querySelector('.word')!.textContent = on ? 'Cat follows' : 'Call the cat'; }
  setQuality(high: boolean): void { const b = this.$('[data-tool="quality"]'); b.querySelector('small')!.textContent = high ? 'High' : 'Low'; b.setAttribute('aria-label', `Graphics quality: ${high ? 'high' : 'low'}`); }
  count(): void { this.$('[data-tool="feats"] small').textContent = `${this.feats.count}/${this.feats.total}`; }
  /** Large buttons for whatever can be done right now (always shown when seated, and on touch screens). */
  setActions(list: { id: 'interact' | 'second' | 'stand' | 'reset' | 'seat' | 'horn'; label: string; key?: string }[]): void { const box = this.$('.acts'), sig = list.map(a => a.id + a.label).join('|'); if (box.dataset.sig === sig) return; box.dataset.sig = sig; box.innerHTML = list.map(a => `<button class="btn ${a.id === 'interact' ? 'primary' : ''}" type="button" data-act="${a.id}">${a.key ? `<kbd>${a.key}</kbd>` : a.id === 'stand' ? icon.stand : a.id === 'reset' ? icon.reset : a.id === 'seat' ? icon.seat : a.id === 'horn' ? icon.horn : a.id === 'second' ? list.some(q => q.id === 'stand') ? icon.flag : icon.heart : icon.hand}<span>${esc(a.label)}</span></button>`).join(''); box.querySelectorAll<HTMLElement>('[data-act]').forEach(b => { if (b.dataset.act === 'horn') { b.addEventListener('pointerdown', e => { e.preventDefault(); this.on.horn(true); const off = () => { this.on.horn(false); removeEventListener('pointerup', off); removeEventListener('pointercancel', off); }; addEventListener('pointerup', off); addEventListener('pointercancel', off); }); b.addEventListener('contextmenu', e => e.preventDefault()); b.addEventListener('click', e => { if (e.detail) return; this.on.horn(true); setTimeout(() => this.on.horn(false), 350); }); return; } b.addEventListener('click', e => { if (e.detail) b.blur(); if (b.dataset.act === 'stand') this.on.stand(); else if (b.dataset.act === 'reset') this.on.reset(); else if (b.dataset.act === 'seat') this.on.seat(); else if (b.dataset.act === 'second') this.on.second(); else this.on.interact(); }); }); }
  /** Shows a button as held down, also when it is a key that holds it. */
  press(id: string, on: boolean): void { this.el.querySelector(`[data-act=${id}]`)?.classList.toggle('held', on); }
  fadeHint(): void { this.$('.hint').classList.add('seen'); }
  /** Marks the current view, and shows the controls that go with it. */
  setView(v: Exclude<ViewName, 'classic'>): void { this.el.classList.toggle('is-tpp', v !== 'house'); this.el.classList.toggle('is-fpp', v === 'fpp'); this.el.querySelectorAll<HTMLElement>('[data-view]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.view === v))); this.showHint(); }
  /** The browser has handed over the mouse, or taken it back. */
  setLocked(on: boolean): void { this.el.classList.toggle('is-locked', on); this.showHint(); }
  /** On the motorbike the big button brakes instead of jumping. */
  setRiding(on: boolean, car = false): void { if (this.el.classList.contains('is-riding') === on && this.el.classList.contains('is-driving') === car) return; this.el.classList.toggle('is-driving', car); this.el.classList.toggle('is-riding', on); this.pad.innerHTML = on ? `${icon.brake}<span>Brake</span>` : `${icon.jump}<span>Jump</span>`; this.pad.setAttribute('aria-label', on ? 'Brake' : 'Jump'); this.showHint(); }
  private showHint(): void { const c = this.el.classList, tpp = c.contains('is-tpp'), k: keyof typeof HINT = c.contains('is-driving') ? tpp ? 'driveTpp' : 'driveHouse' : c.contains('is-riding') ? tpp ? 'rideTpp' : 'rideHouse' : c.contains('is-locked') ? 'locked' : c.contains('is-fpp') ? 'fpp' : tpp ? 'tpp' : 'house', h = this.$('.hint'), t = HINT[k][this.touch ? 1 : 0]; if (t) h.innerHTML = t; h.classList.remove('seen'); clearTimeout(this.hintTimer); this.hintTimer = window.setTimeout(() => { if (k !== 'house' || this.touch) h.classList.add('seen'); }, this.touch ? 6500 : 9000); }

  /** The clock, the speed and the lap times at the race track. Null puts them away. */
  race(c: Clock | null): void {
    const box = this.$('.race'); if (box.hidden === !!c) { box.hidden = !c; this.el.classList.toggle('is-racing', !!c); if (!c) this.lights(-1); } if (!c) return; const R = this.raceEls ??= Object.fromEntries([...box.querySelectorAll<HTMLElement>('[data-r]')].map(e => [e.dataset.r!, e])); for (const k of ['time', 'lap', 'last', 'best', 'speed', 'gear'] as const) { const t = String(c[k]); if (R[k].textContent !== t) R[k].textContent = t; } box.classList.toggle('cut', c.cut);
  }
  private raceEls: Record<string, HTMLElement> | null = null; private callTimer = 0;
  /** The start lights: how many burn, or -1 for none at all. */
  lights(n: number): void { const l = this.$('.lights'); l.hidden = n < 0; [...l.children].forEach((e, i) => e.classList.toggle('on', i < n)); }
  /** A few words in the middle of the screen. */
  call(text: string, seconds: number): void { const c = this.$('.call'); c.textContent = text; c.classList.remove('on'); void c.offsetWidth; c.classList.add('on'); clearTimeout(this.callTimer); this.callTimer = window.setTimeout(() => c.classList.remove('on'), seconds * 1000); }

  toast(text: string, ic: string = icon.check, title = ''): void { const t = document.createElement('div'); t.className = 'toast' + (title ? ' feat' : ''); t.innerHTML = `<i>${ic}</i><div>${title ? `<small>${title}</small>` : ''}<strong>${esc(text)}</strong></div>`; this.toasts.append(t); while (this.toasts.children.length > 3) this.toasts.firstElementChild!.remove(); setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 350); }, title ? 4600 : 2600); }
  achieved(id: AchievementId): void { const a = achievements.find(q => q.id === id)!; this.count(); this.toast(a.title, icon.trophy, 'Achievement unlocked'); }

  /* ---------- windows ---------- */
  private show(name: ModalName, title: string, html: string): void {
    this.clean(); const first = !this.current; this.current = name; this.dialog.dataset.kind = name; this.title.textContent = title; this.body.innerHTML = html; this.body.scrollTop = 0;
    if (!this.dialog.open) { if (this.dialog.showModal) this.dialog.showModal(); else this.dialog.setAttribute('open', ''); } if (first) { this.sound.click(); this.on.modal(name); }
  }
  close(): void { if (!this.current) return; if (this.dialog.open && typeof this.dialog.close === 'function') this.dialog.close(); else { this.dialog.removeAttribute('open'); this.closed(); } }
  private closed(): void { if (!this.current) return; this.clean(); this.current = null; this.body.innerHTML = ''; this.sound.close(); this.on.modal(null); }
  private clean(): void { clearInterval(this.tvTimer); this.tvTimer = 0; this.cleanup?.(); this.cleanup = null; this.game?.dispose(); this.game = null; }

  private tabs(name: ModalName, title: string, list: { id: string; label: string; html: () => string }[], start: string, note = ''): void {
    this.show(name, title, `<div class="tabs"><div role="tablist" aria-label="${title}">${list.map(t => `<button role="tab" type="button" id="tab-${t.id}" data-tab="${t.id}" aria-controls="tab-panel">${esc(t.label)}</button>`).join('')}</div><div role="tabpanel" id="tab-panel" tabindex="0"></div></div>${note}`);
    const panel = this.body.querySelector<HTMLElement>('[role="tabpanel"]')!, btns = [...this.body.querySelectorAll<HTMLButtonElement>('[role="tab"]')], pick = (id: string, focus = false) => { btns.forEach(b => { const on = b.dataset.tab === id; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; if (on) { b.scrollIntoView({ block: 'nearest', inline: 'nearest' }); if (focus) b.focus(); } }); panel.setAttribute('aria-labelledby', 'tab-' + id); panel.innerHTML = list.find(t => t.id === id)!.html(); panel.scrollTop = 0; this.body.scrollTop = 0; };
    btns.forEach((b, i) => { b.addEventListener('click', () => { pick(b.dataset.tab!); this.sound.click(); }); b.addEventListener('keydown', e => { const d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0; if (d) { e.preventDefault(); pick(btns[(i + d + btns.length) % btns.length].dataset.tab!, true); } }); }); pick(list.some(t => t.id === start) ? start : list[0].id, true);
  }
  openProjects(id = explorerTabs[0].id): void { this.tabs('projects', 'Projects Explorer', explorerTabs, id); }
  openAbout(id = 'about'): void { this.tabs('about', profile.name, aboutTabs, id); }
  openContact(): void { this.show('contact', 'Contact', `<div class="stack"><p class="lead">Building something with AI, or just want to say hello? Every message gets read.</p>${contactList()}</div>`); }
  openAchievements(): void { this.show('achievements', 'House achievements', `<div class="stack"><p class="note">${this.feats.count} of ${this.feats.total} found. Each one lights a golden trophy in the Achievement Gallery.</p>${achievementList(id => this.feats.has(id))}<div class="settings"><label class="switch"><input type="checkbox" ${store.get('autoDoors', true) ? 'checked' : ''} data-auto><span>Open doors automatically when I walk up to them</span></label>${this.feats.count ? `<button class="btn" type="button" data-reset>${icon.reset}<span>Start over</span></button>` : ''}</div></div>`);
    this.body.querySelector<HTMLInputElement>('[data-auto]')!.addEventListener('change', e => this.on.autoDoors((e.target as HTMLInputElement).checked)); this.body.querySelector('[data-reset]')?.addEventListener('click', () => { this.on.resetAchievements(); this.count(); this.openAchievements(); }); }

  openTv(start = this.channel): void {
    this.show('tv', 'Smart TV', `<div class="tv"><div class="tv-screen"></div><div class="tv-info"></div></div><div class="tv-remote"><button class="tool" type="button" data-ch="-1" aria-label="Previous channel">${icon.left}</button><ol>${channels.map((c, i) => `<li><button type="button" data-go="${i}">CH ${c.ch}<span>${esc(c.title)}</span></button></li>`).join('')}</ol><button class="tool" type="button" data-ch="1" aria-label="Next channel">${icon.right}</button><button class="tool" type="button" data-auto></button></div>`);
    const screen = this.body.querySelector('.tv-screen')!, info = this.body.querySelector('.tv-info')!, auto = this.body.querySelector<HTMLElement>('[data-auto]')!; let playing = !matchMedia('(prefers-reduced-motion: reduce)').matches, left = 9;
    const tune = (i: number) => { this.channel = (i + channels.length) % channels.length; left = 9; const c = channels[this.channel]; screen.innerHTML = `${picture(c.image, c.title, 1024, 1024, true)}<b>CH ${c.ch}</b>`; info.innerHTML = `<h3>${esc(c.title)}</h3><p class="meta">${esc(c.line)}</p><p>${esc(c.text)}</p>${projectActions(c)}`; this.body.querySelectorAll<HTMLElement>('[data-go]').forEach((b, k) => b.setAttribute('aria-pressed', String(k === this.channel))); };
    const label = () => { auto.innerHTML = playing ? icon.pause : icon.play; auto.setAttribute('aria-label', playing ? 'Stop changing channels' : 'Change channels automatically'); }; label(); tune(start);
    this.body.querySelectorAll<HTMLElement>('[data-ch]').forEach(b => b.addEventListener('click', () => { this.sound.click(); tune(this.channel + Number(b.dataset.ch)); })); this.body.querySelectorAll<HTMLElement>('[data-go]').forEach(b => b.addEventListener('click', () => { this.sound.click(); tune(Number(b.dataset.go)); })); auto.addEventListener('click', () => { playing = !playing; label(); });
    const keys = (e: KeyboardEvent) => { if (e.key === 'ArrowRight') tune(this.channel + 1); else if (e.key === 'ArrowLeft') tune(this.channel - 1); }; this.dialog.addEventListener('keydown', keys); this.cleanup = () => this.dialog.removeEventListener('keydown', keys);
    this.tvTimer = window.setInterval(() => { if (playing && !document.hidden && !info.matches(':hover,:focus-within') && --left <= 0) tune(this.channel + 1); }, 1000);
  }

  async openArcade(id: GameId): Promise<void> {
    const g = GAMES[id], touch = matchMedia('(pointer: coarse)').matches, key = 'best-' + id, best = store.get(key, 0);
    this.show('arcade', g.title, `<div class="arcade"><div class="score"><span>Score <b data-score>0</b></span><span>Best <b data-best>${best}</b></span><button class="tool" type="button" data-pause aria-label="Pause" disabled>${icon.pause}</button></div><div class="cabinet"><canvas width="720" height="480" aria-label="${g.title} game"></canvas><div class="overlay"><h3>${g.title}</h3><p>${touch ? g.touch : g.how}</p><button class="btn primary" type="button" data-play disabled>${icon.play}<span>Loading</span></button></div></div>${touch && id === 'snake' ? `<div class="dpad">${(['Up', 'Left', 'Down', 'Right'] as const).map(d => `<button class="tool" type="button" data-pad="Arrow${d}" aria-label="${d}">${icon[d.toLowerCase() as 'up']}</button>`).join('')}</div>` : ''}</div>`);
    const q = <T extends HTMLElement>(s: string) => this.body.querySelector<T>(s)!, canvas = q<HTMLCanvasElement>('canvas'), over = q('.overlay'), play = q<HTMLButtonElement>('[data-play]'), pause = q<HTMLButtonElement>('[data-pause]'); let mod;
    try { mod = await g.load(); } catch { if (this.current === 'arcade') { over.querySelector('p')!.textContent = 'The game could not be loaded. Check your connection, then close this window and try again.'; play.remove(); } return; }
    if (this.current !== 'arcade' || !canvas.isConnected) return;
    const panel = (h: string, p: string, b: string) => { over.hidden = false; over.querySelector('h3')!.textContent = h; over.querySelector('p')!.textContent = p; play.querySelector('span')!.textContent = b; pause.disabled = true; play.focus(); };
    const game = this.game = mod.create({ canvas, best, score: (s, b) => { q('[data-score]').textContent = String(s); q('[data-best]').textContent = String(b); if (b > store.get(key, 0)) store.set(key, b); }, over: (s, rec) => panel(rec ? 'New high score' : 'Game over', `You scored ${s}.`, 'Play again'), blip: (f, l, v) => this.sound.blip(f, l, v), buzz: () => this.sound.buzz() });
    const go = () => { if (game.state === 'pause') game.pause(false); else { game.start(); this.on.played(id); } over.hidden = true; pause.disabled = false; canvas.focus?.(); (document.activeElement as HTMLElement | null)?.blur?.(); }, hold = () => { if (game.state === 'play') { game.pause(true); panel('Paused', touch ? g.touch : g.how, 'Resume'); } };
    play.disabled = false; play.querySelector('span')!.textContent = 'Play'; play.focus(); play.addEventListener('click', go); pause.addEventListener('click', hold);
    const at = (e: PointerEvent): [number, number] => { const r = canvas.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * game.W, (e.clientY - r.top) / r.height * game.H]; }; canvas.addEventListener('pointerdown', e => { canvas.setPointerCapture(e.pointerId); game.pointer('down', ...at(e)); }); canvas.addEventListener('pointermove', e => game.pointer('move', ...at(e))); canvas.addEventListener('pointerup', e => game.pointer('up', ...at(e)));
    this.body.querySelectorAll<HTMLElement>('[data-pad]').forEach(b => b.addEventListener('pointerdown', e => { e.preventDefault(); game.key(b.dataset.pad!, true); }));
    const down = (e: KeyboardEvent) => { if (e.code === 'KeyP') { if (game.state === 'play') hold(); else if (game.state === 'pause') go(); return; } if (game.state === 'play' && game.key(e.code, true)) e.preventDefault(); }, up = (e: KeyboardEvent) => { game.key(e.code, false); }, hide = () => { if (document.hidden) hold(); };
    window.addEventListener('keydown', down); window.addEventListener('keyup', up); document.addEventListener('visibilitychange', hide); this.cleanup = () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); document.removeEventListener('visibilitychange', hide); };
  }
  link(id: keyof typeof links): string { return links[id].url; }
  dispose(): void { this.clean(); this.el.remove(); this.dialog.remove(); }
}
