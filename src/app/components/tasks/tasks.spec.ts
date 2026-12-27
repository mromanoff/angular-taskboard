import { ApplicationRef } from '@angular/core';
import { CdkDragDrop } from '@angular/cdk/drag-drop';
import { HarnessLoader } from '@angular/cdk/testing';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatSelectHarness } from '@angular/material/select/testing';
import { MatSnackBarHarness } from '@angular/material/snack-bar/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Task } from '../../models/task.model';
import { TaskService } from '../../services/task.service';
import { Tasks } from './tasks';

describe('Tasks', () => {
  let fixture: ComponentFixture<Tasks>;
  let service: TaskService;
  let loader: HarnessLoader;
  let rootLoader: HarnessLoader;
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
    rootLoader = TestbedHarnessEnvironment.documentRootLoader(fixture);
    el = fixture.nativeElement;
    await fixture.whenStable();
  });

  it('puts each task in the column for its status', () => {
    expect(columns().map((_, i) => titles(i).length)).toEqual([4, 2, 8]);
    expect(titles(1)).toEqual(['Redesign the checkout page', 'Add Apple Pay']);
  });

  it('moves a task when its action button is clicked', async () => {
    clickButton('Complete: Redesign the checkout page');
    await fixture.whenStable();

    expect(titles(1)).toEqual(['Add Apple Pay']);
    expect(titles(2)).toContain('Redesign the checkout page');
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

  it('leaves the task alone when it is dropped back where it was', () => {
    const [task] = service.tasksByStatus().inProgress;
    const list = { data: [task] };

    fixture.componentInstance.drop(
      {
        previousContainer: list,
        container: list,
        previousIndex: 0,
        currentIndex: 0,
      } as unknown as CdkDragDrop<Task[]>,
      'in-progress',
    );

    expect(service.tasks()).toContain(task);
    expect(service.sortOption()).toBe('priority-desc');
  });

  it('keeps a card where it is dropped in its column, and says the order is yours', async () => {
    const before = titles(0);
    const list = { data: service.tasksByStatus().todo };
    fixture.componentInstance.drop(
      {
        previousContainer: list,
        container: list,
        previousIndex: 0,
        currentIndex: 2,
      } as unknown as CdkDragDrop<Task[]>,
      'todo',
    );
    await fixture.whenStable();

    expect(titles(0)).toEqual([before[1], before[2], before[0], before[3]]);
    const sort = await loader.getHarness(MatSelectHarness.with({ selector: '.sort *' }));
    expect(await sort.getValueText()).toBe('My order');
  });

  it('puts a card from another column where it is dropped once the order is yours', async () => {
    service.setSortOption('manual');
    await fixture.whenStable();
    const { todo, inProgress } = service.tasksByStatus();
    fixture.componentInstance.drop(
      {
        previousContainer: { data: todo },
        container: { data: inProgress },
        previousIndex: 0,
        currentIndex: 1,
      } as unknown as CdkDragDrop<Task[]>,
      'in-progress',
    );
    await fixture.whenStable();

    expect(titles(1)).toEqual([inProgress[0].title, todo[0].title, inProgress[1].title]);
  });

  it('deletes at once, and puts the task back in its place on Undo', async () => {
    document.body.append(el);
    const before = service.getAllTasks();
    clickButton('Delete: Redesign the checkout page');
    await fixture.whenStable();
    expect(service.getAllTasks()).toHaveLength(13);
    expect(titles(1)).toEqual(['Add Apple Pay']);
    expect(document.activeElement?.getAttribute('aria-label')).toContain('Add Apple Pay');

    const snackBar = await rootLoader.getHarness(MatSnackBarHarness);
    expect(await snackBar.getMessage()).toBe('Deleted "Redesign the checkout page"');
    await snackBar.dismissWithAction();
    expect(service.getAllTasks()).toEqual(before);
    expect(document.activeElement?.getAttribute('data-task-id')).toBe('task-3');
  });

  it('still undoes a delete after the page is left', async () => {
    clickButton('Delete: Redesign the checkout page');
    await fixture.whenStable();
    fixture.destroy();

    const onError = vi.spyOn(console, 'error');
    document.querySelector<HTMLButtonElement>('mat-snack-bar-container button')!.click();
    await TestBed.inject(ApplicationRef).whenStable();
    expect(service.tasks()).toHaveLength(14);
    expect(onError).not.toHaveBeenCalled();
  });

  it('keeps the focus on a card moved with its button, or near it when a filter hides it', async () => {
    document.body.append(el);
    clickButton('Complete: Redesign the checkout page');
    await fixture.whenStable();
    expect(document.activeElement?.getAttribute('data-task-id')).toBe('task-3');

    service.setFilterStatus('in-progress');
    await fixture.whenStable();
    clickButton('Complete: Add Apple Pay');
    await fixture.whenStable();
    expect(document.activeElement?.tagName).toBe('H1');
  });

  it('filters the board by search text and clears it again', async () => {
    const input = el.querySelector<HTMLInputElement>('.search-field input')!;
    input.value = 'sale page';
    input.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    expect(titles(0)).toEqual(['Plan the next sale page']);

    clickButton('Clear search');
    await fixture.whenStable();
    expect(titles(0)).toHaveLength(4);
  });

  it('filters by tag, and offers to clear only while a filter is on', async () => {
    expect(el.querySelector('.clear')).toBeNull();

    const tags = await loader.getHarness(MatSelectHarness.with({ ancestor: '.tag-filter' }));
    await tags.open();
    await tags.clickOptions({ text: 'research' });
    expect(service.filterTags()).toEqual(['research']);
    expect(titles(0)).toEqual(['Interview five repeat customers']);
    expect(columns()[1].textContent).toContain('No tasks match your filters.');

    el.querySelector<HTMLButtonElement>('.clear')!.click();
    await fixture.whenStable();
    expect(titles(0)).toHaveLength(4);
    expect(el.querySelector('.clear')).toBeNull();
  });

  it('switches to the overdue tasks and back', async () => {
    const toggle = el.querySelector<HTMLButtonElement>('.overdue-toggle')!;
    expect(toggle.textContent).toContain('1 overdue');

    toggle.click();
    await fixture.whenStable();
    expect(toggle.getAttribute('aria-pressed')).toBe('true');
    expect(columns().flatMap((_, i) => titles(i))).toEqual(['Update the returns policy page']);

    toggle.click();
    await fixture.whenStable();
    expect(titles(0)).toHaveLength(4);
  });

  it('filters by due date', async () => {
    const due = await loader.getHarness(
      MatSelectHarness.with({ selector: '[aria-label="Due date"]' }),
    );
    await due.open();
    await due.clickOptions({ text: 'Due in 7 days' });
    expect(service.filterDue()).toBe('soon');
    expect(columns().flatMap((_, i) => titles(i))).toHaveLength(4);
    expect(el.querySelector('.clear')).not.toBeNull();
  });

  it('filters by person, and names them on their cards', async () => {
    const assignee = await loader.getHarness(
      MatSelectHarness.with({ selector: '[aria-label="Assignee"]' }),
    );
    await assignee.clickOptions({ text: 'Leo Marsh' });
    expect(titles(1)).toEqual(['Add Apple Pay']);
    const avatars = [...el.querySelectorAll('app-task-card app-avatar')];
    expect(new Set(avatars.map((avatar) => avatar.getAttribute('aria-label')))).toEqual(
      new Set(['Assigned to Leo Marsh']),
    );

    service.addTask({
      title: 'Up for grabs',
      description: '',
      priority: 'low',
      status: 'todo',
      dueDate: null,
    });
    await assignee.clickOptions({ text: 'Unassigned' });
    expect(columns().flatMap((_, i) => titles(i))).toEqual(['Up for grabs']);
    expect(el.querySelector('app-task-card app-avatar')).toBeNull();

    el.querySelector<HTMLButtonElement>('.clear')!.click();
    await fixture.whenStable();
    expect(service.filterAssignee()).toBe('all');
  });

  it('shows tags, subtask progress and the comment count on a card', () => {
    const card = columns()[1].querySelector('app-task-card')!;
    expect(Array.from(card.querySelectorAll('.tags li')).map((t) => t.textContent)).toEqual([
      'design',
      'checkout',
    ]);
    expect(card.querySelector('.subtasks')?.textContent).toContain('2 of 3 subtasks');
    expect(card.querySelector('.comments')?.textContent).toContain('1');
  });

  it('moves a focused card with the arrow keys and keeps the focus on it', async () => {
    const card = () => el.querySelector<HTMLElement>('[data-task-id="task-3"]')!;
    const press = async (target: HTMLElement, key: string) => {
      target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
      await fixture.whenStable();
    };
    document.body.append(el);

    await press(card(), 'ArrowRight');
    expect(titles(2)).toContain('Redesign the checkout page');
    expect(document.activeElement).toBe(card());

    // Already in the last column
    await press(card(), 'ArrowRight');
    expect(titles(2)).toContain('Redesign the checkout page');

    // Up and down move it within the column
    const place = () => titles(2).indexOf('Redesign the checkout page');
    const start = place();
    await press(card(), 'ArrowDown');
    expect(place()).toBe(start + 1);
    expect(document.activeElement).toBe(card());
    for (let i = 0; i <= titles(2).length; i++) await press(card(), 'ArrowUp');
    expect(place()).toBe(0);

    // Arrow keys on a button inside the card don't move it
    await press(card().querySelector('button')!, 'ArrowLeft');
    expect(titles(2)).toContain('Redesign the checkout page');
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
    expect(service.getAllTasks()).toHaveLength(14);

    await addInto('Write the release notes');
    expect(titles(1)).toContain('Write the release notes');
    expect(el.querySelector('app-quick-add input')).toBeNull();
  });
});
