// Readings typed without a signal wait on the phone and are sent later. Each one
// carries its own id, so sending twice cannot create two readings.
const KEY = "aquatrace-waiting";
type Item = { url: string; body: Record<string, unknown> };
const listeners = new Set<() => void>();
const load = (): Item[] => JSON.parse(localStorage.getItem(KEY) ?? "[]");
const store = (items: Item[]) => {
  localStorage.setItem(KEY, JSON.stringify(items));
  listeners.forEach((fn) => fn());
};

export const waiting = () => load().length;
export const onQueue = (fn: () => void) => {
  listeners.add(fn);
  return () => void listeners.delete(fn);
};
export const clearQueue = () => store([]);

const post = (item: Item) =>
  fetch(item.url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(item.body) });

/** Send now, or keep it when there is no signal. */
export async function send(url: string, body: Record<string, unknown>): Promise<{ queued: boolean; data?: Record<string, unknown> }> {
  let reply: Response;
  try {
    reply = await post({ url, body });
  } catch {
    store([...load(), { url, body }]);
    return { queued: true };
  }
  const data = await reply.json().catch(() => ({}));
  if (!reply.ok) throw new Error(data.error ?? "Something went wrong. Please try again.");
  return { queued: false, data };
}

let busy = false;
export async function flush() {
  if (busy) return;
  busy = true;
  try {
    for (const item of load()) {
      const reply = await post(item).catch(() => null);
      if (!reply || reply.status === 401 || reply.status >= 500) break;
      store(load().slice(1));
    }
  } finally {
    busy = false;
  }
}
