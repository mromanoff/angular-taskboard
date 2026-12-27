import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { beforeEach, describe, expect, it } from 'vitest';
import { Task } from '../../models/task.model';
import { TaskService } from '../../services/task.service';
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
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    service = TestBed.inject(TaskService);
    fixture = TestBed.createComponent(Dashboard);
    dashboard = fixture.componentInstance;
    el = fixture.nativeElement;
    await fixture.whenStable();
  });

  const removeAll = () => service.getAllTasks().forEach((task) => service.deleteTask(task.id));

  it('sums up the sample board', () => {
    expect(el.querySelector('.progress p')?.textContent).toMatch(/57%\s+8 of 14 tasks done/);
    expect(dashboard.completionRate()).toBe(57);
    expect(dashboard.progress().map((part) => part.count)).toEqual([8, 2, 4]);
  });

  it('shows how many tasks were finished on time', async () => {
    const card = el.querySelector('.pace')!;
    expect(card.querySelector('.headline')?.textContent).toMatch(/75%\s+finished on time/);
    expect(card.querySelectorAll('.bars li')).toHaveLength(8);
    expect(card.querySelectorAll('.bars .late')).toHaveLength(2);

    removeAll();
    newTask({ title: 'Only one' });
    await fixture.whenStable();
    expect(card.querySelector('.bars')).toBeNull();
    expect(card.textContent).toContain('Finish a task');
    expect(card.querySelector('dl')?.textContent).toMatch(/Only one\s*Under a day/);
  });

  it('fades the other statuses while one is pointed at', async () => {
    const faded = () =>
      [...el.querySelectorAll('.progress .faded')].map((item) => item.getAttribute('class'));
    const row = el.querySelector('.progress li.in-progress')!;

    row.dispatchEvent(new MouseEvent('mouseenter'));
    await fixture.whenStable();
    expect(faded()).toEqual(['done faded', 'todo faded', 'done faded', 'todo faded']);

    row.dispatchEvent(new MouseEvent('mouseleave'));
    await fixture.whenStable();
    expect(faded()).toEqual([]);
  });

  it('splits the half circle between the statuses that have tasks', () => {
    expect(dashboard.arcs().map((arc) => arc.status)).toEqual(['done', 'in-progress', 'todo']);
    const last = dashboard.arcs()[2];
    expect(last.start + last.length).toBeCloseTo(100);

    removeAll();
    newTask();
    expect(dashboard.arcs()).toEqual([{ status: 'todo', start: 0, length: 100 }]);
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
    expect(el.querySelector('app-stats-chart')).toBeNull();
  });

  it('lists open tasks by due date and flags the overdue ones', () => {
    removeAll();
    newTask({ title: 'Later', dueDate: daysFromNow(4) });
    newTask({ title: 'Today', dueDate: daysFromNow(0), status: 'in-progress' });
    newTask({ title: 'Late', dueDate: daysFromNow(-1) });
    newTask({ title: 'Finished', dueDate: daysFromNow(-2), status: 'done' });
    newTask({ title: 'No date' });

    expect(dashboard.dueNext().map((task) => [task.title, task.icon, task.dueIn])).toEqual([
      ['Late', 'event_busy', '1 day overdue'],
      ['Today', 'timelapse', 'today'],
      ['Later', 'radio_button_unchecked', 'in 4 days'],
    ]);
  });

  it('updates the activity chart when a task is completed', async () => {
    const headline = () => el.querySelector('app-stats-chart .headline strong')?.textContent;
    expect(headline()).toBe('3');
    service.updateTaskStatus('task-3', 'done');
    await fixture.whenStable();
    expect(headline()).toBe('4');
    expect(dashboard.activity()[0].series[1].values.at(-1)).toBe(1);
  });

  it('counts only open tasks by priority', () => {
    expect(dashboard.openByPriority().map((row) => row.count)).toEqual([1, 3, 2]);
    expect(dashboard.openByPriority()[1].share).toBe(50);
  });
});
