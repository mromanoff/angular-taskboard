import { TestBed } from '@angular/core/testing';
import { TaskService } from './task.service';
import { TaskStatus, TaskPriority } from '../models/task.model';
import { vi, describe, it, expect, beforeEach } from 'vitest';

describe('TaskService', () => {
  let service: TaskService;
  let mockLocalStorage: Record<string, string>;

  beforeEach(() => {
    // Mock localStorage
    mockLocalStorage = {};

    vi.spyOn(Storage.prototype, 'getItem').mockImplementation((key: string) => {
      return mockLocalStorage[key] || null;
    });

    vi.spyOn(Storage.prototype, 'setItem').mockImplementation((key: string, value: string) => {
      mockLocalStorage[key] = value;
    });

    TestBed.configureTestingModule({});
    service = TestBed.inject(TaskService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  describe('Task CRUD Operations', () => {
    it('should get all tasks', () => {
      const tasks = service.getAllTasks();
      expect(tasks).toBeDefined();
      expect(Array.isArray(tasks)).toBe(true);
    });

    it('should add a new task', () => {
      const newTask = {
        title: 'Test Task',
        description: 'Test Description',
        priority: 'high' as TaskPriority,
        status: 'todo' as TaskStatus,
        dueDate: new Date('2025-12-31'),
      };

      const initialCount = service.getAllTasks().length;
      const addedTask = service.addTask(newTask);

      expect(addedTask).toBeDefined();
      expect(addedTask.id).toBeDefined();
      expect(addedTask.title).toBe(newTask.title);
      expect(addedTask.createdAt).toBeDefined();
      expect(service.getAllTasks().length).toBe(initialCount + 1);
    });

    it('should keep who a new task is assigned to', () => {
      const task = { title: 'Test', description: '', priority: 'low', status: 'todo' } as const;
      expect(service.addTask({ ...task, dueDate: null, assigneeId: 'leo' }).assigneeId).toBe('leo');
      expect(service.addTask({ ...task, dueDate: null }).assigneeId).toBeNull();
    });

    it('should get task by id', () => {
      const newTask = service.addTask({
        title: 'Find Me',
        description: 'Test',
        priority: 'medium' as TaskPriority,
        status: 'todo' as TaskStatus,
        dueDate: null,
      });

      const foundTask = service.tasks().find((task) => task.id === newTask.id);
      expect(foundTask).toBeDefined();
      expect(foundTask?.title).toBe('Find Me');
    });

    it('should update a task', () => {
      const task = service.addTask({
        title: 'Original Title',
        description: 'Original Description',
        priority: 'low' as TaskPriority,
        status: 'todo' as TaskStatus,
        dueDate: null,
      });

      const updatedTask = service.updateTask(task.id, {
        title: 'Updated Title',
        priority: 'high' as TaskPriority,
      });

      expect(updatedTask).toBeDefined();
      expect(updatedTask?.title).toBe('Updated Title');
      expect(updatedTask?.priority).toBe('high');
      expect(updatedTask?.description).toBe('Original Description');
    });

    it('should update task status', () => {
      const task = service.addTask({
        title: 'Test',
        description: 'Test',
        priority: 'medium' as TaskPriority,
        status: 'todo' as TaskStatus,
        dueDate: null,
      });

      const updatedTask = service.updateTaskStatus(task.id, 'done');
      expect(updatedTask?.status).toBe('done');
    });

    it('should record when a task is completed and clear it on reopen', () => {
      const task = service.addTask({
        title: 'Test',
        description: 'Test',
        priority: 'medium' as TaskPriority,
        status: 'todo' as TaskStatus,
        dueDate: null,
      });
      expect(task.completedAt).toBeNull();

      const completedAt = service.updateTaskStatus(task.id, 'done')?.completedAt;
      expect(completedAt).toBeInstanceOf(Date);

      // Editing a finished task keeps its completion date
      expect(service.updateTask(task.id, { title: 'Renamed' })?.completedAt).toBe(completedAt);
      expect(service.updateTaskStatus(task.id, 'todo')?.completedAt).toBeNull();
    });

    it('should record the completion date of a task created as done', () => {
      const task = service.addTask({
        title: 'Already finished',
        description: '',
        priority: 'low',
        status: 'done',
        dueDate: null,
      });
      expect(task.completedAt).toBeInstanceOf(Date);
    });

    it('should delete a task', () => {
      const task = service.addTask({
        title: 'To Be Deleted',
        description: 'Test',
        priority: 'low' as TaskPriority,
        status: 'todo' as TaskStatus,
        dueDate: null,
      });

      const initialCount = service.getAllTasks().length;
      service.deleteTask(task.id);

      expect(service.getAllTasks().length).toBe(initialCount - 1);
      expect(service.tasks().find(({ id }) => id === task.id)).toBeUndefined();
    });
  });

  describe('Filtering', () => {
    beforeEach(() => {
      service.getAllTasks().forEach((task) => service.deleteTask(task.id));

      service.addTask({
        title: 'High Priority Todo',
        description: 'Test',
        priority: 'high' as TaskPriority,
        status: 'todo' as TaskStatus,
        dueDate: null,
      });

      service.addTask({
        title: 'Medium Priority In Progress',
        description: 'Test',
        priority: 'medium' as TaskPriority,
        status: 'in-progress' as TaskStatus,
        dueDate: null,
      });

      service.addTask({
        title: 'Low Priority Done',
        description: 'Test',
        priority: 'low' as TaskPriority,
        status: 'done' as TaskStatus,
        dueDate: null,
      });

      service.addTask({
        title: 'Overdue High Priority',
        description: 'Test',
        priority: 'high' as TaskPriority,
        status: 'todo' as TaskStatus,
        dueDate: new Date('2020-01-01'),
      });
    });

    it('should filter by priority', () => {
      service.setFilterPriority('high');
      const tasksByStatus = service.tasksByStatus();
      const allTasks = [...tasksByStatus.todo, ...tasksByStatus.inProgress, ...tasksByStatus.done];

      expect(allTasks.every((task) => task.priority === 'high')).toBe(true);
    });

    it('should filter by status', () => {
      service.setFilterStatus('done');
      const tasksByStatus = service.tasksByStatus();
      const allTasks = [...tasksByStatus.todo, ...tasksByStatus.inProgress, ...tasksByStatus.done];

      expect(allTasks.every((task) => task.status === 'done')).toBe(true);
    });

    it('should show only the tasks that have every chosen tag', () => {
      const add = (title: string, tags: string[]) =>
        service.addTask({
          title,
          description: '',
          priority: 'low',
          status: 'todo',
          dueDate: null,
          tags,
        });
      add('Both', ['design', 'bug']);
      add('One', ['design']);

      service.setFilterTags(['design', 'bug']);
      expect(service.tasksByStatus().todo.map((task) => task.title)).toEqual(['Both']);
    });

    it('should filter overdue tasks', () => {
      service.setFilterDue('overdue');
      const tasksByStatus = service.tasksByStatus();
      const allTasks = [...tasksByStatus.todo, ...tasksByStatus.inProgress, ...tasksByStatus.done];

      const now = new Date();
      allTasks.forEach((task) => {
        if (task.dueDate && task.status !== 'done') {
          expect(new Date(task.dueDate) < now).toBe(true);
        }
      });
    });

    it('should filter open tasks', () => {
      service.setFilterStatus('open');
      const { todo, inProgress, done } = service.tasksByStatus();
      expect([todo.length, inProgress.length, done.length]).toEqual([
        service.taskStats().todo,
        service.taskStats().inProgress,
        0,
      ]);
    });

    it('should clear all filters', () => {
      service.setFilterPriority('high');
      service.setFilterStatus('done');
      service.setFilterDue('overdue');
      service.setSearchQuery('test');

      service.clearFilters();

      expect(service.filterPriority()).toBe('all');
      expect(service.filterStatus()).toBe('all');
      expect(service.filterDue()).toBe('all');
      expect(service.searchQuery()).toBe('');
    });
  });

  describe('Search', () => {
    beforeEach(() => {
      service.getAllTasks().forEach((task) => service.deleteTask(task.id));

      service.addTask({
        title: 'Angular Material Setup',
        description: 'Install and configure Angular Material',
        priority: 'high' as TaskPriority,
        status: 'todo' as TaskStatus,
        dueDate: null,
      });

      service.addTask({
        title: 'Create Components',
        description: 'Build the main dashboard components',
        priority: 'medium' as TaskPriority,
        status: 'in-progress' as TaskStatus,
        dueDate: null,
      });

      service.addTask({
        title: 'Write Tests',
        description: 'Add unit tests for Angular services',
        priority: 'low' as TaskPriority,
        status: 'todo' as TaskStatus,
        dueDate: null,
      });
    });

    it('should search by title', () => {
      service.setSearchQuery('Angular');
      const tasksByStatus = service.tasksByStatus();
      const allTasks = [...tasksByStatus.todo, ...tasksByStatus.inProgress, ...tasksByStatus.done];

      expect(allTasks.length).toBeGreaterThan(0);
      expect(allTasks.some((task) => task.title.toLowerCase().includes('angular'))).toBe(true);
    });

    it('should search by description', () => {
      service.setSearchQuery('dashboard');
      const tasksByStatus = service.tasksByStatus();
      const allTasks = [...tasksByStatus.todo, ...tasksByStatus.inProgress, ...tasksByStatus.done];

      expect(allTasks.length).toBe(1);
      expect(allTasks[0].description?.toLowerCase().includes('dashboard')).toBe(true);
    });

    it('should be case-insensitive', () => {
      service.setSearchQuery('ANGULAR');
      const tasksByStatus = service.tasksByStatus();
      const allTasks = [...tasksByStatus.todo, ...tasksByStatus.inProgress, ...tasksByStatus.done];

      expect(allTasks.length).toBeGreaterThan(0);
    });

    it('should return all tasks when search query is empty', () => {
      const initialCount = service.getAllTasks().length;
      service.setSearchQuery('');

      const tasksByStatus = service.tasksByStatus();
      const filteredCount =
        tasksByStatus.todo.length + tasksByStatus.inProgress.length + tasksByStatus.done.length;

      expect(filteredCount).toBe(initialCount);
    });
  });

  describe('Sorting', () => {
    beforeEach(() => {
      service.getAllTasks().forEach((task) => service.deleteTask(task.id));

      service.addTask({
        title: 'High Priority',
        description: 'Test',
        priority: 'high' as TaskPriority,
        status: 'todo' as TaskStatus,
        dueDate: new Date('2025-12-31'),
      });

      service.addTask({
        title: 'Low Priority',
        description: 'Test',
        priority: 'low' as TaskPriority,
        status: 'todo' as TaskStatus,
        dueDate: new Date('2025-11-30'),
      });

      service.addTask({
        title: 'Medium Priority',
        description: 'Test',
        priority: 'medium' as TaskPriority,
        status: 'todo' as TaskStatus,
        dueDate: new Date('2025-12-15'),
      });
    });

    it('should sort by priority descending', () => {
      service.setSortOption('priority-desc');
      const tasks = service.tasksByStatus().todo;

      expect(tasks[0].priority).toBe('high');
      expect(tasks[tasks.length - 1].priority).toBe('low');
    });

    it('should sort by priority ascending', () => {
      service.setSortOption('priority-asc');
      const tasks = service.tasksByStatus().todo;

      expect(tasks[0].priority).toBe('low');
      expect(tasks[tasks.length - 1].priority).toBe('high');
    });

    it('should sort by due date, with undated tasks last either way', () => {
      service.addTask({
        title: 'Undated',
        description: '',
        priority: 'low',
        status: 'todo',
        dueDate: null,
      });
      const titles = () => service.tasksByStatus().todo.map((task) => task.title);

      service.setSortOption('due-date-asc');
      expect(titles()).toEqual(['Low Priority', 'Medium Priority', 'High Priority', 'Undated']);
      service.setSortOption('due-date-desc');
      expect(titles()).toEqual(['High Priority', 'Medium Priority', 'Low Priority', 'Undated']);
    });

    it('should sort by the date a task was created', () => {
      service.getAllTasks().forEach((task) => service.deleteTask(task.id));
      vi.useFakeTimers();
      for (const day of ['02', '01', '03']) {
        vi.setSystemTime(`2026-01-${day}`);
        service.addTask({
          title: day,
          description: '',
          priority: 'low',
          status: 'todo',
          dueDate: null,
        });
      }
      vi.useRealTimers();
      const titles = () => service.tasksByStatus().todo.map((task) => task.title);

      service.setSortOption('created-asc');
      expect(titles()).toEqual(['01', '02', '03']);
      service.setSortOption('created-desc');
      expect(titles()).toEqual(['03', '02', '01']);
    });
  });

  describe('Own order', () => {
    const ids = () => service.tasksByStatus().todo.map((task) => task.id);

    it('should start from the order on screen and move only that task', () => {
      service.setSortOption('due-date-asc');
      const [first, second, third, fourth] = ids();
      service.placeTask(fourth, second);
      expect(service.sortOption()).toBe('manual');
      expect(ids()).toEqual([first, fourth, second, third]);
      service.placeTask(first, null);
      expect(ids()).toEqual([fourth, second, third, first]);
    });

    it('should leave the tasks a filter hides in their order', () => {
      service.setSortOption('manual');
      service.setFilterPriority('low');
      const [first, second] = ids();
      const hidden = () => service.tasks().filter((task) => task.priority !== 'low');
      const before = hidden();
      service.placeTask(second, first);
      expect(ids()).toEqual([second, first]);
      expect(hidden()).toEqual(before);
    });

    it('should still be there after a reload', () => {
      const [first, second] = ids();
      service.placeTask(second, first);
      const order = ids();
      TestBed.tick();

      TestBed.resetTestingModule();
      service = TestBed.inject(TaskService);
      expect(service.sortOption()).toBe('manual');
      expect(ids()).toEqual(order);
    });

    it('should ignore a saved sort option it does not know', () => {
      mockLocalStorage['angular-taskboard-sort'] = 'by-mood';
      TestBed.resetTestingModule();
      expect(TestBed.inject(TaskService).sortOption()).toBe('priority-desc');
    });
  });

  describe('Task Statistics', () => {
    beforeEach(() => {
      service.getAllTasks().forEach((task) => service.deleteTask(task.id));
    });

    it('should calculate correct task statistics', () => {
      service.addTask({
        title: 'Todo Task',
        description: 'Test',
        priority: 'high' as TaskPriority,
        status: 'todo' as TaskStatus,
        dueDate: null,
      });

      service.addTask({
        title: 'In Progress Task',
        description: 'Test',
        priority: 'medium' as TaskPriority,
        status: 'in-progress' as TaskStatus,
        dueDate: null,
      });

      service.addTask({
        title: 'Done Task',
        description: 'Test',
        priority: 'low' as TaskPriority,
        status: 'done' as TaskStatus,
        dueDate: null,
      });

      const stats = service.taskStats();
      expect(stats.total).toBe(3);
      expect(stats.todo).toBe(1);
      expect(stats.inProgress).toBe(1);
      expect(stats.done).toBe(1);
    });

    it('should count overdue tasks correctly', () => {
      service.addTask({
        title: 'Overdue Task',
        description: 'Test',
        priority: 'high' as TaskPriority,
        status: 'todo' as TaskStatus,
        dueDate: new Date('2020-01-01'),
      });

      service.addTask({
        title: 'Not Overdue',
        description: 'Test',
        priority: 'medium' as TaskPriority,
        status: 'todo' as TaskStatus,
        dueDate: new Date('2030-01-01'),
      });

      const stats = service.taskStats();
      expect(stats.overdue).toBe(1);
    });
  });

  describe('Saving', () => {
    const KEY = 'angular-taskboard-tasks-v3';
    const titles = () => service.tasks().map((task) => task.title);
    const reload = () => {
      TestBed.tick();
      TestBed.resetTestingModule();
      service = TestBed.inject(TaskService);
    };
    const add = (title: string) =>
      service.addTask({
        title,
        description: '',
        priority: 'high',
        status: 'todo',
        dueDate: new Date(2026, 0, 5),
      });

    it('should bring everything back after a reload', () => {
      add('Save me');
      const before = service.tasks();
      reload();
      expect(service.tasks()).toEqual(before);
      expect(service.tasks()).not.toBe(before);
    });

    it('should stay empty after a reload once every task is deleted', () => {
      service.tasks().forEach((task) => service.deleteTask(task.id));
      reload();
      expect(service.tasks()).toEqual([]);
    });

    it('should take over what another tab saves, and not save it again', () => {
      const saved = JSON.stringify([{ id: 'a', title: 'From another tab' }]);
      TestBed.tick();
      const setItem = vi.mocked(Storage.prototype.setItem).mockClear();
      window.dispatchEvent(new StorageEvent('storage', { key: KEY, newValue: saved }));
      TestBed.tick();
      expect(titles()).toEqual(['From another tab']);
      expect(setItem).not.toHaveBeenCalled();

      add('From this tab');
      reload();
      expect(titles()).toEqual(['From another tab', 'From this tab']);
    });

    it('should ignore other keys, and storage being cleared', () => {
      const before = service.tasks();
      window.dispatchEvent(new StorageEvent('storage', { key: 'app-theme', newValue: '[]' }));
      window.dispatchEvent(new StorageEvent('storage', { key: null, newValue: null }));
      expect(service.tasks()).toBe(before);
    });

    it('should keep working when the browser blocks storage', () => {
      const denied = () => {
        throw new DOMException('denied', 'SecurityError');
      };
      vi.mocked(Storage.prototype.getItem).mockImplementation(denied);
      vi.mocked(Storage.prototype.setItem).mockImplementation(denied);
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
      reload();
      add('Not saved');
      TestBed.tick();
      expect(titles()).toContain('Not saved');
      expect(warn).toHaveBeenCalled();
      warn.mockRestore();
    });
  });

  describe('TasksByStatus', () => {
    beforeEach(() => {
      service.getAllTasks().forEach((task) => service.deleteTask(task.id));
    });

    it('should group tasks by status correctly', () => {
      service.addTask({
        title: 'Todo 1',
        description: 'Test',
        priority: 'high' as TaskPriority,
        status: 'todo' as TaskStatus,
        dueDate: null,
      });

      service.addTask({
        title: 'Todo 2',
        description: 'Test',
        priority: 'medium' as TaskPriority,
        status: 'todo' as TaskStatus,
        dueDate: null,
      });

      service.addTask({
        title: 'In Progress',
        description: 'Test',
        priority: 'high' as TaskPriority,
        status: 'in-progress' as TaskStatus,
        dueDate: null,
      });

      service.addTask({
        title: 'Done',
        description: 'Test',
        priority: 'low' as TaskPriority,
        status: 'done' as TaskStatus,
        dueDate: null,
      });

      const tasksByStatus = service.tasksByStatus();

      expect(tasksByStatus.todo.length).toBe(2);
      expect(tasksByStatus.inProgress.length).toBe(1);
      expect(tasksByStatus.done.length).toBe(1);
    });
  });
});
