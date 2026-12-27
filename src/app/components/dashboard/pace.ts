import { Task } from '../../models/task.model';

const BAR_LIMIT = 8;

export type Punctuality = 'on-time' | 'late' | 'no-date';

interface PaceBar {
  id: string;
  title: string;
  punctuality: Punctuality;
  /** How long the task took, such as "5 days". */
  took: string;
  /** Height as a share of the slowest task shown, in percent. */
  height: number;
}

export interface Pace {
  /** Share of finished tasks with a due date that met it, or null when there are none. */
  onTimeRate: number | null;
  average: string | null;
  /** The latest finished tasks, the oldest of them first. */
  bars: PaceBar[];
  oldestOpen: { title: string; age: string } | null;
}

/** Whether finished tasks met their due dates, and how long tasks take. */
export function taskPace(tasks: Task[], now = new Date()): Pace {
  const finished = tasks
    .flatMap((task) => {
      if (task.status !== 'done' || !task.completedAt) return [];
      const completedAt = new Date(task.completedAt);
      const punctuality: Punctuality = !task.dueDate
        ? 'no-date'
        : daysBetween(new Date(task.dueDate), completedAt) > 0
          ? 'late'
          : 'on-time';
      const days = Math.max(0, daysBetween(new Date(task.createdAt), completedAt));
      return [{ id: task.id, title: task.title, completedAt, punctuality, days }];
    })
    .sort((a, b) => a.completedAt.getTime() - b.completedAt.getTime());

  const dated = finished.filter((task) => task.punctuality !== 'no-date');
  const onTime = dated.filter((task) => task.punctuality === 'on-time');
  const totalDays = finished.reduce((sum, task) => sum + task.days, 0);

  const latest = finished.slice(-BAR_LIMIT);
  const slowest = Math.max(1, ...latest.map((task) => task.days));

  const [oldest] = tasks
    .filter((task) => task.status !== 'done')
    .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());

  return {
    onTimeRate: dated.length ? Math.round((onTime.length / dated.length) * 100) : null,
    average: finished.length ? formatDays(totalDays / finished.length) : null,
    bars: latest.map(({ id, title, punctuality, days }) => ({
      id,
      title,
      punctuality,
      took: formatDays(days),
      height: (days / slowest) * 100,
    })),
    oldestOpen: oldest
      ? { title: oldest.title, age: formatDays(daysBetween(new Date(oldest.createdAt), now)) }
      : null,
  };
}

/** Calendar days from one date to another, whatever the time of day. */
export function daysBetween(from: Date, to: Date): number {
  const midnight = (date: Date) =>
    new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  // Rounded, because the day the clocks change isn't 24 hours long
  return Math.round((midnight(to) - midnight(from)) / (24 * 60 * 60 * 1000));
}

function formatDays(days: number): string {
  if (days < 1) return 'Under a day';
  const rounded = Math.round(days * 10) / 10;
  return `${rounded} ${rounded === 1 ? 'day' : 'days'}`;
}
