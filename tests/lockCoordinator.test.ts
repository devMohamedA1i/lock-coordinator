import { describe, expect, it } from 'vitest';
import { LockCoordinator, withWebLock } from '../src/lockCoordinator';

describe('lock coordinator', () => {
  it('shares reads and queues writers fairly', () => {
    const locks = new LockCoordinator();
    locks.tryAcquire('a', 'doc', 'read', 0);
    locks.tryAcquire('b', 'doc', 'read', 0);
    expect(locks.holdersOf('doc')).toHaveLength(2);
    const writer = locks.tryAcquire('c', 'doc', 'write', 0);
    expect(writer.granted).toBe(false);
    const reader = locks.tryAcquire('d', 'doc', 'read', 0);
    expect(reader.granted).toBe(false); // queued behind writer (fairness)
    locks.release('a');
    locks.release('b');
    expect(writer.granted).toBe(true);
    expect(reader.granted).toBe(false);
    locks.release('c');
    expect(reader.granted).toBe(true);
  });

  it('expires queued requests at their deadline', () => {
    const locks = new LockCoordinator();
    locks.tryAcquire('a', 'res', 'write', 0);
    locks.tryAcquire('b', 'res', 'write', 0, 100);
    const expired = locks.tick(150);
    expect(expired).toHaveLength(1);
    expect(locks.pending()).toEqual([]);
  });

  it('adapts the Web Locks API', async () => {
    const calls: string[] = [];
    const fake = {
      request: async (name: string, opts: { mode: string }, cb: () => Promise<void>) => {
        calls.push(`${name}:${opts.mode}`);
        await cb();
      },
    };
    const value = await withWebLock(fake, 'res', 'read', async () => 42);
    expect(value).toBe(42);
    expect(calls).toEqual(['res:shared']);
  });
});
