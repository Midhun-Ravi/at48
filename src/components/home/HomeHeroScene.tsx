import { useEffect, useRef } from 'react';

/**
 * Decorative Home-only scene: dashed routes from Bengaluru to Nandi, Mysuru, Coorg and Ooty, pulsing destination
 * dots, a small car driving the Coorg route, a soft sun and drifting clouds (plus hills on the desktop panel).
 * Animation lives in src/index.css (transform + opacity only, inside prefers-reduced-motion: no-preference).
 * It pauses while off-screen or while the tab is hidden. Hidden from assistive tech; no text, nothing focusable.
 */
type Variant = 'panel' | 'band';
type Pt = [number, number];

const GEO: Record<Variant, {
  w: number; h: number; home: Pt; dests: Pt[]; ctrl: Pt[]; car: Pt;
  sun: [number, number, number]; clouds: [number, number, number][];
}> = {
  // dests / ctrl order: Nandi, Mysuru, Coorg, Ooty. The car drives the Coorg route (index 2).
  panel: {
    w: 400, h: 300, home: [300, 170],
    dests: [[360, 104], [180, 200], [40, 150], [150, 240]],
    ctrl: [[336, 136], [240, 176], [170, 110], [240, 240]],
    car: [170, 135], sun: [350, 48, 16], clouds: [[72, 54, 1], [196, 34, 0.8], [292, 98, 0.7]],
  },
  band: {
    w: 360, h: 40, home: [262, 20],
    dests: [[292, 8], [200, 28], [90, 16], [160, 34]],
    ctrl: [[280, 12], [230, 28], [176, 6], [220, 38]],
    car: [176, 12], sun: [338, 13, 6], clouds: [[36, 12, 0.45], [132, 8, 0.38]],
  },
};

export default function HomeHeroScene({ variant, className = '' }: { variant: Variant; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    let offscreen = false;
    const sync = () => node.toggleAttribute('data-paused', offscreen || document.hidden);
    const io = typeof IntersectionObserver === 'undefined'
      ? null
      : new IntersectionObserver(([entry]) => { offscreen = !entry.isIntersecting; sync(); });
    io?.observe(node);
    document.addEventListener('visibilitychange', sync);
    return () => {
      io?.disconnect();
      document.removeEventListener('visibilitychange', sync);
    };
  }, []);

  const g = GEO[variant];
  const [hx, hy] = g.home;
  return (
    <div ref={ref} data-home-scene={variant} aria-hidden="true" className={`hs hs-${variant} ${className}`}>
      <svg viewBox={`0 0 ${g.w} ${g.h}`} preserveAspectRatio="xMidYMid meet" focusable="false" className="block h-full w-full">
        <circle className="hs-sun-halo fill-verdict-tight-border" cx={g.sun[0]} cy={g.sun[1]} r={g.sun[2] * 1.6} opacity={0.55} />
        <circle className="fill-verdict-tight-border" cx={g.sun[0]} cy={g.sun[1]} r={g.sun[2]} />
        {g.clouds.map(([x, y, s], i) => (
          <g key={i} className={`hs-cloud hs-cloud-${i}`}>
            <g transform={`translate(${x} ${y}) scale(${s})`} className="fill-surface-card">
              <ellipse cx="0" cy="6" rx="22" ry="7" />
              <ellipse cx="-8" cy="1" rx="10" ry="8" />
              <ellipse cx="6" cy="-1" rx="12" ry="10" />
            </g>
          </g>
        ))}
        {variant === 'panel' && (
          <>
            <path className="hs-hill fill-scenic-fore" d="M-20 300V236C60 206 140 222 200 232S330 214 420 226V300Z" />
            <path d="M-20 300V262C80 246 160 270 250 262S370 266 420 258V300Z" className="fill-sage" />
          </>
        )}
        <g fill="none" className="stroke-scenic-mid" strokeWidth="1.6" strokeDasharray="3 4" strokeLinecap="round">
          {g.dests.map(([x, y], i) => (
            <path key={i} d={`M${hx} ${hy}Q${g.ctrl[i][0]} ${g.ctrl[i][1]} ${x} ${y}`} />
          ))}
        </g>
        {g.dests.map(([x, y], i) => (
          <g key={i}>
            <circle className={`hs-ring hs-ring-${i} fill-verdict-comfortable-border`} cx={x} cy={y} r="5" opacity={0} />
            <circle className="fill-verdict-comfortable" cx={x} cy={y} r="3.5" />
          </g>
        ))}
        <circle className="fill-ink" cx={hx} cy={hy} r="5.5" />
        <circle className="fill-surface-card" cx={hx} cy={hy} r="2" />
        <g className={`hs-car hs-car-${variant}`} transform={`translate(${g.car[0]} ${g.car[1]})`}>
          <g className="hs-bob">
            <path className="fill-sage-strong" d="M-5 -2L-2.5 -6H4L6 -2Z" />
            <path className="fill-surface-peach-strong" d="M-3.6 -2.4L-1.9 -5H1V-2.4Z" />
            <rect className="fill-sage-strong" x="-9" y="-2.5" width="18" height="5" rx="2" />
            <circle className="fill-ink" cx="-5" cy="2.8" r="2.2" />
            <circle className="fill-ink" cx="5" cy="2.8" r="2.2" />
          </g>
        </g>
      </svg>
    </div>
  );
}
