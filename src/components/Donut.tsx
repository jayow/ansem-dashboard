// Minimal SVG donut drawn as abutting arc paths (no dash seams). No chart library.
type Seg = { label: string; value: number; color: string };

export default function Donut({
  segments,
  size = 168,
  thickness = 18,
  centerValue,
  centerLabel,
}: {
  segments: Seg[];
  size?: number;
  thickness?: number;
  centerValue?: string;
  centerLabel?: string;
}) {
  const total = segments.reduce((s, x) => s + x.value, 0) || 1;
  const cx = size / 2;
  const cy = size / 2;
  const r = (size - thickness) / 2;

  // Fractions and their cumulative starts (prefix sums, no mutation).
  const fracs = segments.map((s) => s.value / total);
  const starts = fracs.map((_, i) =>
    fracs.slice(0, i).reduce((a, b) => a + b, 0),
  );

  const point = (deg: number): [number, number] => {
    const a = ((deg - 90) * Math.PI) / 180; // 0deg at top, clockwise
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
  };

  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
      <circle
        cx={cx}
        cy={cy}
        r={r}
        fill="none"
        stroke="#1c1c1c"
        strokeWidth={thickness}
      />
      {segments.map((s, i) => {
        if (s.value <= 0) return null;
        // A segment covering ~the whole ring can't be one arc: draw a full circle.
        if (fracs[i] >= 0.999) {
          return (
            <circle
              key={i}
              cx={cx}
              cy={cy}
              r={r}
              fill="none"
              stroke={s.color}
              strokeWidth={thickness}
            />
          );
        }
        const a0 = starts[i] * 360;
        const a1 = (starts[i] + fracs[i]) * 360;
        const [x0, y0] = point(a0);
        const [x1, y1] = point(a1);
        const large = a1 - a0 > 180 ? 1 : 0;
        return (
          <path
            key={i}
            d={`M ${x0} ${y0} A ${r} ${r} 0 ${large} 1 ${x1} ${y1}`}
            fill="none"
            stroke={s.color}
            strokeWidth={thickness}
            strokeLinecap="butt"
          />
        );
      })}
      {centerValue && (
        <text
          x={cx}
          y={centerLabel ? cy - size * 0.04 : cy}
          textAnchor="middle"
          dominantBaseline="central"
          className="fill-white display"
          style={{ fontSize: size * 0.19 }}
        >
          {centerValue}
        </text>
      )}
      {centerLabel && (
        <text
          x={cx}
          y={cy + size * 0.12}
          textAnchor="middle"
          dominantBaseline="central"
          fill="#8a8a8a"
          style={{ fontSize: size * 0.072, letterSpacing: "0.1em" }}
        >
          {centerLabel}
        </text>
      )}
    </svg>
  );
}
