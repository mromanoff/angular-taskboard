import { TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { TaskService } from '../../services/task.service';
import { TaskFormResult } from '../task-form-dialog/task-form-dialog';
import { Layout } from './layout';

describe('Layout', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
  });

  it('adds the task returned by the dialog, and nothing when it is cancelled', async () => {
    const result: TaskFormResult = {
      title: 'From the dialog',
      description: '',
      priority: 'high',
      status: 'todo',
      dueDate: null,
      assigneeId: null,
      tags: [],
      subtasks: [],
      comments: [],
    };
    const layout = TestBed.createComponent(Layout).componentInstance;
    const tasks = TestBed.inject(TaskService).tasks;
    const before = tasks().length;
    const open = vi.spyOn(TestBed.inject(MatDialog), 'open');

    open.mockReturnValue({ afterClosed: () => of(undefined) } as ReturnType<MatDialog['open']>);
    await layout.addTask();
    expect(tasks()).toHaveLength(before);

    open.mockReturnValue({ afterClosed: () => of(result) } as ReturnType<MatDialog['open']>);
    await layout.addTask();
    expect(tasks().at(-1)?.title).toBe('From the dialog');
  });
});
