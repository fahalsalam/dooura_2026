/**
 * Dooura brand mark — indigo rounded-square badge with a white "D" whose
 * counter holds green clock hands. Matches the app icon / favicon.
 * Size it with a className, e.g. <DoouraLogo className="h-9 w-9" />.
 */
export function DoouraLogo({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 512 512"
      className={className}
      role="img"
      aria-label="Dooura"
    >
      <rect width="512" height="512" rx="116" fill="#4F46E5" />
      <path
        fill="#FFFFFF"
        d="M150 120 H260 C356 120 400 182 400 256 C400 330 356 392 260 392 H150 Z"
      />
      <path
        fill="#4F46E5"
        d="M208 178 H258 C316 178 344 212 344 256 C344 300 316 334 258 334 H208 Z"
      />
      <g stroke="#16A34A" strokeWidth="20" strokeLinecap="round" fill="none">
        <line x1="270" y1="256" x2="270" y2="198" />
        <line x1="270" y1="256" x2="320" y2="300" />
      </g>
      <circle cx="270" cy="256" r="14" fill="#16A34A" />
    </svg>
  );
}

export default DoouraLogo;
