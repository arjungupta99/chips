/**
 * Search Everything (⇧⌘F, `ui/menuBar.ts`): the Search tab's field takes the keys when the tab
 * comes up, whatever it holds, or at once if the tab is in front already. The tab listens while it
 * is mounted; an ask made before it is first drawn waits for it (`takeSummoned`).
 */

const listeners = new Set<() => void>();
let waiting = false;

export function summonSearch(): void {
  if (listeners.size === 0) waiting = true;
  for (const listener of listeners) listener();
}

export function onSummon(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Whether the tab was asked for before it was drawn, once: the asking is spent by reading it. */
export function takeSummoned(): boolean {
  const was = waiting;
  waiting = false;
  return was;
}
