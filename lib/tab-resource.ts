// One resource per dashboard identity, never a process-wide or browser-storage cache.
export function createTabResource<T>(fetchData: () => Promise<T>, maxAge = Infinity) {
  let value: T | null = null;
  let savedAt = 0;
  let version = 0;
  let pending: Promise<T> | null = null;
  const listeners = new Set<(value: T) => void>();
  const invalidate = () => { version++; savedAt = 0; pending = null; };
  const set = (data: T) => {
    invalidate();
    value = data;
    savedAt = Date.now();
    for (const listener of listeners) listener(data);
    return data;
  };
  const load = (force = false) => {
    if (!force && value !== null && savedAt && Date.now() - savedAt < maxAge) return Promise.resolve(value);
    if (pending) return pending;
    const current = version;
    const request: Promise<T> = fetchData().then((next): T | Promise<T> => {
      // A mutation/newer fetch wins over an old response.
      if (version === current) set(next);
      else if (pending && pending !== request) return pending;
      return value ?? next;
    }).finally(() => { if (pending === request) pending = null; });
    pending = request;
    return request;
  };
  return { get: () => value, load, invalidate, set, subscribe: (listener: (value: T) => void) => {
    listeners.add(listener);
    return () => { listeners.delete(listener); };
  } };
}
