import { CdkDragDrop, DragDropModule } from '@angular/cdk/drag-drop';
import { Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { Task, TaskPriority, TaskStatus } from '../../models/task.model';
import { SortOption, TaskService } from '../../services/task.service';
import { TaskCard } from '../task-card/task-card';
import {
  TaskFormDialog,
  TaskFormDialogData,
  TaskFormResult,
} from '../task-form-dialog/task-form-dialog';

interface Column {
  status: TaskStatus;
  title: string;
  empty: string;
  tasks: Task[];
}

@Component({
  selector: 'app-tasks',
  imports: [
    DragDropModule,
    MatButtonModule,
    MatDialogModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatSelectModule,
    TaskCard,
  ],
  templateUrl: './tasks.html',
  styleUrl: './tasks.scss',
})
export class Tasks {
  private taskService = inject(TaskService);
  private dialog = inject(MatDialog);

  protected readonly stats = this.taskService.taskStats;
  protected readonly filterPriority = this.taskService.filterPriority;
  protected readonly filterStatus = this.taskService.filterStatus;
  protected readonly filterOverdue = this.taskService.filterOverdue;
  protected readonly filterTags = this.taskService.filterTags;
  protected readonly sortOption = this.taskService.sortOption;
  protected readonly searchQuery = this.taskService.searchQuery;
  protected readonly allTags = this.taskService.allTags;
  protected readonly activeFilterCount = this.taskService.activeFilterCount;

  /** Only matters on phones, where the filters start folded away. */
  protected readonly filtersOpen = signal(false);

  protected readonly columns = computed((): Column[] => {
    const { todo, inProgress, done } = this.taskService.tasksByStatus();
    return [
      { status: 'todo', title: 'To do', empty: 'Nothing waiting to start.', tasks: todo },
      {
        status: 'in-progress',
        title: 'In progress',
        empty: 'Drag a task here when you start it.',
        tasks: inProgress,
      },
      { status: 'done', title: 'Done', empty: 'Finished tasks land here.', tasks: done },
    ];
  });

  drop(event: CdkDragDrop<Task[]>, status: TaskStatus): void {
    // Order inside a column comes from the sort option, so only a column change counts
    if (event.previousContainer === event.container) return;
    this.moveTask(event.previousContainer.data[event.previousIndex], status);
  }

  moveTask(task: Task, status: TaskStatus): void {
    this.taskService.updateTaskStatus(task.id, status);
  }

  deleteTask(task: Task): void {
    if (confirm(`Delete "${task.title}"? This can't be undone.`)) {
      this.taskService.deleteTask(task.id);
    }
  }

  openAddTaskDialog(): void {
    this.openDialog({ mode: 'create' }, (result) => this.taskService.addTask(result));
  }

  openEditTaskDialog(task: Task): void {
    this.openDialog({ mode: 'edit', task }, (result) =>
      this.taskService.updateTask(task.id, result),
    );
  }

  setPriority(priority: TaskPriority | 'all'): void {
    this.taskService.setFilterPriority(priority);
  }

  setStatus(status: TaskStatus | 'all'): void {
    this.taskService.setFilterStatus(status);
  }

  setTags(tags: string[]): void {
    this.taskService.setFilterTags(tags);
  }

  setSort(option: SortOption): void {
    this.taskService.setSortOption(option);
  }

  setSearch(query: string): void {
    this.taskService.setSearchQuery(query);
  }

  toggleOverdue(): void {
    this.taskService.setFilterOverdue(!this.filterOverdue());
  }

  clearFilters(): void {
    this.taskService.clearFilters();
  }

  private openDialog(data: TaskFormDialogData, save: (result: TaskFormResult) => void): void {
    this.dialog
      .open<TaskFormDialog, TaskFormDialogData, TaskFormResult>(TaskFormDialog, {
        width: '640px',
        maxWidth: '94vw',
        data,
      })
      .afterClosed()
      .subscribe((result) => {
        if (result) save(result);
      });
  }
}
