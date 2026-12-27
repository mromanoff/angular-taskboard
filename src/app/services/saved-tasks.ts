import { findPerson } from '../data/people';
import { createSampleTasks } from '../data/sample-tasks';
import {
  Comment,
  Subtask,
  Task,
  TASK_PRIORITIES,
  TASK_STATUSES,
  TaskPriority,
  TaskStatus,
} from '../models/task.model';

/**
 * Reads tasks back from JSON, with their dates as real dates again. Storage can hold anything,
 * so a missing or odd value gets a default, and an entry without an id or title is left out.
 * Returns null when there is no list at all.
 */
export function parseTasks(json: string | null): Task[] | null {
  if (!json) return null;
  try {
    const saved: unknown = JSON.parse(json);
    return Array.isArray(saved) ? records(saved).flatMap(toTask) : null;
  } catch {
    return null;
  }
}

type SavedRecord = Record<string, unknown>;

function toTask(saved: SavedRecord): Task[] {
  const { id, title } = saved;
  if (typeof id !== 'string' || typeof title !== 'string') return [];
  const status = TASK_STATUSES.find((s): s is TaskStatus => s === saved['status']) ?? 'todo';
  return [
    {
      id,
      title,
      description: toText(saved['description']),
      priority: TASK_PRIORITIES.find((p): p is TaskPriority => p === saved['priority']) ?? 'medium',
      status,
      dueDate: toDate(saved['dueDate']),
      assigneeId: toAssigneeId(id, saved['assigneeId']),
      createdAt: toDate(saved['createdAt']) ?? new Date(),
      completedAt: status === 'done' ? toDate(saved['completedAt']) : null,
      tags: list(saved['tags']).filter((tag) => typeof tag === 'string'),
      subtasks: records(saved['subtasks']).flatMap(toSubtask),
      comments: records(saved['comments']).flatMap(toComment),
    },
  ];
}

/** Boards saved before tasks had people get the ones the sample tasks have now. */
function toAssigneeId(taskId: string, saved: unknown): string | null {
  if (saved === undefined) {
    return createSampleTasks().find((task) => task.id === taskId)?.assigneeId ?? null;
  }
  return typeof saved === 'string' ? (findPerson(saved)?.id ?? null) : null;
}

function toSubtask({ id, title, completed, createdAt }: SavedRecord): Subtask[] {
  if (typeof id !== 'string' || typeof title !== 'string') return [];
  return [{ id, title, completed: completed === true, createdAt: toDate(createdAt) ?? new Date() }];
}

function toComment({ id, text, author, createdAt }: SavedRecord): Comment[] {
  if (typeof id !== 'string' || typeof text !== 'string') return [];
  return [{ id, text, author: toText(author), createdAt: toDate(createdAt) ?? new Date() }];
}

function list(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function records(value: unknown): SavedRecord[] {
  return list(value).filter(
    (item): item is SavedRecord => typeof item === 'object' && item !== null,
  );
}

function toText(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

function toDate(value: unknown): Date | null {
  if (typeof value !== 'string') return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}
