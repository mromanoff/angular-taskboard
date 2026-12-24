import { CdkDragDrop } from '@angular/cdk/drag-drop';
import { HarnessLoader } from '@angular/cdk/testing';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { MatSelectHarness } from '@angular/material/select/testing';
import { of } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Task } from '../../models/task.model';
import { TaskService } from '../../services/task.service';
import { TaskFormResult } from '../task-form-dialog/task-form-dialog';
import { Tasks } from './tasks';

describe('Tasks', () => {
  let fixture: ComponentFixture<Tasks>;
  let service: TaskService;
  let loader: HarnessLoader;
  let el: HTMLElement;

  const columns = () => Array.from(el.querySelectorAll('.column'));
  const titles = (column: number) =>
    Array.from(columns()[column].querySelectorAll('h3')).map((t) => t.textContent?.trim());
  const clickButton = (label: string) =>
    el.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)!.click();

  beforeEach(async () => {
    localStorage.clear();
    fixture = TestBed.createComponent(Tasks);
    service = TestBed.inject(TaskService);
    loader = TestbedHarnessEnvironment.loader(fixture);
    el = fixture.nativeElement;
    await fixture.whenStable();
  });

  afterEach(() => vi.restoreAllMocks());

  it('puts each task in the column for its status', () => {
    expect(columns().map((_, i) => titles(i).length)).toEqual([5, 1, 2]);
    expect(titles(1)).toEqual(['Implement task service']);
  });

  it('moves a task when its action button is clicked', async () => {
    clickButton('Complete: Implement task service');
    await fixture.whenStable();

    expect(titles(1)).toEqual([]);
    expect(titles(2)).toContain('Implement task service');
  });

  it('changes the status when a task is dropped on another column', async () => {
    const [task] = service.tasksByStatus().inProgress;
    const from = { data: [task] };

    fixture.componentInstance.drop(
      {
        previousContainer: from,
        container: { data: [] },
        previousIndex: 0,
      } as unknown as CdkDragDrop<Task[]>,
      'done',
    );
    await fixture.whenStable();

    expect(titles(2)).toContain(task.title);
  });

  it('leaves the task alone when it is dropped back on the same column', () => {
    const [task] = service.tasksByStatus().inProgress;
    const list = { data: [task] };

    fixture.componentInstance.drop(
      { previousContainer: list, container: list, previousIndex: 0 } as unknown as CdkDragDrop<
        Task[]
      >,
      'in-progress',
    );

    expect(service.getTaskById(task.id)).toBe(task);
  });

  it('only deletes after confirmation', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    clickButton('Delete: Implement task service');
    expect(service.getAllTasks()).toHaveLength(8);

    confirm.mockReturnValue(true);
    clickButton('Delete: Implement task service');
    await fixture.whenStable();
    expect(service.getAllTasks()).toHaveLength(7);
    expect(titles(1)).toEqual([]);
  });

  it('filters the board by search text and clears it again', async () => {
    const input = el.querySelector<HTMLInputElement>('.search-field input')!;
    input.value = 'theme toggle';
    input.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    expect(titles(0)).toEqual(['Create theme toggle']);

    clickButton('Clear search');
    await fixture.whenStable();
    expect(titles(0)).toHaveLength(5);
  });

  it('filters by tag, and offers to clear only while a filter is on', async () => {
    expect(el.querySelector('.clear')).toBeNull();

    const tags = await loader.getHarness(MatSelectHarness.with({ ancestor: '.tag-filter' }));
    await tags.open();
    await tags.clickOptions({ text: 'cdk' });
    expect(service.filterTags()).toEqual(['cdk']);
    expect(titles(0)).toEqual(['Implement drag and drop']);
    expect(columns()[2].textContent).toContain('No tasks match your filters.');

    el.querySelector<HTMLButtonElement>('.clear')!.click();
    await fixture.whenStable();
    expect(titles(0)).toHaveLength(5);
    expect(el.querySelector('.clear')).toBeNull();
  });

  it('switches to the overdue tasks and back', async () => {
    const toggle = el.querySelector<HTMLButtonElement>('.overdue-toggle')!;
    expect(toggle.textContent).toContain('1 overdue');

    toggle.click();
    await fixture.whenStable();
    expect(toggle.getAttribute('aria-pressed')).toBe('true');
    expect(columns().flatMap((_, i) => titles(i))).toEqual(['Create task list component']);

    toggle.click();
    await fixture.whenStable();
    expect(titles(0)).toHaveLength(5);
  });

  it('shows tags, subtask progress and the comment count on a card', () => {
    const card = columns()[1].querySelector('app-task-card')!;
    expect(Array.from(card.querySelectorAll('.tags li')).map((t) => t.textContent)).toEqual([
      'angular',
      'service',
      'signals',
    ]);
    expect(card.querySelector('.subtasks')?.textContent).toContain('2 of 3 subtasks');
    expect(card.querySelector('.comments')?.textContent).toContain('1');
  });

  it('adds the task returned by the dialog, and nothing when it is cancelled', async () => {
    const result: TaskFormResult = {
      title: 'From the dialog',
      description: 'Created in a test',
      priority: 'low',
      status: 'todo',
      dueDate: null,
      tags: [],
      subtasks: [],
      comments: [],
    };
    const dialog = fixture.debugElement.injector.get(MatDialog);
    const open = vi.spyOn(dialog, 'open');

    open.mockReturnValue({ afterClosed: () => of(undefined) } as ReturnType<MatDialog['open']>);
    fixture.componentInstance.openAddTaskDialog();
    expect(service.getAllTasks()).toHaveLength(8);

    open.mockReturnValue({ afterClosed: () => of(result) } as ReturnType<MatDialog['open']>);
    fixture.componentInstance.openAddTaskDialog();
    await fixture.whenStable();
    expect(titles(0)).toContain('From the dialog');
  });

  it('moves a focused card with the arrow keys and keeps the focus on it', async () => {
    const card = () => el.querySelector<HTMLElement>('[data-task-id="task-3"]')!;
    const press = async (target: HTMLElement, key: string) => {
      target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
      await fixture.whenStable();
    };
    document.body.append(el);

    await press(card(), 'ArrowRight');
    expect(titles(2)).toContain('Implement task service');
    expect(document.activeElement).toBe(card());

    // Already in the last column
    await press(card(), 'ArrowRight');
    expect(titles(2)).toContain('Implement task service');

    // Arrow keys on a button inside the card don't move it
    await press(card().querySelector('button')!, 'ArrowLeft');
    expect(titles(2)).toContain('Implement task service');
  });

  it('adds a card straight into a column, and nothing when the title is blank', async () => {
    const addInto = async (title: string) => {
      clickButton('Add card to In progress');
      await fixture.whenStable();
      const input = el.querySelector<HTMLInputElement>('app-quick-add input')!;
      input.value = title;
      input.dispatchEvent(new Event('input'));
      el.querySelector<HTMLButtonElement>('app-quick-add .submit')!.click();
      await fixture.whenStable();
    };

    await addInto('   ');
    expect(service.getAllTasks()).toHaveLength(8);

    await addInto('Write the release notes');
    expect(titles(1)).toContain('Write the release notes');
    expect(el.querySelector('app-quick-add input')).toBeNull();
  });
});
