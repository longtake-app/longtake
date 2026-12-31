/** A reel whose light falls to one side. */
export function ReelightMark({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <path d="M13 16 31 5.5v21z" fill="var(--accent)" opacity="0.38" />
      <circle cx="13" cy="16" r="11" fill="var(--accent)" />
      <g fill="var(--accent-ink)">
        <circle cx="13" cy="10" r="2.5" />
        <circle cx="18.2" cy="19" r="2.5" />
        <circle cx="7.8" cy="19" r="2.5" />
        <circle cx="13" cy="16" r="1.3" />
      </g>
    </svg>
  )
}
