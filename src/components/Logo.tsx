/** The snake from the favicon. The body takes the accent, the head the text color. */
export function Logo({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 10 10" shapeRendering="crispEdges" aria-hidden="true">
      <path className="fill-accent" d="M0 0h8v2H2v2h6v6H0V8h6V6H0z" />
      <path fill="currentColor" d="M8 0h2v2H8z" />
    </svg>
  );
}
