export type LockMode = 'read' | 'write';

export interface LockRequest {
  id: string;
  resource: string;
  owner: string;
  mode: LockMode;
  deadline: number;
  granted: boolean;
}

export interface WebLocksLike {
  request(name: string, options: { mode: 'shared' | 'exclusive' }, callback: () => Promise<void>): Promise<void>;
}

let requestCounter = 0;

export class LockCoordinator {
  private holders = new Map<string, Array<{ owner: string; mode: LockMode }>>();
  private queue: LockRequest[] = [];

  private canGrant(resource: string, mode: LockMode, excludeOwner?: string): boolean {
    const held = this.holders.get(resource) ?? [];
    return held.every((h) =>
      h.owner === excludeOwner || (mode === 'read' && h.mode === 'read'));
  }

  tryAcquire(owner: string, resource: string, mode: LockMode, now = Date.now(), timeoutMs?: number): LockRequest {
    requestCounter += 1;
    const request: LockRequest = {
      id: `req-${requestCounter}`,
      resource, owner, mode,
      deadline: timeoutMs === undefined ? Number.POSITIVE_INFINITY : now + timeoutMs,
      granted: false,
    };
    if (this.queue.length === 0 && this.canGrant(resource, mode)) {
      this.grant(request);
    } else {
      this.queue.push(request);
    }
    return request;
  }

  private grant(request: LockRequest): void {
    request.granted = true;
    const list = this.holders.get(request.resource) ?? [];
    list.push({ owner: request.owner, mode: request.mode });
    this.holders.set(request.resource, list);
  }

  release(owner: string, resource?: string): string[] {
    for (const [name, list] of [...this.holders.entries()]) {
      if (resource && name !== resource) continue;
      this.holders.set(name, list.filter((h) => h.owner !== owner));
    }
    const grantedNow: string[] = [];
    while (this.queue.length) {
      const head = this.queue[0]!;
      if (!this.canGrant(head.resource, head.mode)) break;
      this.queue.shift();
      this.grant(head);
      grantedNow.push(head.id);
    }
    return grantedNow;
  }

  tick(now = Date.now()): LockRequest[] {
    const expired = this.queue.filter((r) => r.deadline <= now);
    this.queue = this.queue.filter((r) => r.deadline > now);
    return expired;
  }

  holdersOf(resource: string): Array<{ owner: string; mode: LockMode }> {
    return [...(this.holders.get(resource) ?? [])];
  }

  pending(): LockRequest[] {
    return [...this.queue];
  }
}

export async function withWebLock<T>(
  locks: WebLocksLike,
  name: string,
  mode: LockMode,
  fn: () => Promise<T> | T,
): Promise<T> {
  let result: T | undefined;
  await locks.request(name, { mode: mode === 'read' ? 'shared' : 'exclusive' }, async () => {
    result = await fn();
  });
  return result as T;
}
