/** Decorative cartography: an original illustration, not a geographic dataset. */
export function Terrain({ compact = false }: { compact?: boolean }) {
  const id = compact ? "terrain-aside" : "terrain-hero";
  const hills = [
    { x: 200, y: 205, sx: 1, sy: .8, turn: -24, rings: 18 },
    { x: 535, y: 400, sx: 1.15, sy: .83, turn: 32, rings: 20 },
    { x: 60, y: 590, sx: .95, sy: .6, turn: -12, rings: 14 },
  ];
  return <div className={`terrain pointer-events-none overflow-hidden text-mint ${compact ? "relative -mx-[15%] min-h-0 flex-1" : "absolute inset-0"}`} aria-hidden="true">
    <svg viewBox="0 0 700 650" preserveAspectRatio="xMidYMid slice" fill="none" className="terrain-lines block size-full">
      <defs>
        <pattern id={`${id}-grid`} width="50" height="50" patternUnits="userSpaceOnUse"><path d="M50 0H0V50" stroke="currentColor" strokeOpacity=".09" strokeWidth=".6" /><circle cx="0" cy="0" r="1.5" fill="currentColor" fillOpacity=".2" /></pattern>
        <radialGradient id={`${id}-light`}><stop stopColor="#688F7D" stopOpacity=".34" /><stop offset="1" stopColor="#113323" stopOpacity="0" /></radialGradient>
        <linearGradient id={`${id}-river`} x1="100" y1="550" x2="520" y2="0" gradientUnits="userSpaceOnUse"><stop stopColor="#688F7D" stopOpacity=".1" /><stop offset=".55" stopColor="#A4F4CF" stopOpacity=".24" /><stop offset="1" stopColor="#688F7D" stopOpacity=".08" /></linearGradient>
        <pattern id={`${id}-land`} width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(35)"><path d="M0 0v9" stroke="currentColor" strokeOpacity=".14" /></pattern>
      </defs>
      <path fill={`url(#${id}-grid)`} d="M0 0h700v650H0z" />
      <ellipse cx="320" cy="290" rx="380" ry="310" fill={`url(#${id}-light)`} />
      <path d="M-20 390 85 326 201 362 174 459 37 482Z" fill={`url(#${id}-land)`} stroke="currentColor" strokeOpacity=".18" strokeDasharray="3 5" />
      <path d="m466 93 175 32 42 135-154-32Z" fill={`url(#${id}-land)`} stroke="currentColor" strokeOpacity=".18" strokeDasharray="3 5" />
      {hills.map((hill, h) => <g key={h} transform={`translate(${hill.x} ${hill.y}) rotate(${hill.turn}) scale(${hill.sx} ${hill.sy})`}>
        {Array.from({ length: hill.rings }, (_, i) => {
          const scale = .1 + i * .065;
          return <path key={i} transform={`scale(${scale})`} d="M-140-70C-112-124-53-161 10-143S76-151 117-108 190-48 173 11 105 42 92 96 31 143-14 119-92 124-132 73-175-16-140-70Z" stroke="currentColor" strokeOpacity={i % 4 === 0 ? .48 : .21} strokeWidth={i % 4 === 0 ? 1.3 : .7} vectorEffect="non-scaling-stroke" />;
        })}
        <path d="m-6 0 6-9 6 9Z" stroke="currentColor" strokeWidth="1" /><text x="15" y="4" fill="currentColor" fillOpacity=".7" fontSize="10" fontFamily="monospace">{h === 0 ? "2 140" : h === 1 ? "1 860" : "1 520"}</text>
      </g>)}
      <path d="M460-20C405 62 435 102 382 161S277 215 302 280 242 363 205 421 160 555 102 675" stroke={`url(#${id}-river)`} strokeWidth="19" />
      <path d="M460-20C405 62 435 102 382 161S277 215 302 280 242 363 205 421 160 555 102 675" stroke="currentColor" strokeOpacity=".35" strokeWidth="1" />
      <path d="M-20 517C93 503 117 434 191 411S327 371 371 290 527 185 733 208" stroke="var(--deep)" strokeWidth="10" />
      <path d="M-20 517C93 503 117 434 191 411S327 371 371 290 527 185 733 208" stroke="currentColor" strokeOpacity=".5" strokeWidth="1.4" />
      <path className="terrain-route" d="M118 461C159 416 207 420 262 391S341 350 371 290 445 210 539 205" stroke="currentColor" strokeWidth="2" strokeDasharray="5 8" />
      <path d="M262 391 289 468 371 493M371 290 451 320 469 288" stroke="currentColor" strokeOpacity=".35" strokeDasharray="3 5" />
      {[[118,461,"01"],[262,391,"02"],[371,290,"03"],[539,205,"04"]].map(([x,y,label]) => <g key={label} transform={`translate(${x} ${y})`}>
        <circle className="terrain-beacon" r="20" fill="currentColor" fillOpacity=".07" stroke="currentColor" strokeOpacity=".2" />
        <circle r="9" fill="var(--deep)" stroke="currentColor" strokeWidth="1.5" /><circle r="3" fill="currentColor" />
        <text x="15" y="-15" fill="currentColor" fontFamily="monospace" fontSize="10">{label}</text>
      </g>)}
      <g transform="translate(610 100)" stroke="currentColor"><circle r="24" strokeOpacity=".2" /><path d="m0-18 6 24-6-4-6 4Z" strokeWidth=".8" /><path d="M0-18V2" strokeWidth="1.5" /><text x="-3" y="-34" stroke="none" fill="currentColor" fontFamily="monospace" fontSize="10">N</text></g>
      <g transform="translate(40 558)" stroke="currentColor" strokeOpacity=".65"><path d="M0-5v5h80v-5M40-5v5" /><text x="0" y="17" stroke="none" fill="currentColor" fillOpacity=".65" fontFamily="monospace" fontSize="8">0</text><text x="64" y="17" stroke="none" fill="currentColor" fillOpacity=".65" fontFamily="monospace" fontSize="8">1 km</text></g>
    </svg>
    {!compact && <div className="absolute bottom-[75px] left-7 font-mono text-[8px] tracking-[1.5px] opacity-75 max-[540px]:bottom-[62px]">19° 42′ N &nbsp; / &nbsp; 101° 11′ O · ILUSTRACIÓN</div>}
  </div>;
}
