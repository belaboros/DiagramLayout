// What the user is told if a layout file can't be shown as in the ontology diagram editor.
import type { Incomplete } from "./members.ts";

/** All names are display names. */
export interface Findings {
  /** The name of the Turtle file, and why it can't be used. */
  turtle: string;
  turtleProblem: string | undefined;
  /** Shapes and edges that the Turtle file doesn't have. */
  unknown: readonly string[];
  incomplete: readonly Incomplete[];
  /** Grids whose bars are all drawn as rows. */
  unsplitGrids: readonly string[];
  /** The number of edges that are left out. */
  lostEdges: number;
}

const MAX_NAMES = 5;

function listed(names: readonly string[]): string {
  const more = names.length - MAX_NAMES;
  const first = names.slice(0, MAX_NAMES).join(", ");
  return more > 0 ? `${first} and ${String(more)} more` : first;
}

const counted = (count: number, one: string) =>
  `${String(count)} ${one}${count === 1 ? "" : "s"}`;

export function messagesOf(findings: Findings): string[] {
  const { turtle, turtleProblem, unknown, incomplete } = findings;
  const { unsplitGrids, lostEdges } = findings;
  const messages = incomplete.map(
    ({ name, problem, frames }) =>
      `${name}: ${problem}. These frames may lack members: ${listed(frames)}`,
  );
  if (turtleProblem !== undefined)
    messages.unshift(
      `${turtle}: ${turtleProblem}. The names are the last parts of the identifiers, and the look is neutral`,
    );
  else if (unknown.length > 0)
    messages.push(
      `${turtle} doesn't describe everything, so the look of these is neutral: ${listed(unknown)}`,
    );
  if (unsplitGrids.length > 0)
    messages.push(
      `Nothing says which bars are columns, so all are shown as rows and without dots: ${listed(unsplitGrids)}`,
    );
  if (lostEdges > 0)
    messages.push(
      `${counted(lostEdges, "edge")} left out, because a shape at an end isn't in the file`,
    );
  return messages;
}
