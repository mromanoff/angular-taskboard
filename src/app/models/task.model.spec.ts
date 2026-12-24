import { describe, expect, it } from 'vitest';
import { createSampleTasks } from '../data/sample-tasks';
import { isOverdue } from './task.model';

describe('isOverdue', () => {
  const [, , open] = createSampleTasks();
  const now = new Date(2026, 11, 23, 15, 0);
  const due = (day: number) => ({ ...open, dueDate: new Date(2026, 11, day) });

  it('starts the day after the due date', () => {
    expect(isOverdue(due(22), now)).toBe(true);
    expect(isOverdue(due(23), now)).toBe(false);
    expect(isOverdue(due(24), now)).toBe(false);
  });

  it('never applies to finished or undated tasks', () => {
    expect(isOverdue({ ...due(1), status: 'done' }, now)).toBe(false);
    expect(isOverdue({ ...open, dueDate: null }, now)).toBe(false);
  });
});
