/** Two buses nose to tail: the first one packed, the one right behind it nearly empty. */
function Bus({ x, riders, tone }: { x: number; riders: number; tone: string }) {
  const windows = 6;
  return (
    <g transform={`translate(${x} 0)`}>
      <rect x="0" y="22" width="250" height="78" rx="12" fill={tone} />
      <rect x="0" y="84" width="250" height="8" fill="rgba(0,0,0,.28)" />
      {Array.from({ length: windows }, (_, i) => (
        <g key={i}>
          <rect x={14 + i * 34} y="32" width="26" height="30" rx="4" fill="#1b1730" opacity=".92" />
          {i < riders && (
            <>
              <circle cx={27 + i * 34} cy="46" r="6" fill="#ffd9b8" />
              <rect x={21 + i * 34} y="51" width="12" height="11" rx="3" fill="#ffd9b8" />
            </>
          )}
        </g>
      ))}
      <rect x="216" y="32" width="26" height="40" rx="4" fill="#1b1730" opacity=".92" />
      <rect x="244" y="74" width="8" height="12" rx="3" fill="#ffe6c2" />
      <circle cx="56" cy="102" r="14" fill="#0e0c1c" />
      <circle cx="56" cy="102" r="6" fill="#6c648a" />
      <circle cx="194" cy="102" r="14" fill="#0e0c1c" />
      <circle cx="194" cy="102" r="6" fill="#6c648a" />
    </g>
  );
}

export function TwoBuses({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 560 130"
      className={className}
      role="img"
      aria-label="Two buses driving nose to tail. The first is packed with riders; the second is almost empty."
    >
      <rect x="0" y="116" width="560" height="4" rx="2" fill="rgba(255,255,255,.18)" />
      <Bus x={12} riders={1} tone="#d9a35f" />
      <Bus x={292} riders={6} tone="#e8895a" />
    </svg>
  );
}
