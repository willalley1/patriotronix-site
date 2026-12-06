type MarkProps = {
  className?: string;
  size?: number;
};

/**
 * Hexagonal pad with three traces leaving it — one per arm (plan §4.2).
 * One colour, no gradients, legible at 16px.
 */
export function Mark({ className, size = 22 }: MarkProps) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <path
        d="M12 1.9 21 7.1v9.8l-9 5.2-9-5.2V7.1z"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      <path
        d="M12 7.1 16.4 9.7v5.2L12 17.5l-4.4-2.6V9.7z"
        stroke="currentColor"
        strokeWidth="1"
        opacity="0.55"
      />
      <circle cx="12" cy="12.3" r="1.6" fill="currentColor" />
      <path
        d="M12 1.9V6.9M16.4 9.7l4.2-2.4M7.6 9.7 3.4 7.3M12 17.5v4.6"
        stroke="currentColor"
        strokeWidth="1.1"
        strokeLinecap="round"
      />
    </svg>
  );
}
