interface SegmentedProps<T extends string> {
  label: string;
  options: { value: T; label: string; count?: number | null }[];
  value: T;
  onChange: (value: T) => void;
}

/** A small set of exclusive views. The thumb slides to the chosen one. */
export function Segmented<T extends string>({ label, options, value, onChange }: SegmentedProps<T>) {
  const active = options.findIndex((option) => option.value === value);
  const share = `${100 / options.length}%`;
  return (
    <div
      role="group"
      aria-label={label}
      className="notch relative grid auto-cols-fr grid-flow-col bg-base-200 p-1 [--n:4px]"
    >
      <span className="absolute inset-1" aria-hidden="true">
        <span
          className="segment-thumb notch block h-full bg-base-content [--n:3px]"
          style={{ width: share, translate: `${active * 100}% 0` }}
        />
      </span>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
          className={`relative min-h-9 px-4 text-sm font-semibold whitespace-nowrap transition-colors focus-visible:-outline-offset-4 ${
            option.value === value ? "text-base-100" : "text-muted hover:text-base-content"
          }`}
        >
          {option.label}
          {option.count != null && <span className="ml-1.5 tabular-nums opacity-70">{option.count}</span>}
        </button>
      ))}
    </div>
  );
}
