import { ComponentFixture, TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { ProgressGauge } from './progress-gauge';

describe('ProgressGauge', () => {
  let fixture: ComponentFixture<ProgressGauge>;
  let el: HTMLElement;

  const show = async (...counts: number[]) => {
    const parts = counts.map((count, i) => ({ id: `part-${i}`, count, color: 'red' }));
    fixture.componentRef.setInput('parts', parts);
    await fixture.whenStable();
  };
  /** The x of where each part starts and ends. The half circle runs from 16 to 184. */
  const ends = () =>
    [...el.querySelectorAll('.part > path')].map((path) => {
      const numbers = path
        .getAttribute('d')!
        .match(/-?[\d.]+/g)!
        .map(Number);
      return [numbers[0], numbers.at(-2)!];
    });

  beforeEach(() => {
    fixture = TestBed.createComponent(ProgressGauge);
    el = fixture.nativeElement;
  });

  it('gives each part its share, with a gap between them', async () => {
    await show(1, 1);
    const [[, firstEnd], [secondStart]] = ends();
    expect(firstEnd).toBeLessThan(100);
    expect(secondStart).toBeGreaterThan(100);
    expect(100 - firstEnd).toBeCloseTo(secondStart - 100);
  });

  it('reaches both ends whichever parts are empty', async () => {
    for (const counts of [[3], [0, 2, 1], [2, 1, 0], [0, 0, 5]]) {
      await show(...counts);
      expect(ends()).toHaveLength(counts.filter(Boolean).length);
      // Past the ends of the half circle, where the mask rounds them
      expect(el.querySelector('.part path')!.getAttribute('d')).toMatch(/^M 17\.4\S* 115/);
      expect([...el.querySelectorAll('.part > path')].at(-1)!.getAttribute('d')).toMatch(
        /182\.5\S* 115\S*$/,
      );
    }
  });
});
