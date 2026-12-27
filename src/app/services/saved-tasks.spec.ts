import { describe, expect, it } from 'vitest';
import { createSampleTasks } from '../data/sample-tasks';
import { parseTasks } from './saved-tasks';

describe('parseTasks', () => {
  it('gives back the same tasks, with real dates', () => {
    const tasks = createSampleTasks();
    expect(parseTasks(JSON.stringify(tasks))).toEqual(tasks);
  });

  it('tells an empty list from a missing or broken one', () => {
    expect(parseTasks('[]')).toEqual([]);
    expect(parseTasks(null)).toBeNull();
    expect(parseTasks('{"length":1}')).toBeNull();
    expect(parseTasks('[{"id":')).toBeNull();
  });

  it('leaves out what is not a task and fills in what is missing', () => {
    const saved = [
      null,
      'text',
      { title: 'No id' },
      { id: 'a', title: 'Bare' },
      {
        id: 'b',
        title: 'Odd',
        priority: 'urgent',
        status: 'done',
        dueDate: 'garbage',
        createdAt: '2026-01-02T00:00:00.000Z',
        tags: ['ok', 3],
        subtasks: [null, { id: 's', title: 'Step' }],
        comments: 'none',
      },
    ];
    expect(parseTasks(JSON.stringify(saved))).toEqual([
      {
        id: 'a',
        title: 'Bare',
        description: '',
        priority: 'medium',
        status: 'todo',
        dueDate: null,
        createdAt: expect.any(Date),
        completedAt: null,
        tags: [],
        subtasks: [],
        comments: [],
      },
      expect.objectContaining({
        priority: 'medium',
        status: 'done',
        dueDate: null,
        createdAt: new Date('2026-01-02T00:00:00.000Z'),
        tags: ['ok'],
        subtasks: [{ id: 's', title: 'Step', completed: false, createdAt: expect.any(Date) }],
        comments: [],
      }),
    ]);
  });
});
