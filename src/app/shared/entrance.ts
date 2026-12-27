import { afterNextRender, DestroyRef, inject, Signal, signal } from '@angular/core';

/** The CSS animations inside `.entering` have to finish within this time too. */
const DURATION = 700;

let played = false;

/**
 * Runs from 0 to 1 the first time a page with data opens, fast at first and then slowing down.
 * After that, or when the visitor prefers less motion, it is 1 from the start.
 */
export function entrance(): Signal<number> {
  const allowed =
    !played &&
    window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: no-preference)').matches;
  const progress = signal(allowed ? 0 : 1);
  if (!allowed) return progress.asReadonly();

  let frame = 0;
  let start: number | undefined;
  const step = (now: number) => {
    start ??= now;
    const time = Math.min((now - start) / DURATION, 1);
    progress.set(1 - (1 - time) ** 4);
    if (time < 1) frame = requestAnimationFrame(step);
  };
  afterNextRender(() => {
    played = true;
    frame = requestAnimationFrame(step);
  });
  inject(DestroyRef).onDestroy(() => cancelAnimationFrame(frame));
  return progress.asReadonly();
}

/** A whole number on its way up to `value`. It keeps its number of digits, so nothing beside it moves. */
export function countUp(value: number, progress: number): number {
  const from = value < 10 ? 0 : 10 ** (String(value).length - 1);
  return Math.round(from + (value - from) * progress);
}
