/** A lake at a moment between evening and night, drawn, so that no film has to come with this. */
export function sampleScene(share: number): string {
  const sky = `hsl(${230 - share * 26} 46% ${34 - share * 16}%)`
  const glow = `hsl(${24 + share * 10} 86% ${66 - share * 18}%)`
  const sun = 300 + share * 150
  const picture = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720">
  <defs>
    <linearGradient id="sky" x2="0" y2="1">
      <stop stop-color="${sky}"/><stop offset=".62" stop-color="${glow}"/>
    </linearGradient>
    <linearGradient id="lake" x2="0" y2="1">
      <stop stop-color="${glow}"/><stop offset=".5" stop-color="${sky}"/>
      <stop offset="1" stop-color="#0d1226"/>
    </linearGradient>
  </defs>
  <rect width="1280" height="720" fill="url(#sky)"/>
  <circle cx="860" cy="${sun}" r="46" fill="#fff1d0"/>
  <path d="M0 430 210 300l130 84 190-206 250 236 170-90 330 130v60H0z" fill="#26305a"/>
  <path d="m452 262 78-84 92 88-46-14-40 26-34-28z" fill="#e9e6f2"/>
  <path d="M0 440q160-52 330-18t360-12 590 24v40H0z" fill="#141c3a"/>
  <rect y="458" width="1280" height="262" fill="url(#lake)"/>
  <path d="M780 470h160l-28 6h-104zm-30 24h220l-60 7H810zm50 30h130l-30 6h-72z"
    fill="#fff1d0" opacity=".55"/>
  <path d="M0 640q220-60 470-24t810 34v70H0z" fill="#080b18"/>
  <path d="m250 640 84-130 98 130z" fill="#e2933f"/>
  <path d="m334 510 22 130h-44z" fill="#ffd28a"/>
  <path d="M1050 660V420l-52 90h34l-46 74h42l-38 76zm0-240 52 90h-34l46 74h-42l38 76h-60z"
    fill="#05070f"/>
</svg>`
  return `data:image/svg+xml,${encodeURIComponent(picture)}`
}
