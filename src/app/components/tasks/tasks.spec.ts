import { CdkDragDrop } from '@angular/cdk/drag-drop';
import { HarnessLoader } from '@angular/cdk/testing';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatChipListboxHarness } from '@angular/material/chips/testing';
import { MatDialog } from '@angular/material/dialog';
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

  const columns = () => Array.from(el.querySelectorAll('.kanban-column'));
  const titles = (column: number) =>
    Array.from(columns()[column].querySelectorAll('mat-card-title')).map((t) =>
      t.textContent?.trim(),
    );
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
      { previousContainer: from, container: { data: [] }, previousIndex: 0 } as unknown as CdkDragDrop<
        Task[]
      >,
      'done',
    );
    await fixture.whenStable();

    expect(titles(2)).toContain(task.title);
  });

  it('leaves the task alone when it is dropped back on the same column', () => {
    const [task] = service.tasksByStatus().inProgress;
    const list = { data: [task] };

    fixture.componentInstance.drop(
      { previousContainer: list, container: list, previousIndex: 0 } as unknown as CdkDragDrop<Task[]>,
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

  it('filters by the selected tags and resets the chips with Clear Filters', async () => {
    const listbox = await loader.getHarness(MatChipListboxHarness);
    await listbox.selectChips({ text: 'cdk' });
    expect(service.filterTags()).toEqual(['cdk']);
    expect(titles(0)).toEqual(['Implement drag and drop']);

    el.querySelector<HTMLButtonElement>('.clear-filters-btn')!.click();
    await fixture.whenStable();
    expect(await listbox.getChips({ selected: true })).toHaveLength(0);
    expect(titles(0)).toHaveLength(5);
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
});
