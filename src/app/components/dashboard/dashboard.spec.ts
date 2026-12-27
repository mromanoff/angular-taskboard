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
    TestBed.configureTestingModule({
      providers: [provideRouter([{ path: 'tasks', children: [] }])],
    });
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

  it('shows what needs attention, and opens the board with those tasks', async () => {
    const cards = [...el.querySelectorAll<HTMLAnchorElement>('.numbers a')];
    const text = (selector: string) =>
      cards.map((card) => card.querySelector(selector)?.textContent?.trim());
    expect(text('strong')).toEqual(['6', '2', '4', '1']);
    expect(text('.note')).toEqual([
      '2 in progress, 4 to do',
      'Oldest added 4 days ago',
      'Next one is tomorrow',
      '1 day late',
    ]);

    // A filter left on from before must not hide any of them
    service.setSearchQuery('nothing matches this');
    const shown = cards.map((card) => {
      card.click();
      return Object.values(service.tasksByStatus()).flat().length;
    });
    expect(shown).toEqual([6, 2, 4, 1]);
    await fixture.whenStable();
  });

  it('says so when nothing needs attention', async () => {
    removeAll();
    newTask({ status: 'done', dueDate: daysFromNow(-3) });
    await fixture.whenStable();
    const notes = [...el.querySelectorAll('.numbers .note')].map((note) => note.textContent);
    expect(notes).toEqual(['All done', 'Nothing started', 'Nothing coming up', 'Nothing is late']);
  });

  it('shows who has the open tasks, and opens the board with them', async () => {
    const rows = () =>
      [...el.querySelectorAll<HTMLAnchorElement>('.team a')].map((row) =>
        [...row.querySelectorAll('div > *')].map((part) => part.textContent).join(' | '),
      );
    expect(rows()).toEqual([
      'Ava Chen | 1 in progress, 1 to do | 2 open',
      'Nina Patel | 2 to do | 2 open | 1 overdue',
      'Leo Marsh | 1 in progress | 1 open',
      'Sam Ortiz | 1 to do | 1 open',
    ]);

    el.querySelectorAll<HTMLAnchorElement>('.team a')[1].click();
    await fixture.whenStable();
    const shown = Object.values(service.tasksByStatus()).flat();
    expect(shown.map((task) => task.id).sort()).toEqual(['task-4', 'task-6']);

    service.updateTaskStatus('task-7', 'done');
    newTask();
    await fixture.whenStable();
    expect(rows().slice(3)).toEqual([
      'Sam Ortiz | Nothing to do | 0 open',
      'Unassigned | 1 to do | 1 open',
    ]);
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
    expect(card.querySelector('dl')).toBeNull();
  });

  it('fades the other statuses while one is pointed at', async () => {
    const faded = () =>
      [...el.querySelectorAll('.progress .faded')].map((item) => item.getAttribute('class'));
    const row = el.querySelector('.progress li.in-progress')!;

    row.dispatchEvent(new MouseEvent('mouseenter'));
    await fixture.whenStable();
    expect(faded()).toEqual(['part faded', 'part faded', 'done faded', 'todo faded']);

    row.dispatchEvent(new MouseEvent('mouseleave'));
    await fixture.whenStable();
    expect(faded()).toEqual([]);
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
