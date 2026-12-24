import { describe, expect, it } from 'vitest';
import { createSampleTasks } from '../../data/sample-tasks';
import { Task } from '../../models/task.model';
import { activityPeriods } from './activity';

describe('activityPeriods', () => {
  const now = new Date(2026, 11, 23, 15, 0);
  const [sample] = createSampleTasks(now);
  const task = (createdAt: Date, completedAt: Date | null = null): Task => ({
    ...sample,
    createdAt,
    completedAt,
  });
  const values = (tasks: Task[]) =>
    activityPeriods(tasks, now).map((period) => period.series.map((series) => series.values));

  it('puts the sample tasks on the days they were created and completed', () => {
    const [[created, completed]] = values(createSampleTasks(now));
    expect(created).toEqual([1, 1, 2, 1, 1, 1, 1]);
    expect(completed).toEqual([0, 0, 1, 0, 1, 0, 0]);
  });

  it('labels each point', () => {
    const [week, month, year] = activityPeriods([], now).map((period) => period.points);
    expect(week.at(-1)).toEqual({ label: 'Wed', name: 'Wed, Dec 23' });
    expect(month[0]).toEqual({ label: '11/24', name: 'Nov 24 to Nov 26' });
    expect(month.at(-1)).toEqual({ label: '12/21', name: 'Dec 21 to Dec 23' });
    expect(year[0]).toEqual({ label: 'Jan', name: 'January 2026' });
  });

  it('counts a task late today, and leaves out what falls before each period', () => {
    const [week, month, year] = values([
      task(new Date(2026, 11, 23, 23, 59)),
      task(new Date(2026, 11, 16, 23, 59)),
      task(new Date(2026, 10, 23)),
      task(new Date(2025, 11, 31)),
    ]).map(([created]) => created.reduce((sum, count) => sum + count, 0));
    expect([week, month, year]).toEqual([1, 2, 3]);
  });

  it('compares completed tasks with the period before', () => {
    const [week] = activityPeriods(
      [new Date(2026, 11, 22), new Date(2026, 11, 16), new Date(2026, 11, 10)].map((date) =>
        task(date, date),
      ),
      now,
    );
    expect([week.value, week.change]).toEqual([1, -1]);
  });

  it('reads dates that localStorage turned into strings', () => {
    const stored: Task[] = JSON.parse(JSON.stringify(createSampleTasks(now)));
    expect(values(stored)).toEqual(values(createSampleTasks(now)));
  });
});
