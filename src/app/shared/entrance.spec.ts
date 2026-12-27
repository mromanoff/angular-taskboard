import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { countUp, entrance } from './entrance';

describe('countUp', () => {
  it('ends on the value', () => {
    for (const value of [0, 7, 57, 100]) expect(countUp(value, 1)).toBe(value);
  });

  it('keeps the same number of digits all the way', () => {
    expect(countUp(57, 0)).toBe(10);
    expect(countUp(57, 0.5)).toBe(34);
    expect(countUp(8, 0)).toBe(0);
  });
});

describe('entrance', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('is finished from the start when motion is not allowed', () => {
    const progress = TestBed.runInInjectionContext(() => entrance());
    expect(progress()).toBe(1);
  });

  it('runs from 0 to 1 on the first visit only', () => {
    let frame: FrameRequestCallback | undefined;
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
      frame = callback;
      return 1;
    });

    const first = TestBed.runInInjectionContext(() => entrance());
    expect(first()).toBe(0);
    TestBed.tick();
    frame?.(1000);
    frame?.(1200);
    expect(first()).toBeGreaterThan(0.5);
    expect(first()).toBeLessThan(1);
    frame?.(1700);
    expect(first()).toBe(1);

    const second = TestBed.runInInjectionContext(() => entrance());
    expect(second()).toBe(1);
  });
});
