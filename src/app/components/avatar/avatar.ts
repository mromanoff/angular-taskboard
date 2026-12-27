import { Component, input } from '@angular/core';
import { Person } from '../../data/people';

/**
 * A person's initials in a circle, or an empty dashed one for nobody. It is decoration for a
 * name next to it: where there is none, give it `role="img"` and a label.
 */
@Component({
  selector: 'app-avatar',
  templateUrl: './avatar.html',
  styleUrl: './avatar.scss',
  host: {
    '[class.nobody]': '!person()',
    '[style.background]': "person() && 'var(--person-' + person()!.color + '-soft)'",
    '[style.color]': "person() && 'var(--person-' + person()!.color + ')'",
  },
})
export class Avatar {
  readonly person = input.required<Person | null>();
}
