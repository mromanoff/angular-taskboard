import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { MatSelectHarness } from '@angular/material/select/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createSampleTasks } from '../../data/sample-tasks';
import { Comment, Subtask } from '../../models/task.model';
import { TaskFormDialog, TaskFormDialogData } from './task-form-dialog';

describe('TaskFormDialog', () => {
  const close = vi.fn();
  let fixture: ComponentFixture<TaskFormDialog>;
  let el: HTMLElement;

  async function open(data: TaskFormDialogData): Promise<void> {
    TestBed.configureTestingModule({
      providers: [
        { provide: MAT_DIALOG_DATA, useValue: data },
        { provide: MatDialogRef, useValue: { close } },
      ],
    });
    fixture = TestBed.createComponent(TaskFormDialog);
    el = fixture.nativeElement;
    await fixture.whenStable();
  }

  async function type(selector: string, value: string): Promise<void> {
    const field = el.querySelector<HTMLInputElement | HTMLTextAreaElement>(selector)!;
    field.value = value;
    field.dispatchEvent(new Event('input'));
    field.dispatchEvent(new Event('blur'));
    await fixture.whenStable();
  }

  async function submit(): Promise<void> {
    el.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    await fixture.whenStable();
  }

  const sample = () => createSampleTasks().find((task) => task.id === 'task-3')!;

  beforeEach(() => close.mockClear());

  it('explains what is missing instead of closing', async () => {
    await open({ mode: 'create' });
    expect(el.querySelector('mat-error')).toBeNull();

    await submit();
    expect(el.textContent).toContain('Enter a title');
    // A card added from a column has no description, so it has to stay optional
    expect(el.textContent).not.toContain('Enter a description');
    expect(close).not.toHaveBeenCalled();

    await type('input[matInput]', '   ');
    expect(el.textContent).toContain('Enter a title');
    await submit();
    expect(close).not.toHaveBeenCalled();
  });

  it('accepts a title as short as "Add card" does, and trims it', async () => {
    await open({ mode: 'create' });
    await type('input[matInput]', ' QA ');
    await submit();
    expect(close).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ title: 'QA' }));
  });

  it('returns the new task', async () => {
    await open({ mode: 'create' });
    await type('input[matInput]', 'Write tests');
    await type('textarea', 'Cover the form dialog');
    await submit();

    expect(close).toHaveBeenCalledExactlyOnceWith({
      title: 'Write tests',
      description: 'Cover the form dialog',
      priority: 'medium',
      status: 'todo',
      dueDate: null,
      assigneeId: null,
      tags: [],
      subtasks: [],
      comments: [],
    });
  });

  it('starts from the existing task and keeps what was not touched', async () => {
    const task = sample();
    await open({ mode: 'edit', task });
    await type('input[matInput]', 'Renamed task');
    await submit();

    expect(close).toHaveBeenCalledExactlyOnceWith({
      title: 'Renamed task',
      description: task.description,
      priority: task.priority,
      status: task.status,
      dueDate: task.dueDate,
      assigneeId: 'ava',
      tags: task.tags,
      subtasks: task.subtasks,
      comments: task.comments,
    });
  });

  it('assigns the task to someone, or to nobody', async () => {
    await open({ mode: 'edit', task: sample() });
    const loader = TestbedHarnessEnvironment.loader(fixture);
    const select = await loader.getHarness(MatSelectHarness.with({ label: 'Assignee' }));
    expect(await select.getValueText()).toBe('Ava Chen');

    await select.clickOptions({ text: 'Leo Marsh' });
    expect(el.querySelector('app-avatar')?.textContent).toBe('LM');

    await select.clickOptions({ text: 'Unassigned' });
    expect(await select.getValueText()).toBe('Unassigned');
    expect(el.querySelector('app-avatar')).toBeNull();
    await submit();
    expect(close.mock.lastCall![0].assigneeId).toBeNull();
  });

  it('does not change the original subtasks until the form is submitted', async () => {
    const task = sample();
    await open({ mode: 'edit', task });

    fixture.componentInstance.toggleSubtask(task.subtasks![2].id);

    expect(fixture.componentInstance.subtasksDone()).toBe(3);
    expect(task.subtasks![2].completed).toBe(false);
  });

  it('adds trimmed subtasks and comments, and ignores blank ones', async () => {
    await open({ mode: 'create' });
    const dialog = fixture.componentInstance;
    const input = document.createElement('input');
    const textarea = document.createElement('textarea');

    input.value = '  First step ';
    dialog.addSubtask(input);
    expect(input.value).toBe('');
    input.value = '   ';
    dialog.addSubtask(input);
    textarea.value = ' Looks good ';
    dialog.addComment(textarea);

    expect(dialog.subtasks().map((s) => s.title)).toEqual(['First step']);
    expect(dialog.comments().map((c) => c.text)).toEqual(['Looks good']);
  });

  it('saves text that was typed but not added yet', async () => {
    await open({ mode: 'create' });
    await type('input[matInput]', 'Write tests');
    await type('[placeholder="Add a tag"]', 'quality');
    await type('.add input', 'Cover the dialog');
    await type('.add textarea', 'Nearly done');
    await submit();

    const [result] = close.mock.lastCall!;
    expect(result.tags).toEqual(['quality']);
    expect(result.subtasks.map((s: Subtask) => s.title)).toEqual(['Cover the dialog']);
    expect(result.comments.map((c: Comment) => c.text)).toEqual(['Nearly done']);
  });

  it('asks before closing with unsaved changes', async () => {
    await open({ mode: 'edit', task: sample() });
    document.body.append(el);
    const dialog = fixture.componentInstance;
    const button = (text: string) =>
      Array.from(el.querySelectorAll('button')).find((b) => b.textContent?.trim() === text)!;
    expect(dialog.canClose()).toBe(true);

    await type('.add input', 'Not added yet');
    expect(dialog.canClose()).toBe(false);
    await fixture.whenStable();
    expect(el.querySelector('[role="alert"]')?.textContent).toBe('Discard your changes?');
    expect(document.activeElement).toBe(button('Keep editing'));

    button('Keep editing').click();
    await fixture.whenStable();
    expect(el.querySelector('[role="alert"]')).toBeNull();

    dialog.canClose();
    await fixture.whenStable();
    button('Discard').click();
    expect(close).toHaveBeenCalledExactlyOnceWith();
    expect(dialog.canClose()).toBe(true);
  });

  it('moves to the first field with an error', async () => {
    await open({ mode: 'create' });
    document.body.append(el);
    await submit();
    expect(document.activeElement).toBe(el.querySelector('input[matInput]'));
  });
});
