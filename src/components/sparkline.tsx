export function Sparkline({
  values,
  width = 120,
  height = 32,
  className,
}: {
  values: number[];
  width?: number;
  height?: number;
  className?: string;
}) {
  if (values.length < 2) {
    return (
      <svg width={width} height={height} className={className} role="img" aria-label="Not enough observations for a trend">
        <line x1="2" y1={height - 4} x2={width - 2} y2={height - 4} stroke="#DEDCD3" strokeWidth="1.5" strokeDasharray="3 3" />
      </svg>
    );
  }
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const step = (width - 4) / (values.length - 1);
  const points = values
    .map((v, i) => {
      const x = 2 + i * step;
      const y = height - 4 - ((v - min) / span) * (height - 8);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
  const last = values[values.length - 1];
  const first = values[0];
  const stroke = last <= first ? "#20865A" : "#C4432B";
  return (
    <svg width={width} height={height} className={className} role="img" aria-label={`Trend from ${first} to ${last}`}>
      <polyline points={points} fill="none" stroke={stroke} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
