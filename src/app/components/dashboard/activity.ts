import { Task } from '../../models/task.model';
import { ChartPeriod } from '../stats-chart/stats-chart';

interface Bucket {
  /** Short text for the axis. */
  label: string;
  /** Full text for the tooltip. */
  name: string;
  start: Date;
  end: Date;
}

const format = (date: Date, options: Intl.DateTimeFormatOptions) =>
  date.toLocaleDateString('en-US', options);

/** Tasks created and completed over the last week, month and year, ready to chart. */
export function activityPeriods(tasks: Task[], now = new Date()): ChartPeriod[] {
  const day = (offset: number) =>
    new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset);
  const month = (offset: number) => new Date(now.getFullYear(), now.getMonth() + offset, 1);

  const week = Array.from({ length: 7 }, (_, i): Bucket => {
    const start = day(i - 6);
    return {
      label: format(start, { weekday: 'short' }),
      name: format(start, { weekday: 'short', month: 'short', day: 'numeric' }),
      start,
      end: day(i - 5),
    };
  });

  // Thirty daily points would be too many to read, so three days share one
  const thirtyDays = Array.from({ length: 10 }, (_, i): Bucket => {
    const start = day(i * 3 - 29);
    const short = { month: 'short', day: 'numeric' } as const;
    return {
      label: format(start, { month: 'numeric', day: 'numeric' }),
      name: `${format(start, short)} to ${format(day(i * 3 - 27), short)}`,
      start,
      end: day(i * 3 - 26),
    };
  });

  const year = Array.from({ length: 12 }, (_, i): Bucket => {
    const start = month(i - 11);
    return {
      label: format(start, { month: 'short' }),
      name: format(start, { month: 'long', year: 'numeric' }),
      start,
      end: month(i - 10),
    };
  });

  const created = tasks.map((task) => new Date(task.createdAt));
  const completed = tasks.flatMap((task) => (task.completedAt ? [new Date(task.completedAt)] : []));

  const period = (
    id: string,
    label: string,
    span: string,
    buckets: Bucket[],
    previousStart: Date,
  ): ChartPeriod => {
    const start = buckets[0].start;
    const value = countBetween(completed, start, buckets[buckets.length - 1].end);
    return {
      id,
      label,
      value,
      caption: `completed in the last ${span}`,
      change: value - countBetween(completed, previousStart, start),
      changeLabel: `vs previous ${span}`,
      points: buckets.map(({ label, name }) => ({ label, name })),
      series: [
        {
          label: 'Created',
          color: 'var(--todo)',
          values: buckets.map((bucket) => countBetween(created, bucket.start, bucket.end)),
        },
        {
          label: 'Completed',
          color: 'var(--done)',
          values: buckets.map((bucket) => countBetween(completed, bucket.start, bucket.end)),
        },
      ],
    };
  };

  return [
    period('week', 'Week', '7 days', week, day(-13)),
    period('month', 'Month', '30 days', thirtyDays, day(-59)),
    period('year', 'Year', '12 months', year, month(-23)),
  ];
}

function countBetween(dates: Date[], start: Date, end: Date): number {
  return dates.filter((date) => date >= start && date < end).length;
}
