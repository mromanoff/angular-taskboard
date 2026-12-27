import { describe, expect, it } from 'vitest';
import { createSampleTasks } from '../../data/sample-tasks';
import { Task } from '../../models/task.model';
import { daysBetween, taskPace } from './pace';

describe('taskPace', () => {
  const now = new Date(2026, 11, 23, 15, 0);
  const at = (day: number, hour = 0) => new Date(2026, 11, day, hour);
  const [sample] = createSampleTasks(now);
  const finished = (created: Date, due: Date | null, completed: Date): Task => ({
    ...sample,
    createdAt: created,
    dueDate: due,
    completedAt: completed,
  });

  it('sums up the sample board', () => {
    const pace = taskPace(createSampleTasks(now), now);
    expect(pace.onTimeRate).toBe(75);
    expect(pace.average).toBe('4.6 days');
    expect(pace.bars.map((bar) => bar.took)).toEqual(
      [5, 5, 7, 5, 4, 6, 2, 3].map((days) => `${days} days`),
    );
    expect(pace.bars.filter((bar) => bar.punctuality === 'late')).toHaveLength(2);
    expect(pace.oldestOpen).toEqual({ title: 'Redesign the checkout page', age: '4 days' });
  });

  it('counts a task finished late on its due day as on time', () => {
    const due = at(10);
    expect(taskPace([finished(at(8), due, at(10, 23))], now).onTimeRate).toBe(100);
    expect(taskPace([finished(at(8), due, at(11, 1))], now).onTimeRate).toBe(0);
  });

  it('leaves tasks without a due date out of the on-time share, but not the average', () => {
    const pace = taskPace([finished(at(1), at(5), at(3)), finished(at(1), null, at(5))], now);
    expect(pace.onTimeRate).toBe(100);
    expect(pace.average).toBe('3 days');
    expect(pace.bars.map((bar) => bar.punctuality)).toEqual(['on-time', 'no-date']);
  });

  it('shows the latest eight finished tasks, scaled to the slowest of them', () => {
    const tasks = Array.from({ length: 10 }, (_, i) => finished(at(1), at(20), at(i + 1)));
    const { bars } = taskPace(tasks.reverse(), now);
    expect(bars.map((bar) => bar.took)).toEqual(
      [2, 3, 4, 5, 6, 7, 8, 9].map((days) => `${days} days`),
    );
    expect(bars.at(-1)?.height).toBe(100);
  });

  it('words short times', () => {
    expect(taskPace([finished(at(3, 9), null, at(3, 17))], now).average).toBe('Under a day');
    expect(taskPace([finished(at(3), null, at(4))], now).average).toBe('1 day');
  });

  it('has nothing to report on an empty board', () => {
    expect(taskPace([], now)).toEqual({
      onTimeRate: null,
      average: null,
      bars: [],
      oldestOpen: null,
    });
  });

  it('reads dates that localStorage turned into strings', () => {
    const stored: Task[] = JSON.parse(JSON.stringify(createSampleTasks(now)));
    expect(taskPace(stored, now)).toEqual(taskPace(createSampleTasks(now), now));
  });
});

describe('daysBetween', () => {
  it('counts calendar days', () => {
    expect(daysBetween(new Date(2026, 11, 1, 23), new Date(2026, 11, 2, 1))).toBe(1);
    expect(daysBetween(new Date(2026, 11, 2), new Date(2026, 11, 1))).toBe(-1);
  });
});
