"use client";
import { useMemo, useState } from "react";

type P = { b: string; sessions: number; injected: number; checkouts: number };

/** Sessions per hour/day, stacked: clean (slot 1) under injected (slot 2). Hover for exact values. */
export function TimeChart({ data, unit }: { data: P[]; unit: "hour" | "day" }) {
  const [hi, setHi] = useState<number | null>(null);
  const W = 960, H = 220, L = 40, B = 24, T = 8;
  const max = useMemo(() => Math.max(1, ...data.map((d) => d.sessions)), [data]);
  const step = (W - L) / Math.max(1, data.length);
  const bw = Math.max(2, Math.min(28, step - 2));
  const y = (v: number) => T + (H - T - B) * (1 - v / max);
  const ticks = [0, 0.5, 1].map((t) => Math.round(max * t));
  const lab = (s: string) => (unit === "day" ? s.slice(5, 10) : s.slice(11, 16));
  const every = Math.ceil(data.length / 12);
  if (!data.length) return <div className="py-10 text-center text-[13px] text-muted">No sessions in this range.</div>;
  const h = hi !== null ? data[hi] : null;
  return (
    <div className="relative">
      <div className="mb-2 flex items-center gap-4 text-[12px] text-muted">
        <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: "var(--series-clean)" }} />No injection signs</span>
        <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: "var(--series-inj)" }} />With injection signs</span>
        <span className="ml-auto">Times in IST, per {unit}</span>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label="Sessions over time" onMouseLeave={() => setHi(null)}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={L} x2={W} y1={y(t)} y2={y(t)} stroke="var(--line)" strokeWidth={1} />
            <text x={L - 6} y={y(t) + 4} textAnchor="end" fontSize={11} fill="var(--faint)" className="tnum">{t}</text>
          </g>
        ))}
        {data.map((d, i) => {
          const x = L + i * step + (step - bw) / 2;
          const clean = d.sessions - d.injected;
          const yc = y(clean), yi = y(d.sessions);
          return (
            <g key={d.b} onMouseEnter={() => setHi(i)}>
              <rect x={L + i * step} y={T} width={step} height={H - T - B} fill="transparent" />
              {clean > 0 && <rect x={x} y={yc} width={bw} height={H - B - yc} rx={Math.min(3, bw / 3)} fill="var(--series-clean)" opacity={hi === null || hi === i ? 1 : 0.45} />}
              {d.injected > 0 && <rect x={x} y={yi} width={bw} height={Math.max(1, yc - yi - (clean > 0 ? 2 : 0))} rx={Math.min(3, bw / 3)} fill="var(--series-inj)" opacity={hi === null || hi === i ? 1 : 0.45} />}
              {i % every === 0 && <text x={L + i * step + step / 2} y={H - 6} textAnchor="middle" fontSize={11} fill="var(--faint)">{lab(d.b)}</text>}
            </g>
          );
        })}
      </svg>
      {h && hi !== null && (
        <div
          className="card pointer-events-none absolute top-6 z-10 px-3 py-2 text-[12px] shadow-md"
          style={{ left: `min(calc(${((L + hi * step + step / 2) / W) * 100}% + 12px), calc(100% - 190px))` }}
        >
          <div className="mb-1 font-medium">{unit === "day" ? h.b.slice(0, 10) : h.b.replace("T", " ")} IST</div>
          <div className="tnum">Sessions <b>{h.sessions}</b></div>
          <div className="tnum">With injection signs <b>{h.injected}</b> ({h.sessions ? Math.round((h.injected / h.sessions) * 100) : 0}%)</div>
          <div className="tnum">Reached checkout <b>{h.checkouts}</b></div>
        </div>
      )}
    </div>
  );
}
