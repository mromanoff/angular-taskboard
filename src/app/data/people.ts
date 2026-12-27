export interface Person {
  id: string;
  name: string;
  initials: string;
  /** Picks the `--person-*` colors, one pair each, so a person is easy to spot on the board. */
  color: 'blue' | 'sand' | 'teal' | 'plum';
}

/** The made-up team behind the sample tasks. There are no accounts, so the list is fixed. */
export const PEOPLE: readonly Person[] = [
  { id: 'ava', name: 'Ava Chen', initials: 'AC', color: 'blue' },
  { id: 'nina', name: 'Nina Patel', initials: 'NP', color: 'sand' },
  { id: 'leo', name: 'Leo Marsh', initials: 'LM', color: 'teal' },
  { id: 'sam', name: 'Sam Ortiz', initials: 'SO', color: 'plum' },
];

export function findPerson(id: string | null | undefined): Person | null {
  return PEOPLE.find((person) => person.id === id) ?? null;
}
