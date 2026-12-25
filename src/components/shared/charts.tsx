import { formatRupiah } from "@/lib/format";
import { cn } from "@/lib/utils";

export function StatCard({
  label,
  value,
  hint,
  icon,
  tone = "primary",
  className,
}: {
  label: string;
  value: string | number;
  hint?: string;
  icon?: React.ReactNode;
  tone?: "primary" | "amber" | "sky" | "rose" | "violet";
  className?: string;
}) {
  const tones: Record<string, string> = {
    primary: "bg-primary-light text-primary-dark",
    amber: "bg-amber-100 text-amber-700",
    sky: "bg-sky-100 text-sky-700",
    rose: "bg-rose-100 text-rose-700",
    violet: "bg-violet-100 text-violet-700",
  };
  return (
    <div className={cn("rounded-2xl border border-line bg-surface p-4 shadow-[var(--shadow-soft)] sm:p-5", className)}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium text-muted">{label}</p>
          <p className="mt-1.5 truncate font-display text-2xl font-extrabold tracking-tight text-ink">{value}</p>
          {hint ? <p className="mt-1 text-[11px] leading-snug text-muted">{hint}</p> : null}
        </div>
        {icon ? <span className={cn("grid size-10 shrink-0 place-items-center rounded-xl [&_svg]:size-5", tones[tone])}>{icon}</span> : null}
      </div>
    </div>
  );
}

/** Grafik area SVG ringan (tanpa dependensi chart eksternal). */
export function AreaChart({
  data,
  height = 180,
  format = "rupiah",
}: {
  data: { label: string; value: number }[];
  height?: number;
  format?: "rupiah" | "number";
}) {
  const width = 720;
  const padX = 8;
  const padTop = 14;
  const padBottom = 26;
  const max = Math.max(1, ...data.map((d) => d.value));
  const innerH = height - padTop - padBottom;
  const stepX = data.length > 1 ? (width - padX * 2) / (data.length - 1) : 0;
  const points = data.map((d, i) => {
    const x = padX + i * stepX;
    const y = padTop + innerH - (d.value / max) * innerH;
    return { x, y, ...d };
  });
  const line = points.map((p, i) => `${i === 0 ? "M" : "L"}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
  const area = `${line} L${padX + (data.length - 1) * stepX},${padTop + innerH} L${padX},${padTop + innerH} Z`;
  const fmt = (v: number) => (format === "rupiah" ? formatRupiah(v) : String(v));
  if (data.length === 0) return <div className="grid h-40 place-items-center text-sm text-muted">Belum ada data.</div>;
  return (
    <div className="w-full">
      <svg viewBox={`0 0 ${width} ${height}`} className="h-auto w-full" role="img" aria-label="Grafik tren">
        <defs>
          <linearGradient id="teras-area" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#166534" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#166534" stopOpacity="0.02" />
          </linearGradient>
        </defs>
        {[0, 0.5, 1].map((t) => (
          <line key={t} x1={padX} x2={width - padX} y1={padTop + innerH * t} y2={padTop + innerH * t} stroke="#E7EAE5" strokeDasharray="4 4" />
        ))}
        <path d={area} fill="url(#teras-area)" />
        <path d={line} fill="none" stroke="#166534" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        {points.map((p) => (
          <g key={p.label + p.x}>
            <circle cx={p.x} cy={p.y} r="3.5" fill="#fff" stroke="#166534" strokeWidth="2" />
            <title>{`${p.label}: ${fmt(p.value)}`}</title>
          </g>
        ))}
        {points.map((p, i) => {
          const every = Math.max(1, Math.ceil(points.length / 7));
          if (i % every !== 0 && i !== points.length - 1) return null;
          return (
            <text key={`l-${p.x}`} x={p.x} y={height - 6} textAnchor="middle" fontSize="11" fill="#69756C" fontFamily="Inter, sans-serif">
              {p.label}
            </text>
          );
        })}
      </svg>
      <div className="mt-1 flex items-center justify-between text-xs text-muted">
        <span>Tertinggi: {fmt(max)}</span>
        <span>Total: {fmt(data.reduce((s, d) => s + d.value, 0))}</span>
      </div>
    </div>
  );
}

export function EmptyState({ title, description, action }: { title: string; description?: string; action?: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-dashed border-line bg-surface p-8 text-center">
      <p className="font-display font-bold text-ink">{title}</p>
      {description ? <p className="mx-auto mt-1 max-w-md text-sm text-muted">{description}</p> : null}
      {action ? <div className="mt-4 flex justify-center">{action}</div> : null}
    </div>
  );
}
