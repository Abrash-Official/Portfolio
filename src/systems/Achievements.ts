import { achievements } from '../data/portfolioData';
import type { AchievementId } from '../data/portfolioData';
import { store } from './Storage';

/** The six house achievements, remembered between visits. */
export class Achievements {
  private readonly got = new Set<AchievementId>();
  constructor(private readonly onUnlock: (id: AchievementId, index: number) => void) { const known = new Set(achievements.map(a => a.id)); for (const id of store.get<AchievementId[]>('achievements', [])) if (known.has(id)) this.got.add(id); }
  has(id: AchievementId): boolean { return this.got.has(id); }
  get count(): number { return this.got.size; }
  get total(): number { return achievements.length; }
  unlock(id: AchievementId): boolean { if (this.got.has(id)) return false; this.got.add(id); store.set('achievements', [...this.got]); this.onUnlock(id, achievements.findIndex(a => a.id === id)); return true; }
  reset(): void { this.got.clear(); store.remove('achievements'); }
}
