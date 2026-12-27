export const TASK_PRIORITIES = ['low', 'medium', 'high'] as const;
export const TASK_STATUSES = ['todo', 'in-progress', 'done'] as const;

export type TaskPriority = (typeof TASK_PRIORITIES)[number];
export type TaskStatus = (typeof TASK_STATUSES)[number];

export interface Subtask {
  id: string;
  title: string;
  completed: boolean;
  createdAt: Date;
}

export interface Comment {
  id: string;
  text: string;
  author: string;
  createdAt: Date;
}

export interface Task {
  id: string;
  title: string;
  description: string;
  priority: TaskPriority;
  status: TaskStatus;
  dueDate: Date | null;
  /** The id of one of the `PEOPLE`. */
  assigneeId?: string | null;
  createdAt: Date;
  /** Set by TaskService when the task moves to done, cleared when it is reopened. */
  completedAt?: Date | null;
  tags?: string[];
  subtasks?: Subtask[];
  comments?: Comment[];
}

/** A task is overdue from the day after its due date, so one due today is still on time. */
export function isOverdue(task: Task, now = new Date()): boolean {
  if (!task.dueDate || task.status === 'done') return false;
  return task.dueDate < startOfDay(now, 0);
}

/** An open task due today or in the next seven days. One that is overdue doesn't count. */
export function isDueSoon(task: Task, now = new Date()): boolean {
  if (!task.dueDate || task.status === 'done') return false;
  return task.dueDate >= startOfDay(now, 0) && task.dueDate < startOfDay(now, 8);
}

function startOfDay(now: Date, offset: number): Date {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset);
}
