import {
  Component,
  computed,
  ElementRef,
  input,
  linkedSignal,
  signal,
  viewChildren,
} from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { countUp } from '../../shared/entrance';

// Design adapted from Stats Chart Tabs in PrequelUI Animate (MIT), prequeluianimate.terravidhal.me

export interface ChartSeries {
  label: string;
  /** Any CSS color, custom properties included. */
  color: string;
  /** Whole numbers, one for each of the period's points. */
  values: number[];
}

export interface ChartPeriod {
  id: string;
  /** Text on the tab. */
  label: string;
  /** The headline number, with the words that follow it. */
  value: number;
  caption: string;
  /** Difference from the period before. */
  change: number;
  changeLabel: string;
  /** At least two: a short label for the axis and a full name for the tooltip. */
  points: { label: string; name: string }[];
  series: ChartSeries[];
}

type ChartType = 'area' | 'line' | 'bars';

const MAX_TICKS = 4;
let nextId = 0;

@Component({
  selector: 'app-stats-chart',
  imports: [MatIconModule],
  host: { '[class.instant]': 'usingKeys()' },
  templateUrl: './stats-chart.html',
  styleUrl: './stats-chart.scss',
})
export class StatsChart {
  readonly heading = input.required<string>();
  readonly periods = input.required<ChartPeriod[]>();
  /** From 0 to 1 while the page's data comes in: the headline counts up, and the plot takes longer. */
  readonly entrance = input(1);

  protected readonly countUp = countUp;

  protected readonly id = `stats-chart-${nextId++}`;
  protected readonly chartTypes: { type: ChartType; icon: string; label: string }[] = [
    { type: 'area', icon: 'area_chart', label: 'Area chart' },
    { type: 'line', icon: 'show_chart', label: 'Line chart' },
    { type: 'bars', icon: 'bar_chart', label: 'Bar chart' },
  ];

  protected readonly chartType = signal<ChartType>('area');
  protected readonly selectedIndex = signal(0);
  /** Changes made from the keyboard show at once. A click that comes from a key has no `detail`. */
  protected readonly usingKeys = signal(false);
  protected readonly period = computed(() => this.periods()[this.selectedIndex()]);

  /** The point under the pointer or picked with the arrow keys. */
  protected readonly activeIndex = linkedSignal<string, number | null>({
    source: () => this.period().id,
    computation: () => null,
  });

  /** Changes when the plot should be drawn afresh, which replays its entrance. */
  protected readonly plotKey = computed(() => `${this.period().id}-${this.chartType()}`);

  /** Whole-number gridlines from zero up to the first one that clears the highest value. */
  protected readonly ticks = computed(() => {
    const highest = Math.max(1, ...this.period().series.flatMap((series) => series.values));
    const step = Math.ceil(highest / MAX_TICKS);
    const count = Math.ceil(highest / step);
    return Array.from({ length: count + 1 }, (_, i) => i * step);
  });

  /** Everything below is placed in percent of the plot, so it never has to be measured. */
  protected readonly labels = computed(() =>
    this.period().points.map((point, i) => ({ text: point.label, x: this.x(i) })),
  );

  protected readonly plots = computed(() =>
    this.period().series.map((series) => {
      const points = series.values.map((value, i) => ({ x: this.x(i), y: this.y(value), value }));
      const line = smoothPath(points);
      return { ...series, points, line, area: `${line} L 100 100 L 0 100 Z` };
    }),
  );

  protected readonly active = computed(() => {
    const index = this.activeIndex();
    const point = index === null ? undefined : this.period().points[index];
    if (index === null || !point) return null;
    const x = this.x(index);
    return {
      name: point.name,
      x,
      // Keeps the tooltip inside the plot at either end
      align: x < 20 ? 'start' : x > 80 ? 'end' : 'middle',
      values: this.period().series.map(({ label, color, values }) => ({
        label,
        color,
        value: values[index],
      })),
    };
  });

  private readonly tabs = viewChildren<ElementRef<HTMLButtonElement>>('tab');

  protected y(value: number): number {
    return 100 - (value / this.ticks()[this.ticks().length - 1]) * 100;
  }

  protected onTabKey(event: KeyboardEvent): void {
    const count = this.periods().length;
    const index = moveIndex(event.key, this.selectedIndex(), count, true);
    if (index === null) return;
    event.preventDefault();
    this.usingKeys.set(true);
    this.selectedIndex.set(index);
    this.tabs()[index].nativeElement.focus();
  }

  protected onPlotKey(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      this.activeIndex.set(null);
      return;
    }
    const count = this.period().points.length;
    const index = moveIndex(event.key, this.activeIndex() ?? count - 1, count, false);
    if (index === null) return;
    event.preventDefault();
    this.activeIndex.set(index);
  }

  protected onPointer(event: PointerEvent): void {
    const { left, width } = (event.currentTarget as HTMLElement).getBoundingClientRect();
    if (width === 0) return;
    const ratio = Math.min(Math.max((event.clientX - left) / width, 0), 1);
    const last = this.period().points.length - 1;
    this.activeIndex.set(
      this.chartType() === 'bars'
        ? Math.min(Math.floor(ratio * (last + 1)), last)
        : Math.round(ratio * last),
    );
  }

  /** Lifting a finger also counts as leaving, and there the tooltip should stay to be read. */
  protected onPointerLeave(event: PointerEvent): void {
    if (event.pointerType === 'mouse') this.activeIndex.set(null);
  }

  /** Lines run from edge to edge, while each group of bars needs room on both sides. */
  private x(index: number): number {
    const count = this.period().points.length;
    return this.chartType() === 'bars'
      ? ((index + 0.5) / count) * 100
      : (index / (count - 1)) * 100;
  }
}

/** Where an arrow, Home or End key leads from `index`, or null for any other key. */
function moveIndex(key: string, index: number, count: number, wrap: boolean): number | null {
  const step = (by: number) =>
    wrap ? (index + by + count) % count : Math.min(Math.max(index + by, 0), count - 1);
  switch (key) {
    case 'ArrowRight':
      return step(1);
    case 'ArrowLeft':
      return step(-1);
    case 'Home':
      return 0;
    case 'End':
      return count - 1;
    default:
      return null;
  }
}

/** A curve through every point that never rises above or dips below its neighbors. */
function smoothPath(points: { x: number; y: number }[]): string {
  return points
    .map(({ x, y }, i) => {
      if (i === 0) return `M ${x} ${y}`;
      const previous = points[i - 1];
      const middle = (previous.x + x) / 2;
      return `C ${middle} ${previous.y}, ${middle} ${y}, ${x} ${y}`;
    })
    .join(' ');
}
