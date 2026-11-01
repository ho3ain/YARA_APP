import { serializeStorage } from './serializedStorage';

describe('serialized async persistence', () => {
  it('does not let an older write finish after a later write or delete', async () => {
    const values = new Map<string, string>();
    let release!: () => void;
    const gate = new Promise<void>((resolve) => { release = resolve; });
    const setItem = jest.fn(async (key: string, value: string) => {
      if (value === 'old') await gate;
      values.set(key, value);
    });
    const storage = serializeStorage({
      getItem: async (key) => values.get(key) ?? null,
      setItem,
      removeItem: async (key) => { values.delete(key); },
    });
    const first = storage.setItem('q', 'old');
    const second = storage.setItem('q', 'new');
    const read = storage.getItem('q');
    await Promise.resolve();
    await Promise.resolve();
    expect(setItem).toHaveBeenCalledTimes(1);
    release();
    await Promise.all([first, second]);
    expect(await read).toBe('new');
    const third = storage.setItem('q', 'last');
    const deleted = storage.removeItem('q');
    await Promise.all([third, deleted]);
    expect(values.has('q')).toBe(false);
  });

  it('reports failures and allows a later write to proceed', async () => {
    let attempts = 0;
    const storage = serializeStorage({
      getItem: async () => null,
      setItem: async () => { if (++attempts === 1) throw new Error('disk error'); },
      removeItem: async () => undefined,
    });
    const first = storage.setItem('q', 'first');
    const second = storage.setItem('q', 'second');
    await expect(first).rejects.toThrow('disk error');
    await expect(second).resolves.toBeUndefined();
    expect(attempts).toBe(2);
  });
});
