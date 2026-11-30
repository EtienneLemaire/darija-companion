import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const native = vi.hoisted(() => ({ value: false }));
vi.mock('@capacitor/core', () => ({ Capacitor: { isNativePlatform: () => native.value } }));

import { isIOS, isMobile, runtime, runtimeLabel } from '../../src/platform/runtime';

const UA = {
  pixel: 'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Mobile Safari/537.36',
  iphone:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
  ipadOS:
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15',
  desktop: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36',
};

function setNavigator(ua: string, touchPoints = 0, standalone?: boolean) {
  vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(ua);
  Object.defineProperty(navigator, 'maxTouchPoints', { value: touchPoints, configurable: true });
  Object.defineProperty(navigator, 'standalone', { value: standalone, configurable: true });
}

function setDisplayMode(standalone: boolean) {
  window.matchMedia = vi.fn().mockImplementation((q: string) => ({
    matches: standalone && q === '(display-mode: standalone)',
    media: q,
    addEventListener() {},
    removeEventListener() {},
  })) as unknown as typeof window.matchMedia;
}

beforeEach(() => {
  native.value = false;
  setNavigator(UA.pixel);
  setDisplayMode(false);
});
afterEach(() => vi.restoreAllMocks());

describe('runtime()', () => {
  it('is apk inside Capacitor, whatever the display mode', () => {
    native.value = true;
    setDisplayMode(true);
    expect(runtime()).toBe('apk');
    expect(runtimeLabel()).toBe('Android');
  });

  it('is pwa when installed (display-mode: standalone)', () => {
    setDisplayMode(true);
    expect(runtime()).toBe('pwa');
    expect(runtimeLabel()).toBe('app web');
  });

  it('is pwa on iOS Home Screen apps (navigator.standalone)', () => {
    setNavigator(UA.iphone, 5, true);
    expect(runtime()).toBe('pwa');
  });

  it('is browser in a regular tab', () => {
    expect(runtime()).toBe('browser');
    expect(runtimeLabel()).toBe('navigateur');
  });
});

describe('isIOS() / isMobile()', () => {
  it('detects iPhone, and iPadOS posing as a Mac with a touch screen', () => {
    setNavigator(UA.iphone, 5);
    expect(isIOS()).toBe(true);
    setNavigator(UA.ipadOS, 5);
    expect(isIOS()).toBe(true);
    expect(isMobile()).toBe(true);
  });

  it('a real Mac and Android are not iOS', () => {
    setNavigator(UA.ipadOS, 0);
    expect(isIOS()).toBe(false);
    setNavigator(UA.pixel);
    expect(isIOS()).toBe(false);
    expect(isMobile()).toBe(true);
  });

  it('desktop is not mobile', () => {
    setNavigator(UA.desktop);
    expect(isMobile()).toBe(false);
  });
});
