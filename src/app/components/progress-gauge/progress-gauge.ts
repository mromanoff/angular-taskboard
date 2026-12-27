import { Component, computed, input, model } from '@angular/core';

export interface GaugePart {
  id: string;
  count: number;
  /** Any CSS color, custom properties included. */
  color: string;
  /** Drawn as an outline with stripes instead of a solid color. */
  striped?: boolean;
}

const RADIUS = 84;
const CENTER = 100;
/** How far the rounded ends reach past the half circle, as a share of it. */
const OVERHANG = 0.06;
/** Half the gap between two parts, and the width of an outline, as shares of the half circle. */
const HALF_GAP = 0.007;
const OUTLINE = 0.005;

let nextId = 0;

/**
 * A half circle split into parts, with room for text in the middle. The cuts between the parts
 * are straight, and only the two outer ends are round, so it reads as one shape.
 */
@Component({
  selector: 'app-progress-gauge',
  templateUrl: './progress-gauge.html',
  styleUrl: './progress-gauge.scss',
})
export class ProgressGauge {
  readonly parts = input.required<GaugePart[]>();
  /** From 0 to 1 while the page's data comes in: the half circle is uncovered from the left. */
  readonly entrance = input(1);
  /** The id of the part under the pointer. The others fade. */
  readonly highlighted = model<string | null>(null);

  protected readonly id = `progress-gauge-${nextId++}`;

  protected readonly arcs = computed(() => {
    const parts = this.parts().filter((part) => part.count > 0);
    const total = parts.reduce((sum, part) => sum + part.count, 0);
    let before = 0;
    return parts.map((part, i) => {
      const share = part.count / total;
      const start = before / total;
      before += part.count;
      // A very small part keeps at least half its width
      const gap = Math.min(HALF_GAP, share / 4);
      const first = i === 0;
      const last = i === parts.length - 1;
      const from = first ? -OVERHANG : start + gap;
      const to = last ? 1 + OVERHANG : start + share - gap;
      return {
        ...part,
        path: arc(from, to),
        inside: arc(first ? from : from + OUTLINE, last ? to : to - OUTLINE),
      };
    });
  });
}

/** An arc between two points of the half circle, where 0 is its left end and 1 its right end. */
function arc(from: number, to: number): string {
  const point = (share: number) => {
    const angle = Math.PI * (1 - share);
    return `${CENTER + RADIUS * Math.cos(angle)} ${CENTER - RADIUS * Math.sin(angle)}`;
  };
  const large = to - from > 1 ? 1 : 0;
  return `M ${point(from)} A ${RADIUS} ${RADIUS} 0 ${large} 1 ${point(to)}`;
}
