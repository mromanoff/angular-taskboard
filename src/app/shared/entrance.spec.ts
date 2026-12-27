import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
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
  it('is finished from the start when motion is not allowed', () => {
    const progress = TestBed.runInInjectionContext(() => entrance());
    expect(progress()).toBe(1);
  });
});
