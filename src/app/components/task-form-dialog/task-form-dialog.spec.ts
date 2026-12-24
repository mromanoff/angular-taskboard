import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createSampleTasks } from '../../data/sample-tasks';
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

  const submitButton = () =>
    el.querySelector<HTMLButtonElement>('mat-dialog-actions button:last-child')!;

  beforeEach(() => close.mockClear());

  it('blocks submitting until the required fields are valid', async () => {
    await open({ mode: 'create' });
    expect(submitButton().textContent).toContain('Create');
    expect(submitButton().disabled).toBe(true);

    await type('[formControlName="title"]', 'ab');
    expect(el.textContent).toContain('Title must be at least 3 characters');

    await type('[formControlName="title"]', 'Write tests');
    await type('[formControlName="description"]', 'Cover the form dialog');
    expect(submitButton().disabled).toBe(false);

    submitButton().click();
    expect(close).toHaveBeenCalledExactlyOnceWith({
      title: 'Write tests',
      description: 'Cover the form dialog',
      priority: 'medium',
      status: 'todo',
      dueDate: null,
      tags: [],
      subtasks: [],
      comments: [],
    });
  });

  it('starts from the existing task in edit mode and keeps what was not touched', async () => {
    const task = createSampleTasks().find((t) => t.id === 'task-3')!;
    await open({ mode: 'edit', task });
    expect(submitButton().textContent).toContain('Update');

    await type('[formControlName="title"]', 'Renamed task');
    submitButton().click();

    expect(close).toHaveBeenCalledExactlyOnceWith({
      title: 'Renamed task',
      description: task.description,
      priority: task.priority,
      status: task.status,
      dueDate: task.dueDate,
      tags: task.tags,
      subtasks: task.subtasks,
      comments: task.comments,
    });
  });

  it('does not change the original subtasks until the form is submitted', async () => {
    const task = createSampleTasks().find((t) => t.id === 'task-3')!;
    await open({ mode: 'edit', task });

    fixture.componentInstance.toggleSubtask(task.subtasks![2]);

    expect(fixture.componentInstance.getSubtaskProgress()).toBe(100);
    expect(task.subtasks![2].completed).toBe(false);
  });

  it('adds trimmed subtasks and comments, and ignores blank ones', async () => {
    await open({ mode: 'create' });
    const dialog = fixture.componentInstance;

    dialog.newSubtaskControl.setValue('  First step ');
    dialog.addSubtask();
    dialog.newSubtaskControl.setValue('   ');
    dialog.addSubtask();
    dialog.newCommentControl.setValue(' Looks good ');
    dialog.addComment();

    expect(dialog.subtasks().map((s) => s.title)).toEqual(['First step']);
    expect(dialog.comments().map((c) => c.text)).toEqual(['Looks good']);
  });

  it('closes without a result on cancel', async () => {
    await open({ mode: 'create' });
    el.querySelector<HTMLButtonElement>('mat-dialog-actions button')!.click();
    expect(close).toHaveBeenCalledExactlyOnceWith();
  });
});
