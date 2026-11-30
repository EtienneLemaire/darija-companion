import Dexie from 'dexie';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const env = vi.hoisted(() => ({ native: false, mobile: true }));
vi.mock('@capacitor/core', () => ({ Capacitor: { isNativePlatform: () => env.native } }));
vi.mock('../../src/platform/runtime', () => ({
  runtime: () => (env.native ? 'apk' : 'browser'),
  isMobile: () => env.mobile,
}));
const capShare = vi.hoisted(() => vi.fn());
vi.mock('@capacitor/share', () => ({ Share: { share: capShare } }));
vi.mock('@capacitor/filesystem', () => ({
  Filesystem: { writeFile: vi.fn(async () => ({ uri: 'file:///cache/x.json' })) },
  Directory: { Cache: 'CACHE' },
  Encoding: { UTF8: 'utf8' },
}));

import { DarijaDb } from '../../src/data/db';
import { pushBackHandler } from '../../src/platform/backButton';
import { shareTextFile } from '../../src/platform/files';

describe('shareTextFile picks the right path (PWA_PLAN.md §7)', () => {
  let clicks: string[];
  beforeEach(() => {
    env.native = false;
    env.mobile = true;
    clicks = [];
    capShare.mockReset();
    URL.createObjectURL = vi.fn(() => 'blob:x');
    URL.revokeObjectURL = vi.fn();
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      clicks.push(this.download);
    });
  });
  afterEach(() => {
    vi.restoreAllMocks();
    delete (navigator as Partial<Navigator>).share;
    delete (navigator as Partial<Navigator>).canShare;
  });

  const webShare = (impl: () => Promise<void>, can = true) => {
    const share = vi.fn(impl);
    Object.assign(navigator, { share, canShare: vi.fn(() => can) });
    return share;
  };

  it('APK: Capacitor share sheet', async () => {
    env.native = true;
    const share = webShare(async () => {});
    expect(await shareTextFile('a.json', '{}')).toBe(true);
    expect(capShare).toHaveBeenCalledOnce();
    expect(share).not.toHaveBeenCalled();
    expect(clicks).toEqual([]);
  });

  it('phone browser: Web Share with a File', async () => {
    const share = webShare(async () => {});
    expect(await shareTextFile('a.json', '{}')).toBe(true);
    const arg = share.mock.calls[0] as unknown as [ShareData];
    expect(arg[0].files?.[0]).toBeInstanceOf(File);
    expect(arg[0].files?.[0].name).toBe('a.json');
    expect(clicks).toEqual([]);
  });

  it('closing the share sheet returns false, no download', async () => {
    webShare(async () => {
      throw new DOMException('cancel', 'AbortError');
    });
    expect(await shareTextFile('a.json', '{}')).toBe(false);
    expect(clicks).toEqual([]);
  });

  it('falls back to a download when sharing is refused', async () => {
    webShare(async () => {
      throw new DOMException('no activation', 'NotAllowedError');
    });
    expect(await shareTextFile('a.json', '{}')).toBe(true);
    expect(clicks).toEqual(['a.json']);
  });

  it('desktop, or no file sharing: a download', async () => {
    const share = webShare(async () => {}, false);
    expect(await shareTextFile('a.json', '{}')).toBe(true);
    env.mobile = false;
    expect(await shareTextFile('b.json', '{}')).toBe(true);
    expect(share).not.toHaveBeenCalled();
    expect(clicks).toEqual(['a.json', 'b.json']);
  });
});

describe('versionchange (PWA_PLAN.md §3)', () => {
  const NAME = 'darija-versionchange-test';
  afterEach(async () => {
    await Dexie.delete(NAME);
  });

  it('closes the DB and reloads when a newer version wants to upgrade', async () => {
    const reload = vi.fn();
    const old = new DarijaDb(NAME, { onVersionChange: reload });
    await old.open();
    const newer = new Dexie(NAME);
    newer.version(99).stores({ meta: 'key' });
    await newer.open(); // would be blocked if the old connection stayed open
    expect(old.isOpen()).toBe(false);
    expect(reload).toHaveBeenCalledOnce();
    newer.close();
  });
});

describe('overlays and browser back (PWA_PLAN.md §7)', () => {
  const tick = () => new Promise((r) => setTimeout(r, 5));
  const popTo = async () => {
    window.history.back();
    await new Promise<void>((r) => window.addEventListener('popstate', () => r(), { once: true }));
  };

  beforeEach(() => {
    env.native = false;
  });

  it('back closes the open sheet instead of leaving the page', async () => {
    const before = window.history.length;
    const close = vi.fn();
    const remove = pushBackHandler(close, { history: true });
    await tick();
    expect(window.history.length).toBe(before + 1);
    await popTo();
    await tick();
    expect(close).toHaveBeenCalledOnce();
    remove();
  });

  it('closing by a button pops the entry it pushed', async () => {
    const close = vi.fn();
    const remove = pushBackHandler(close, { history: true });
    await tick();
    const marked = (window.history.state as Record<string, unknown>)?.__darijaOverlay;
    expect(marked).toBeDefined();
    remove();
    await tick();
    await tick();
    expect((window.history.state as Record<string, unknown> | null)?.__darijaOverlay).toBeUndefined();
    expect(close).not.toHaveBeenCalled();
  });

  it('a mount/unmount in the same tick (StrictMode) pushes nothing', async () => {
    const before = window.history.length;
    pushBackHandler(() => {}, { history: true })();
    await tick();
    expect(window.history.length).toBe(before);
  });
});
