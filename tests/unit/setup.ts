import 'fake-indexeddb/auto';
import '@testing-library/jest-dom/vitest';
import { beforeEach } from 'vitest';
import { db } from '../../src/data/db';

// Fresh database for every test (starter categories are re-seeded by `populate`).
beforeEach(async () => {
  db.close();
  await db.delete();
  await db.open();
});
