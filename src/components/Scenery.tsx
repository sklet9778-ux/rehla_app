/** مشاهد مرسومة بـSVG: قباب وأقواس وفوانيس وحدائق وجسور — بلا وجوه أو أشخاص */
export function Logo({ size = 72 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 512 512" role="img" aria-label="شعار رِحْلَة">
      <rect width="512" height="512" rx="110" fill="#0a3d2c" />
      <g fill="#f0d682">
        <circle cx="112" cy="102" r="7" /><circle cx="400" cy="82" r="8" />
        <circle cx="338" cy="154" r="6" /><circle cx="154" cy="174" r="6" />
        <circle cx="436" cy="196" r="6" /><circle cx="76" cy="226" r="6" />
      </g>
      <path d="M286 66a30 30 0 1 0 18 52 38 38 0 1 1-18-52z" fill="#d4af37" />
      <rect x="252" y="112" width="8" height="34" fill="#d4af37" />
      <path d="M256 128c14 22 84 44 96 104H160c12-60 82-82 96-104z" fill="#d4af37" />
      <rect x="146" y="232" width="220" height="16" rx="6" fill="#f0d682" />
      <rect x="160" y="248" width="192" height="196" fill="#faf6eb" />
      <path d="M256 292c26 20 34 36 34 58v94h-68v-94c0-22 8-38 34-58z" fill="#105c40" />
      <path d="M196 316c12 10 16 18 16 30v76h-32v-76c0-12 4-20 16-30z" fill="#e8dcbe" />
      <path d="M316 316c12 10 16 18 16 30v76h-32v-76c0-12 4-20 16-30z" fill="#e8dcbe" />
      <rect x="116" y="444" width="280" height="12" rx="6" fill="#d4af37" />
    </svg>
  );
}

const VARIANTS = ['dome', 'garden', 'library', 'fortress', 'city', 'path', 'lamp', 'tower', 'flowers', 'gate'] as const;

export function RegionScene({ index, color }: { index: number; color: string }) {
  const variant = VARIANTS[index % VARIANTS.length];
  return (
    <svg viewBox="0 0 200 110" className="region-scene" aria-hidden="true">
      <rect width="200" height="110" fill={color} opacity="0.16" />
      <circle cx="168" cy="24" r="11" fill="#d4af37" opacity="0.85" />
      <path d="M178 14a11 11 0 1 0 6 17 14 14 0 1 1-6-17z" fill={color} opacity="0.35" />
      <g fill="#d4af37">
        <circle cx="26" cy="20" r="2.4" /><circle cx="58" cy="12" r="2" />
        <circle cx="128" cy="16" r="2.2" /><circle cx="92" cy="26" r="1.8" />
      </g>
      <path d="M0 92 Q50 74 100 88 T200 84 V110 H0 Z" fill={color} opacity="0.35" />
      <path d="M0 102 Q60 90 120 100 T200 98 V110 H0 Z" fill={color} opacity="0.55" />
      {variant === 'dome' && (
        <g>
          <path d="M100 30c8 12 34 20 38 42H62c4-22 30-30 38-42z" fill={color} />
          <rect x="98" y="18" width="4" height="14" fill="#d4af37" />
          <rect x="70" y="72" width="60" height="26" fill="#faf6eb" />
          <path d="M100 78c7 5 9 9 9 14v6H91v-6c0-5 2-9 9-14z" fill={color} />
          <rect x="40" y="52" width="10" height="46" fill={color} opacity="0.8" />
          <path d="M45 38c4 5 8 7 9 14H36c1-7 5-9 9-14z" fill="#d4af37" />
          <rect x="150" y="52" width="10" height="46" fill={color} opacity="0.8" />
          <path d="M155 38c4 5 8 7 9 14h-18c1-7 5-9 9-14z" fill="#d4af37" />
        </g>
      )}
      {variant === 'garden' && (
        <g>
          {[45, 85, 125, 160].map((x, i) => (
            <g key={x}>
              <rect x={x - 3} y={70 - (i % 2) * 8} width="6" height="28" fill="#6d4c41" />
              <circle cx={x} cy={58 - (i % 2) * 8} r={17 - (i % 2) * 3} fill={color} opacity={0.75 + (i % 2) * 0.2} />
              <circle cx={x - 6} cy={52 - (i % 2) * 8} r="3" fill="#d4af37" />
              <circle cx={x + 7} cy={62 - (i % 2) * 8} r="3" fill="#e8dcbe" />
            </g>
          ))}
          <path d="M20 98 Q100 84 180 98" stroke="#d4af37" strokeWidth="4" fill="none" strokeDasharray="2 7" strokeLinecap="round" />
        </g>
      )}
      {variant === 'library' && (
        <g>
          <rect x="52" y="34" width="96" height="64" fill="#faf6eb" />
          <path d="M44 36 L100 14 L156 36 Z" fill={color} />
          {[64, 84, 104, 124].map((x, i) => (
            <rect key={x} x={x} y={46 + (i % 2) * 4} width="13" height={44 - (i % 2) * 4} rx="2"
              fill={['#0e6b4a', '#9a3412', '#d4af37', '#33566b'][i]} />
          ))}
          <rect x="52" y="94" width="96" height="5" fill="#6d4c41" />
        </g>
      )}
      {variant === 'fortress' && (
        <g fill={color}>
          <rect x="58" y="42" width="84" height="56" />
          <rect x="46" y="32" width="22" height="66" />
          <rect x="132" y="32" width="22" height="66" />
          {[46, 58, 132, 144].map((x) => <rect key={x} x={x} y="24" width="9" height="10" />)}
          {[72, 92, 112].map((x) => <rect key={x} x={x} y="34" width="10" height="10" />)}
          <path d="M100 62c8 6 11 11 11 18v18H89V80c0-7 3-12 11-18z" fill="#faf6eb" />
          <rect x="98" y="12" width="4" height="24" fill="#6d4c41" />
          <path d="M102 12 l20 6 -20 7z" fill="#d4af37" />
        </g>
      )}
      {variant === 'city' && (
        <g>
          <rect x="36" y="56" width="34" height="42" fill="#faf6eb" />
          <path d="M53 40c5 7 16 10 17 16H36c1-6 12-9 17-16z" fill={color} />
          <rect x="82" y="44" width="40" height="54" fill="#e8dcbe" />
          <path d="M102 26c6 8 19 11 20 18H82c1-7 14-10 20-18z" fill="#d4af37" />
          <rect x="132" y="60" width="32" height="38" fill="#faf6eb" />
          <path d="M148 46c4 6 14 8 16 14h-32c2-6 12-8 16-14z" fill={color} />
          <path d="M102 66c6 4 8 8 8 12v20H94V78c0-4 2-8 8-12z" fill={color} />
        </g>
      )}
      {variant === 'path' && (
        <g>
          <path d="M20 104 C60 70 70 96 100 66 C124 42 150 60 182 34" stroke="#e8dcbe" strokeWidth="9" fill="none" strokeLinecap="round" />
          <path d="M20 104 C60 70 70 96 100 66 C124 42 150 60 182 34" stroke="#d4af37" strokeWidth="3" fill="none" strokeDasharray="1 9" strokeLinecap="round" />
          {[36, 100, 168].map((x, i) => (
            <g key={x}>
              <rect x={x - 2} y={58 - i * 12} width="4" height="22" fill="#6d4c41" />
              <rect x={x - 7} y={44 - i * 12} width="14" height="17" rx="4" fill="#d4af37" />
              <circle cx={x} cy={52 - i * 12} r="4" fill="#fff7d6" />
            </g>
          ))}
        </g>
      )}
      {variant === 'lamp' && (
        <g>
          <path d="M100 8 v18" stroke="#6d4c41" strokeWidth="4" />
          <path d="M82 30 h36 l-6 12 H88z" fill={color} />
          <rect x="86" y="42" width="28" height="38" rx="8" fill="#d4af37" />
          <rect x="93" y="49" width="14" height="24" rx="6" fill="#fff7d6" />
          <path d="M88 80 h24 l-5 12 H93z" fill={color} />
          <circle cx="100" cy="61" r="34" fill="#d4af37" opacity="0.18" />
          <path d="M30 98 h140" stroke={color} strokeWidth="5" strokeLinecap="round" opacity="0.6" />
        </g>
      )}
      {variant === 'tower' && (
        <g>
          <path d="M86 98 L92 34 h16 L114 98z" fill="#faf6eb" />
          <path d="M100 12c6 8 15 11 16 22H84c1-11 10-14 16-22z" fill={color} />
          <rect x="98" y="4" width="4" height="12" fill="#d4af37" />
          {[46, 62, 78].map((y) => (
            <path key={y} d={`M100 ${y}c4 3 6 6 6 10h-12c0-4 2-7 6-10z`} fill="#d4af37" />
          ))}
          <path d="M30 98 Q100 78 170 98" stroke={color} strokeWidth="5" fill="none" opacity="0.7" />
          <path d="M48 92 v-12 M152 92 v-12" stroke={color} strokeWidth="4" opacity="0.7" />
        </g>
      )}
      {variant === 'flowers' && (
        <g>
          {[40, 75, 110, 145, 172].map((x, i) => (
            <g key={x}>
              <path d={`M${x} 100 V${66 + (i % 2) * 8}`} stroke={color} strokeWidth="4" strokeLinecap="round" />
              {[0, 72, 144, 216, 288].map((a) => (
                <circle key={a}
                  cx={x + 9 * Math.cos((a * Math.PI) / 180)}
                  cy={58 + (i % 2) * 8 + 9 * Math.sin((a * Math.PI) / 180)}
                  r="7" fill={i % 2 ? '#d4af37' : color} opacity="0.9" />
              ))}
              <circle cx={x} cy={58 + (i % 2) * 8} r="5" fill="#faf6eb" />
            </g>
          ))}
        </g>
      )}
      {variant === 'gate' && (
        <g>
          <rect x="52" y="34" width="96" height="64" fill="#faf6eb" />
          <path d="M100 16c8 10 34 16 42 26H58c8-10 34-16 42-26z" fill={color} />
          <path d="M100 50c14 10 19 19 19 30v18H81V80c0-11 5-20 19-30z" fill={color} />
          <path d="M100 60c8 6 11 12 11 20v18H89V80c0-8 3-14 11-20z" fill="#d4af37" opacity="0.85" />
          <rect x="34" y="56" width="14" height="42" fill={color} opacity="0.75" />
          <rect x="152" y="56" width="14" height="42" fill={color} opacity="0.75" />
        </g>
      )}
    </svg>
  );
}
