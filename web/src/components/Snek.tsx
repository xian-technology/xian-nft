import type { CSSProperties } from "react";

interface SnekProps {
  /** Grid cells along one side of the square track. */
  cells: number;
  /** Body length in cells, head included. */
  length: number;
  /** Seconds for one lap. */
  lap: number;
  /** Draw the empty cells of the track too. */
  track?: boolean;
  className?: string;
}

const CELL = 0.84;

function dashes(count: number, perimeter: number): string {
  const body = Array.from({ length: count }, () => [CELL, 1 - CELL]).flat();
  body[body.length - 1] += perimeter - count;
  return body.join(" ");
}

/** A pixel snake that follows the edge of its square box, cell by cell. */
export function Snek({ cells, length, lap, track, className }: SnekProps) {
  const perimeter = cells * 4;
  const square = {
    x: 0.5, y: 0.5, width: cells, height: cells, fill: "none", strokeWidth: CELL
  };
  // Half a cell back, so cells sit on the corners instead of beside them.
  const motion = (at: number) =>
    ({ "--at": at + CELL / 2, "--track": perimeter, "--lap": `${lap}s` }) as CSSProperties;
  return (
    <svg viewBox={`0 0 ${cells + 1} ${cells + 1}`} className={className} aria-hidden="true">
      {track && (
        <rect
          {...square}
          className="stroke-base-300"
          strokeDasharray={`${CELL} ${1 - CELL}`}
          strokeDashoffset={CELL / 2}
        />
      )}
      <rect
        {...square}
        className="snek-crawl stroke-accent"
        strokeDasharray={dashes(length, perimeter)}
        style={motion(0)}
      />
      <rect
        {...square}
        className="snek-crawl stroke-current"
        strokeDasharray={dashes(1, perimeter)}
        style={motion(-(length - 1))}
      />
    </svg>
  );
}

/** Small busy indicator for buttons and steps. */
export function SnekLoader({ className = "size-4" }: { className?: string }) {
  return <Snek cells={2} length={4} lap={0.8} className={className} />;
}
