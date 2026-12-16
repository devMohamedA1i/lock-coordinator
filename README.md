# rt-lock-coordinator

Cross-tab/in-memory read–write lock manager with FIFO fairness, deadlock deadlines, and a Web Locks API adapter. Written in TypeScript for realtime sync, state machines, and presence, it is framework-agnostic and can be exercised entirely offline in tests.

## Problem

Shared resources need fair RW locks without writer starvation or deadlock. This coordinator queues behind writers, shares readers, and expires stale requests.

## Quickstart

1. Install:

```bash
npm install
```

2. Use it:

```ts
import { LockCoordinator } from 'rt-lock-coordinator';

const locks = new LockCoordinator();
const req = locks.tryAcquire('tab-1', 'doc', 'write');
```

3. Run checks:

```bash
npm run lint && npm test && npm run build
```

## Architecture

Readers share; writers are exclusive and queued requests block later readers (fairness). Release scans the queue granting compatible heads. `tick(now)` drops requests past their deadline; `withWebLock` adapts the browser Web Locks API to the same shape.

## Usage

```ts
import { LockCoordinator } from 'rt-lock-coordinator';

locks.release('tab-1');
```

## License

Apache-2.0. See [LICENSE](LICENSE).
