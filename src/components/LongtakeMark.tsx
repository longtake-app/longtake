import { useId } from 'react'

/** One line, never lifted, that happens to draw a play sign. It takes the colour around it. */
export function LongtakeMark({ size }: { size: number | string }) {
  const crossing = useId()
  return (
    <svg width={size} height={size} viewBox="24 56 440 440" aria-hidden="true">
      <mask id={crossing} maskUnits="userSpaceOnUse" x="0" y="0" width="512" height="512">
        <path d="M0 0h512v512H0z" fill="white" />
        <path d="M280 326 62 446" stroke="black" strokeWidth="92" />
      </mask>
      <g fill="none" stroke="currentColor" strokeWidth="56" strokeLinejoin="round">
        <path mask={`url(#${crossing})`} d="M176 372V150q0-56 49-30l176 94q46 25 0 50l-90 48" />
        <path d="M401 264 62 446" />
      </g>
    </svg>
  )
}
