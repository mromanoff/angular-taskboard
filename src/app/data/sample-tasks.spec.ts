import { describe, expect, it } from 'vitest';
import { createSampleTasks } from './sample-tasks';

describe('createSampleTasks', () => {
  // Years apart and across a month boundary: the board must look the same on any day.
  it.each([new Date(2026, 0, 2, 9), new Date(2031, 6, 31, 23, 30)])(
    'has exactly one overdue task on %s',
    (now) => {
      const overdue = createSampleTasks(now).filter(
        (task) => task.status !== 'done' && task.dueDate! < now,
      );

      expect(overdue.map((task) => task.id)).toEqual(['task-4']);
    },
  );

  it('never dates anything created or completed in the future', () => {
    const now = new Date(2026, 0, 2, 9);

    for (const task of createSampleTasks(now)) {
      expect(task.createdAt.getTime()).toBeLessThanOrEqual(now.getTime());
      expect(task.status === 'done').toBe(!!task.completedAt);
      if (task.completedAt) {
        expect(task.completedAt.getTime()).toBeGreaterThanOrEqual(task.createdAt.getTime());
        expect(task.completedAt.getTime()).toBeLessThanOrEqual(now.getTime());
      }
    }
  });
});
