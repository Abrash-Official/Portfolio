import type { ViewName } from '../App';
import { icon } from './icons';
import type { IconName } from './icons';

const VIEWS: [ViewName, IconName, string, string][] = [['house', 'house', '3D', 'The open house'], ['tpp', 'person', 'TPP', 'Walk behind him'], ['fpp', 'eye', 'FPP', 'Through his eyes'], ['classic', 'page', '2D', 'Plain page']];
const face = (v: ViewName): string => { const [, ic, l] = VIEWS.find(q => q[0] === v)!; return `${icon[ic]}<span>${l}</span>${icon.down}`; };

/** One button that says which view is on, and drops down the other ones. The house and the 2D page share it. */
export const viewSwitch = (now: ViewName): string => `<div class="views"><button class="tool view-btn" type="button" aria-haspopup="menu" aria-expanded="false" title="Change the view (V)">${face(now)}</button><div class="view-list" role="menu" aria-label="Choose a view" hidden>${VIEWS.map(([v, ic, l, t]) => `<button type="button" role="menuitemradio" tabindex="-1" data-view="${v}" aria-checked="${v === now}">${icon[ic]}<b>${l}</b><span>${t}</span></button>`).join('')}</div></div>`;

/** Shows which view is on. */
export function markView(root: HTMLElement, v: ViewName): void {
  const b = root.querySelector<HTMLElement>('.view-btn')!; if (b.dataset.now === v) return; b.dataset.now = v; b.innerHTML = face(v); b.setAttribute('aria-label', `View: ${VIEWS.find(q => q[0] === v)!.slice(2).join(', ')}. Change it`); root.querySelectorAll<HTMLElement>('[data-view]').forEach(q => q.setAttribute('aria-checked', String(q.dataset.view === v)));
}
/** Opening, closing, arrow keys, and a click anywhere else. */
export function bindViews(root: HTMLElement, onView: (v: ViewName) => void, now: ViewName, opened?: () => void): void {
  const box = root.querySelector<HTMLElement>('.views')!, b = box.querySelector<HTMLButtonElement>('.view-btn')!, list = box.querySelector<HTMLElement>('.view-list')!, items = [...list.querySelectorAll<HTMLButtonElement>('button')];
  const away = (e: Event): void => { if (!box.contains(e.target as Node)) open(false); };
  const open = (on: boolean, focus = false): void => { if (list.hidden !== on) return; list.hidden = !on; b.setAttribute('aria-expanded', String(on)); if (on) { opened?.(); addEventListener('pointerdown', away, true); if (focus) (items.find(i => i.getAttribute('aria-checked') === 'true') ?? items[0]).focus(); } else removeEventListener('pointerdown', away, true); };
  b.addEventListener('click', e => { open(list.hidden, !e.detail); if (e.detail) b.blur(); });
  list.addEventListener('click', e => { const q = (e.target as HTMLElement).closest<HTMLElement>('[data-view]'); if (!q) return; open(false); if (e.detail) q.blur(); else b.focus(); onView(q.dataset.view as ViewName); });
  box.addEventListener('keydown', e => { const i = items.indexOf(document.activeElement as HTMLButtonElement), step = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (step) { e.preventDefault(); e.stopPropagation(); if (list.hidden) open(true, true); else items[(i + step + items.length) % items.length].focus(); } else if (e.key === 'Escape' && !list.hidden) { e.stopPropagation(); open(false); b.focus(); } else if (e.key === 'Tab') open(false); });
  markView(root, now);
}
