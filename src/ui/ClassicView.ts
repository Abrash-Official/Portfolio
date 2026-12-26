import { lab, links, profile, projects } from '../data/portfolioData';
import type { ViewName } from '../App';
import { icon } from './icons';
import { viewSwitch } from './HudController';
import { button, chips, contactList, esc, labList, milestoneList, picture, pillarList, projectActions, skillList } from './content';

/** The whole portfolio on one plain, fast page, for anyone in a hurry. Works without WebGL. */
export class ClassicView {
  readonly el: HTMLElement; open = false; private lastFocus: HTMLElement | null = null;
  constructor(parent: HTMLElement, onView: (v: ViewName) => void, onTheme: () => void, readonly reason = '') {
    const el = this.el = document.createElement('div'); el.className = 'classic'; el.hidden = true; el.tabIndex = -1; el.setAttribute('role', 'document'); el.setAttribute('aria-label', profile.name + ' portfolio');
    el.innerHTML = `<header class="c-bar"><a class="c-name" href="#c-top">${profile.name}</a><nav aria-label="Sections"><a href="#c-projects">Projects</a><a href="#c-skills">Skills</a><a href="#c-about">About</a><a href="#c-contact">Contact</a></nav><button class="tool" type="button" data-theme-toggle aria-label="Switch between day and night">${icon.moon}</button>${viewSwitch('classic')}</header>
    <main class="c-page">
      <section class="c-hero" id="c-top"><div><p class="meta">${esc(profile.title)}, ${profile.location}</p><h1>${profile.name}</h1><p class="lead">${esc(profile.tagline)}</p><p>${esc(profile.bio)}</p><div class="actions">${button(links.email.url, 'Email me', icon.mail, 'primary')}${button(links.github.url, 'GitHub', icon.github)}${button(links.linkedin.url, 'LinkedIn', icon.linkedin)}${profile.resume ? button(profile.resume, 'Resume', icon.page) : ''}</div></div>${picture(profile.portrait, 'Portrait of ' + profile.name, 512, 768, true)}</section>
      <section id="c-projects"><h2>Projects</h2>${projects.map(p => `<article class="c-project">${picture(p.image, p.title + ' preview', 1024, 1024)}<div><p class="meta">${esc(p.role)}, ${p.year}</p><h3>${esc(p.title)}</h3><p>${esc(p.summary)}</p>${chips(p.stack)}${projectActions(p)}</div></article>`).join('')}<h3 class="c-sub">${esc(lab.title)}</h3>${labList()}</section>
      <section id="c-skills"><h2>Skills</h2>${skillList()}</section>
      <section id="c-about"><h2>What drives me</h2>${pillarList()}<h3 class="c-sub">Milestones</h3>${milestoneList()}</section>
      <section id="c-contact"><h2>Contact</h2><p class="lead">Building something with AI? I would love to hear about it.</p>${contactList()}</section>
    </main>`;
    parent.append(el);
    el.querySelector('.views')!.addEventListener('click', e => { const v = (e.target as HTMLElement).closest<HTMLElement>('[data-view]')?.dataset.view as ViewName | undefined; if (v && v !== 'classic') onView(v); }); el.querySelector('[data-theme-toggle]')!.addEventListener('click', onTheme);
    el.addEventListener('click', e => { const a = (e.target as HTMLElement).closest<HTMLAnchorElement>('a[href^="#c-"]'); if (!a) return; e.preventDefault(); el.querySelector(a.getAttribute('href')!)?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); });
  }
  show(): void { if (this.open) return; this.open = true; this.lastFocus = document.activeElement as HTMLElement | null; this.el.hidden = false; this.el.scrollTop = 0; this.el.focus({ preventScroll: true }); }
  hide(): void { if (!this.open) return; this.open = false; this.el.hidden = true; this.lastFocus?.focus?.({ preventScroll: true }); }
  /** Without WebGL there is no house to go back to. */
  standalone(): void { this.el.querySelector('.views')?.remove(); }
}
