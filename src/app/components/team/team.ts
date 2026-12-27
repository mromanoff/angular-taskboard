import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PEOPLE, Person } from '../../data/people';
import { isOverdue } from '../../models/task.model';
import { TaskService } from '../../services/task.service';
import { countUp } from '../../shared/entrance';
import { Avatar } from '../avatar/avatar';

/** Each person with their open tasks, and a link to them. */
@Component({
  selector: 'app-team',
  imports: [Avatar, RouterLink],
  templateUrl: './team.html',
  styleUrl: './team.scss',
})
export class Team {
  private readonly taskService = inject(TaskService);

  /** From 0 to 1 while the page's data comes in: the numbers count up. */
  readonly entrance = input(1);
  protected readonly countUp = countUp;

  /** Who has the open tasks. Nobody gets a row too, but only while there are such tasks. */
  readonly members = computed(() => {
    const tasks = this.taskService.tasks();
    const row = (person: Person | null) => {
      const open = tasks.filter(
        (task) => task.status !== 'done' && (task.assigneeId ?? null) === (person?.id ?? null),
      );
      const started = open.filter((task) => task.status === 'in-progress').length;
      const waiting = open.length - started;
      return {
        id: person?.id ?? 'nobody',
        person,
        name: person?.name ?? 'Unassigned',
        open: open.length,
        overdue: open.filter((task) => isOverdue(task)).length,
        note:
          [started && `${started} in progress`, waiting && `${waiting} to do`]
            .filter(Boolean)
            .join(', ') || 'Nothing to do',
      };
    };
    const nobody = row(null);
    return [...PEOPLE.map(row), ...(nobody.open > 0 ? [nobody] : [])];
  });

  /** Sets the board's filters before the link opens it. */
  protected showOnly(assignee: string): void {
    this.taskService.showOnly({ status: 'open', assignee });
  }
}
