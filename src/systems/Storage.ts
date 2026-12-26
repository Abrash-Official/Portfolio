/** localStorage that never throws (private windows, blocked cookies): values simply last for the visit. */
const PREFIX = 'abrash-house:'; const memory = new Map<string, string>();
export const store = {
  get<T>(key: string, fallback: T): T { try { const v = localStorage.getItem(PREFIX + key) ?? memory.get(key); return v == null ? fallback : JSON.parse(v) as T; } catch { return fallback; } },
  set(key: string, value: unknown): void { const v = JSON.stringify(value); memory.set(key, v); try { localStorage.setItem(PREFIX + key, v); } catch { /* kept in memory */ } },
  remove(key: string): void { memory.delete(key); try { localStorage.removeItem(PREFIX + key); } catch { /* nothing to remove */ } },
};
