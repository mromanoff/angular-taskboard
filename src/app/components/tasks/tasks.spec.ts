import { CdkDragDrop } from '@angular/cdk/drag-drop';
import { HarnessLoader } from '@angular/cdk/testing';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatSelectHarness } from '@angular/material/select/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Task } from '../../models/task.model';
import { TaskService } from '../../services/task.service';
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
    clickButton('Delete: Redesign the checkout page');
    expect(service.getAllTasks()).toHaveLength(14);

    confirm.mockReturnValue(true);
    clickButton('Delete: Redesign the checkout page');
    await fixture.whenStable();
    expect(service.getAllTasks()).toHaveLength(13);
    expect(titles(1)).toEqual(['Add Apple Pay']);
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
