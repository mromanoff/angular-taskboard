import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Task } from '../../models/task.model';
import { TaskService } from '../../services/task.service';
import { ThemeService } from '../../services/theme.service';
import { Dashboard } from './dashboard';

describe('Dashboard', () => {
  let fixture: ComponentFixture<Dashboard>;
  let dashboard: Dashboard;
  let service: TaskService;
  let el: HTMLElement;

  const newTask = (overrides: Partial<Task> = {}) =>
    service.addTask({
      title: 'Task',
      description: 'A task for the test',
      priority: 'medium',
      status: 'todo',
      dueDate: null,
      ...overrides,
    });

  const daysFromNow = (days: number) => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate() + days);
  };

  beforeEach(async () => {
    localStorage.clear();
    // jsdom has no canvas. Chart.js logs that and skips drawing, which is fine here.
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    service = TestBed.inject(TaskService);
    fixture = TestBed.createComponent(Dashboard);
    dashboard = fixture.componentInstance;
    el = fixture.nativeElement;
    await fixture.whenStable();
  });

  const removeAll = () => service.getAllTasks().forEach((task) => service.deleteTask(task.id));

  it('sums up the sample board', () => {
    expect(el.querySelector('.progress h2')?.textContent).toContain('2 of 8 tasks done');
    expect(dashboard.completionRate()).toBe(25);
    expect(dashboard.progress().map((part) => part.count)).toEqual([2, 1, 5]);
  });

  it('rounds the completion rate', () => {
    removeAll();
    newTask({ status: 'done' });
    newTask();
    newTask();
    expect(dashboard.completionRate()).toBe(33);
  });

  it('points to the board when there are no tasks', async () => {
    removeAll();
    await fixture.whenStable();
    expect(dashboard.completionRate()).toBe(0);
    expect(el.querySelector('a')?.textContent).toBe('Add your first task');
    expect(el.querySelector('canvas')).toBeNull();
  });

  it('lists open tasks by due date and flags the overdue ones', () => {
    removeAll();
    newTask({ title: 'Later', dueDate: daysFromNow(4) });
    newTask({ title: 'Today', dueDate: daysFromNow(0) });
    newTask({ title: 'Late', dueDate: daysFromNow(-1) });
    newTask({ title: 'Finished', dueDate: daysFromNow(-2), status: 'done' });
    newTask({ title: 'No date' });

    expect(dashboard.dueNext().map((task) => [task.title, task.overdue])).toEqual([
      ['Late', true],
      ['Today', false],
      ['Later', false],
    ]);
  });

  it('charts tasks on the days they were created and completed', () => {
    // From the sample data: completed four and two days ago
    const [created, completed] = dashboard.activityData().datasets;
    expect(created.data).toEqual([1, 1, 2, 1, 1, 1, 1]);
    expect(completed.data).toEqual([0, 0, 1, 0, 1, 0, 0]);
    expect(dashboard.activityData().labels).toHaveLength(7);
  });

  it('updates the activity chart when a task is completed', () => {
    service.updateTaskStatus('task-3', 'done');
    expect(dashboard.activityData().datasets[1].data.at(-1)).toBe(1);
  });

  it('counts only open tasks by priority', () => {
    expect(dashboard.priorityData().datasets[0].data).toEqual([1, 3, 2]);
  });

  it('recolors the charts when the theme changes', () => {
    const theme = TestBed.inject(ThemeService);
    theme.setTheme('light');
    const light = dashboard.activityData().datasets[1].backgroundColor;
    theme.setTheme('dark');
    expect(dashboard.activityData().datasets[1].backgroundColor).not.toBe(light);
  });
});
