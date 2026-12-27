import { LiveAnnouncer } from '@angular/cdk/a11y';
import { CdkDragDrop, DragDropModule } from '@angular/cdk/drag-drop';
import {
  afterNextRender,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  Injector,
  signal,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSnackBar } from '@angular/material/snack-bar';
import { PEOPLE } from '../../data/people';
import { Task, TaskPriority, TaskStatus } from '../../models/task.model';
import {
  AssigneeFilter,
  DueFilter,
  SortOption,
  StatusFilter,
  TaskService,
} from '../../services/task.service';
import { QuickAdd } from '../quick-add/quick-add';
import { TaskCard } from '../task-card/task-card';
import { openTaskForm } from '../task-form-dialog/task-form-dialog';

/** Long enough to reach the Undo button with the keyboard. */
const UNDO_TIME = 10_000;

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
    QuickAdd,
    TaskCard,
  ],
  templateUrl: './tasks.html',
  styleUrl: './tasks.scss',
})
export class Tasks {
  private readonly taskService = inject(TaskService);
  private readonly dialog = inject(MatDialog);
  private readonly snackBar = inject(MatSnackBar);
  private readonly announcer = inject(LiveAnnouncer);
  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  /** Fingers wait a moment before a drag starts, so a swipe still scrolls the page. */
  protected readonly dragDelay = { touch: 200, mouse: 0 };

  protected readonly stats = this.taskService.taskStats;
  protected readonly filterPriority = this.taskService.filterPriority;
  protected readonly filterStatus = this.taskService.filterStatus;
  protected readonly filterDue = this.taskService.filterDue;
  protected readonly filterAssignee = this.taskService.filterAssignee;
  protected readonly filterTags = this.taskService.filterTags;
  protected readonly sortOption = this.taskService.sortOption;
  protected readonly searchQuery = this.taskService.searchQuery;
  protected readonly allTags = this.taskService.allTags;
  protected readonly activeFilterCount = this.taskService.activeFilterCount;

  protected readonly people = PEOPLE;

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
    const task = event.previousContainer.data[event.previousIndex];
    const sameColumn = event.previousContainer === event.container;
    if (sameColumn && event.previousIndex === event.currentIndex) return;
    if (!sameColumn) this.moveTask(task, status);
    // Under a sort, a card from another column goes where the sort puts it
    if (sameColumn || this.sortOption() === 'manual') {
      const others = event.container.data.filter((other) => other !== task);
      this.taskService.placeTask(task.id, others[event.currentIndex]?.id ?? null);
    }
  }

  /** Moves a task from a button or key press on its card, which is drawn again in the new column. */
  moveFromCard(task: Task, status: TaskStatus): void {
    const next = this.neighborOf(task);
    this.moveTask(task, status);
    this.focusCard(task, next);
  }

  moveTask(task: Task, status: TaskStatus): void {
    this.taskService.updateTaskStatus(task.id, status);
    this.announcer.announce(`Moved ${task.title} to ${this.columnTitle(status)}.`);
  }

  /** Left and right arrows on a focused card move it one column over. */
  moveByKey(event: Event, task: Task, step: 1 | -1): void {
    // Arrow keys pressed on a button inside the card aren't meant for the card
    if (event.target !== event.currentTarget) return;
    event.preventDefault();
    const order = this.columns().map((column) => column.status);
    const status = order[order.indexOf(task.status) + step];
    if (!status) return;
    this.moveFromCard(task, status);
  }

  /** Up and down arrows on a focused card move it within its column. */
  reorderByKey(event: Event, task: Task, column: Column, step: 1 | -1): void {
    if (event.target !== event.currentTarget) return;
    event.preventDefault();
    const index = column.tasks.indexOf(task) + step;
    if (index < 0 || index >= column.tasks.length) return;
    const others = column.tasks.filter((other) => other !== task);
    this.taskService.placeTask(task.id, others[index]?.id ?? null);
    this.announcer.announce(
      `Moved ${task.title} to position ${index + 1} of ${column.tasks.length} in ${column.title}.`,
    );
    this.focusCard(task);
  }

  private neighborOf(task: Task): Task | undefined {
    const tasks = this.columns().find((column) => column.status === task.status)?.tasks ?? [];
    const index = tasks.indexOf(task);
    return tasks[index + 1] ?? tasks[index - 1];
  }

  /**
   * Focuses the first of the tasks that is on the board, or else its heading, once it is drawn.
   * Without this the focus is lost with the old card, and Tab starts again at the top of the page.
   */
  private focusCard(...tasks: (Task | undefined)[]): void {
    const board = this.host.nativeElement;
    // Only follow the card for people using the keyboard: after a tap the page should stay put
    const preventScroll = !board.querySelector(':focus-visible');
    afterNextRender(
      () => {
        const target = tasks
          .map((task) => task && board.querySelector<HTMLElement>(`[data-task-id="${task.id}"]`))
          .find((card) => card);
        (target ?? board.querySelector<HTMLElement>('h1'))?.focus({ preventScroll });
      },
      { injector: this.injector },
    );
  }

  quickAdd(title: string, status: TaskStatus): void {
    this.taskService.addTask({
      title,
      description: '',
      priority: 'medium',
      status,
      dueDate: null,
      tags: [],
      subtasks: [],
      comments: [],
    });
    this.announcer.announce(`Added ${title} to ${this.columnTitle(status)}.`);
  }

  deleteTask(task: Task): void {
    const index = this.taskService.getAllTasks().indexOf(task);
    const next = this.neighborOf(task);
    this.taskService.deleteTask(task.id);
    this.focusCard(next);
    this.snackBar
      .open(`Deleted "${task.title}"`, 'Undo', { duration: UNDO_TIME })
      .onAction()
      .subscribe(() => {
        this.taskService.restoreTask(task, index);
        // Undo still works from another page, where there is no card to focus
        if (!this.destroyRef.destroyed) this.focusCard(task);
      });
  }

  openEditTaskDialog(task: Task): void {
    openTaskForm(this.dialog, { mode: 'edit', task }, (result) =>
      this.taskService.updateTask(task.id, result),
    );
  }

  setPriority(priority: TaskPriority | 'all'): void {
    this.taskService.setFilterPriority(priority);
  }

  setStatus(status: StatusFilter): void {
    this.taskService.setFilterStatus(status);
  }

  setDue(due: DueFilter): void {
    this.taskService.setFilterDue(due);
  }

  setAssignee(assignee: AssigneeFilter): void {
    this.taskService.setFilterAssignee(assignee);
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
    this.setDue(this.filterDue() === 'overdue' ? 'all' : 'overdue');
  }

  clearFilters(): void {
    this.taskService.clearFilters();
  }

  private columnTitle(status: TaskStatus): string {
    return this.columns().find((column) => column.status === status)!.title;
  }
}
