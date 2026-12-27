import { computed, DestroyRef, effect, inject, Injectable, signal } from '@angular/core';
import { createSampleTasks } from '../data/sample-tasks';
import { isDueSoon, isOverdue, Task, TaskPriority, TaskStatus } from '../models/task.model';
import { readStorage, writeStorage } from '../shared/storage';
import { parseTasks } from './saved-tasks';

export type StatusFilter = TaskStatus | 'open' | 'all';
export type DueFilter = 'overdue' | 'soon' | 'all';
/** A person's id, 'nobody' for tasks without one, or 'all'. */
export type AssigneeFilter = string;
export const SORT_OPTIONS = [
  /** The order of the list itself, which dragging a card changes. */
  'manual',
  'priority-desc',
  'priority-asc',
  'due-date-asc',
  'due-date-desc',
  'created-desc',
  'created-asc',
] as const;
export type SortOption = (typeof SORT_OPTIONS)[number];

// Changing the number leaves boards saved in browsers behind. v2: tasks carry `completedAt`.
// v3: new sample tasks, which are saved on the first visit and would otherwise never be replaced.
const STORAGE_KEY = 'angular-taskboard-tasks-v3';
const SORT_KEY = 'angular-taskboard-sort';

@Injectable({
  providedIn: 'root',
})
export class TaskService {
  /** The list as storage has it. Only a list that differs from it is saved. */
  private savedTasks = parseTasks(readStorage(STORAGE_KEY));

  // An empty list was emptied by the visitor, so only a missing one gets the samples
  private readonly tasksSignal = signal<Task[]>(this.savedTasks ?? createSampleTasks());

  constructor() {
    effect(() => {
      const tasks = this.tasksSignal();
      if (tasks === this.savedTasks) return;
      writeStorage(STORAGE_KEY, JSON.stringify(tasks));
      this.savedTasks = tasks;
    });

    // Runs when another tab saves. Without it, the next change here would undo the one made there.
    const onStorage = (event: StorageEvent) => {
      const tasks = event.key === STORAGE_KEY ? parseTasks(event.newValue) : null;
      if (!tasks) return;
      this.savedTasks = tasks;
      this.tasksSignal.set(tasks);
    };
    window.addEventListener('storage', onStorage);
    inject(DestroyRef).onDestroy(() => window.removeEventListener('storage', onStorage));
  }

  // Filter and sort state
  private readonly filterPrioritySignal = signal<TaskPriority | 'all'>('all');
  private readonly filterStatusSignal = signal<StatusFilter>('all');
  private readonly filterDueSignal = signal<DueFilter>('all');
  private readonly filterAssigneeSignal = signal<AssigneeFilter>('all');
  private readonly filterTagsSignal = signal<string[]>([]);
  private readonly sortOptionSignal = signal<SortOption>(savedSortOption());
  private readonly searchQuerySignal = signal<string>('');

  readonly tasks = this.tasksSignal.asReadonly();
  readonly filterPriority = this.filterPrioritySignal.asReadonly();
  readonly filterStatus = this.filterStatusSignal.asReadonly();
  readonly filterDue = this.filterDueSignal.asReadonly();
  readonly filterAssignee = this.filterAssigneeSignal.asReadonly();
  readonly filterTags = this.filterTagsSignal.asReadonly();
  readonly sortOption = this.sortOptionSignal.asReadonly();
  readonly searchQuery = this.searchQuerySignal.asReadonly();

  /** How many kinds of filter are on, search included. */
  readonly activeFilterCount = computed(
    () =>
      [
        this.filterPrioritySignal() !== 'all',
        this.filterStatusSignal() !== 'all',
        this.filterDueSignal() !== 'all',
        this.filterAssigneeSignal() !== 'all',
        this.filterTagsSignal().length > 0,
        this.searchQuerySignal().trim() !== '',
      ].filter(Boolean).length,
  );

  // Filtered and sorted tasks
  private readonly filteredAndSortedTasks = computed(() => {
    let tasks = this.tasksSignal();
    const filterPriority = this.filterPrioritySignal();
    const filterStatus = this.filterStatusSignal();
    const filterDue = this.filterDueSignal();
    const filterAssignee = this.filterAssigneeSignal();
    const filterTags = this.filterTagsSignal();
    const sortOption = this.sortOptionSignal();
    const searchQuery = this.searchQuerySignal().toLowerCase().trim();

    // Apply filters
    if (filterPriority !== 'all') {
      tasks = tasks.filter((task) => task.priority === filterPriority);
    }

    if (filterStatus === 'open') {
      tasks = tasks.filter((task) => task.status !== 'done');
    } else if (filterStatus !== 'all') {
      tasks = tasks.filter((task) => task.status === filterStatus);
    }

    if (filterDue !== 'all') {
      const isDue = filterDue === 'overdue' ? isOverdue : isDueSoon;
      tasks = tasks.filter((task) => isDue(task));
    }

    if (filterAssignee !== 'all') {
      const assigneeId = filterAssignee === 'nobody' ? null : filterAssignee;
      tasks = tasks.filter((task) => (task.assigneeId ?? null) === assigneeId);
    }

    // Apply tag filter
    if (filterTags.length > 0) {
      tasks = tasks.filter((task) => filterTags.every((tag) => task.tags?.includes(tag) || false));
    }

    // Apply search filter
    if (searchQuery) {
      tasks = tasks.filter((task) => {
        const titleMatch = task.title.toLowerCase().includes(searchQuery);
        const descriptionMatch = task.description?.toLowerCase().includes(searchQuery);
        const tagsMatch =
          task.tags?.some((tag) => tag.toLowerCase().includes(searchQuery)) || false;
        return titleMatch || descriptionMatch || tagsMatch;
      });
    }

    return sortTasks(tasks, sortOption);
  });

  readonly tasksByStatus = computed(() => {
    const tasks = this.filteredAndSortedTasks();
    return {
      todo: tasks.filter((task) => task.status === 'todo'),
      inProgress: tasks.filter((task) => task.status === 'in-progress'),
      done: tasks.filter((task) => task.status === 'done'),
    };
  });

  readonly taskStats = computed(() => {
    const tasks = this.tasksSignal();
    return {
      total: tasks.length,
      todo: tasks.filter((task) => task.status === 'todo').length,
      inProgress: tasks.filter((task) => task.status === 'in-progress').length,
      done: tasks.filter((task) => task.status === 'done').length,
      overdue: tasks.filter((task) => isOverdue(task)).length,
    };
  });

  getAllTasks(): Task[] {
    return this.tasksSignal();
  }

  addTask(taskData: Omit<Task, 'id' | 'createdAt' | 'completedAt'>): Task {
    const newTask: Task = {
      title: taskData.title,
      description: taskData.description,
      priority: taskData.priority,
      status: taskData.status,
      dueDate: taskData.dueDate,
      assigneeId: taskData.assigneeId ?? null,
      tags: taskData.tags || [],
      subtasks: taskData.subtasks || [],
      comments: taskData.comments || [],
      id: crypto.randomUUID(),
      createdAt: new Date(),
      completedAt: taskData.status === 'done' ? new Date() : null,
    };

    this.tasksSignal.update((tasks) => [...tasks, newTask]);
    return newTask;
  }

  updateTask(
    id: string,
    updates: Partial<Omit<Task, 'id' | 'createdAt' | 'completedAt'>>,
  ): Task | undefined {
    let updatedTask: Task | undefined;

    this.tasksSignal.update((tasks) =>
      tasks.map((task) => {
        if (task.id === id) {
          updatedTask = { ...task, ...updates };
          if (updatedTask.status !== task.status) {
            updatedTask.completedAt = updatedTask.status === 'done' ? new Date() : null;
          }
          return updatedTask;
        }
        return task;
      }),
    );

    return updatedTask;
  }

  deleteTask(id: string): void {
    this.tasksSignal.update((tasks) => tasks.filter((task) => task.id !== id));
  }

  /** Puts a deleted task back where it was. */
  restoreTask(task: Task, index: number): void {
    this.tasksSignal.update((tasks) => [...tasks.slice(0, index), task, ...tasks.slice(index)]);
  }

  updateTaskStatus(id: string, status: TaskStatus): Task | undefined {
    return this.updateTask(id, { status });
  }

  /**
   * Puts a task before another one, or last without one. The board switches to the visitor's own
   * order for it, starting from the order on screen.
   */
  placeTask(id: string, before: string | null): void {
    this.tasksSignal.update((tasks) => {
      const task = tasks.find((task) => task.id === id);
      if (!task || id === before) return tasks;
      const others = sortTasks(tasks, this.sortOptionSignal()).filter((other) => other !== task);
      const index = others.findIndex((other) => other.id === before);
      others.splice(index === -1 ? others.length : index, 0, task);
      return others;
    });
    this.setSortOption('manual');
  }

  setFilterPriority(priority: TaskPriority | 'all'): void {
    this.filterPrioritySignal.set(priority);
  }

  setFilterStatus(status: StatusFilter): void {
    this.filterStatusSignal.set(status);
  }

  setFilterDue(due: DueFilter): void {
    this.filterDueSignal.set(due);
  }

  setFilterAssignee(assignee: AssigneeFilter): void {
    this.filterAssigneeSignal.set(assignee);
  }

  setSortOption(option: SortOption): void {
    this.sortOptionSignal.set(option);
    writeStorage(SORT_KEY, option);
  }

  setSearchQuery(query: string): void {
    this.searchQuerySignal.set(query);
  }

  setFilterTags(tags: string[]): void {
    this.filterTagsSignal.set(tags);
  }

  clearFilters(): void {
    this.filterPrioritySignal.set('all');
    this.filterStatusSignal.set('all');
    this.filterDueSignal.set('all');
    this.filterAssigneeSignal.set('all');
    this.filterTagsSignal.set([]);
    this.searchQuerySignal.set('');
  }

  /** Filters by nothing but these, so a link to the board shows exactly the tasks it counted. */
  showOnly(filters: { status?: StatusFilter; due?: DueFilter; assignee?: AssigneeFilter }): void {
    this.clearFilters();
    this.filterStatusSignal.set(filters.status ?? 'all');
    this.filterDueSignal.set(filters.due ?? 'all');
    this.filterAssigneeSignal.set(filters.assignee ?? 'all');
  }

  // Get all unique tags from all tasks
  readonly allTags = computed(() => {
    const tasks = this.tasksSignal();
    const tagSet = new Set<string>();
    tasks.forEach((task) => {
      task.tags?.forEach((tag) => tagSet.add(tag));
    });
    return Array.from(tagSet).sort();
  });
}

function savedSortOption(): SortOption {
  const saved = readStorage(SORT_KEY);
  return SORT_OPTIONS.find((option) => option === saved) ?? 'priority-desc';
}

const PRIORITY_ORDER: Record<TaskPriority, number> = { high: 3, medium: 2, low: 1 };

/** Always a new list. Tasks that tie keep the order they had. */
function sortTasks(tasks: Task[], option: SortOption): Task[] {
  const sorted = [...tasks];
  switch (option) {
    case 'manual':
      return sorted;
    case 'priority-desc':
      return sorted.sort((a, b) => PRIORITY_ORDER[b.priority] - PRIORITY_ORDER[a.priority]);
    case 'priority-asc':
      return sorted.sort((a, b) => PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority]);
    case 'due-date-asc':
      return sorted.sort((a, b) => {
        if (!a.dueDate || !b.dueDate) return Number(!a.dueDate) - Number(!b.dueDate);
        return a.dueDate.getTime() - b.dueDate.getTime();
      });
    case 'due-date-desc':
      return sorted.sort((a, b) => {
        if (!a.dueDate || !b.dueDate) return Number(!a.dueDate) - Number(!b.dueDate);
        return b.dueDate.getTime() - a.dueDate.getTime();
      });
    case 'created-asc':
      return sorted.sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
    case 'created-desc':
      return sorted.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }
}
