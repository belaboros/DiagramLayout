// Which page of a draw.io file to open (FR-13).
import type { Choice } from "./use-page-choice.ts";

export function PageChoice({ names, choose }: Readonly<Choice>) {
  return (
    <div class="file-browser" role="dialog" aria-label="Choose a page">
      <header>
        <strong>Choose a page</strong>
        <button
          type="button"
          onClick={() => {
            choose(undefined);
          }}
        >
          Cancel
        </button>
      </header>
      <ul>
        {names.map((name, i) => (
          <li key={i}>
            <button
              type="button"
              onClick={() => {
                choose(i);
              }}
            >
              {name}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
