/**
 * Serialize writes per key so an older async persistence operation cannot
 * finish after a newer snapshot and overwrite it. This is ordering only:
 * it does not make a multi-step store mutation or a process crash atomic.
 */
export function serializeStorage(storage: {
  getItem(name: string): Promise<string | null>;
  setItem(name: string, value: string): Promise<void>;
  removeItem(name: string): Promise<void>;
}) {
  const pending = new Map<string, Promise<void>>();
  const enqueue = (name: string, write: () => Promise<void>) => {
    const previous = pending.get(name) ?? Promise.resolve();
    const next = previous.catch(() => undefined).then(write);
    pending.set(name, next);
    const clear = () => {
      if (pending.get(name) === next) pending.delete(name);
    };
    void next.then(clear, clear);
    return next;
  };
  return {
    getItem: async (name: string) => {
      await pending.get(name)?.catch(() => undefined);
      return storage.getItem(name);
    },
    setItem: (name: string, value: string) =>
      enqueue(name, () => storage.setItem(name, value)),
    removeItem: (name: string) => enqueue(name, () => storage.removeItem(name)),
  };
}
