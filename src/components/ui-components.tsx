import React from "react";

export function DotPreview({ shape, fg }: { shape: string; fg: string }) {
  const positions = [0, 1, 2];
  return (
    <svg width="36" height="36" viewBox="0 0 9 9">
      {positions.flatMap((r) =>
        positions.map((c) => {
          const x = c * 3 + 0.15;
          const y = r * 3 + 0.15;
          const s = 2.7;
          if (shape === "dots") return <circle key={`${r}-${c}`} cx={x + s / 2} cy={y + s / 2} r={s / 2} fill={fg} />;
          if (shape === "extra-rounded") return <rect key={`${r}-${c}`} x={x} y={y} width={s} height={s} rx={s / 2} fill={fg} />;
          if (shape === "rounded" || shape === "classy" || shape === "classy-rounded")
            return <rect key={`${r}-${c}`} x={x} y={y} width={s} height={s} rx={0.8} fill={fg} />;
          return <rect key={`${r}-${c}`} x={x} y={y} width={s} height={s} fill={fg} />;
        })
      )}
    </svg>
  );
}

export function Section({ title, icon: Icon, children }: {
  title: string;
  icon: React.FC<{ size: number; className?: string }>;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-white/8 overflow-hidden bg-white/[0.02]">
      <div className="px-5 py-3.5 border-b border-white/5 flex items-center gap-2.5">
        <Icon size={14} className="text-violet-400" />
        <span className="text-sm font-semibold text-white/80">{title}</span>
      </div>
      <div className="p-5">{children}</div>
    </div>
  );
}

export function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="text-xs font-medium text-white/45 mb-1.5 block">{label}</label>
      {children}
    </div>
  );
}

export function OptionBtn({ active, onClick, children, id }: {
  active: boolean; onClick: () => void; children: React.ReactNode; id?: string;
}) {
  return (
    <button
      id={id}
      onClick={onClick}
      className={`px-3 py-2 rounded-lg border text-xs font-medium transition-all duration-150 ${
        active
          ? "border-violet-500 bg-violet-500/15 text-violet-300"
          : "border-white/10 bg-white/3 text-white/50 hover:border-white/25 hover:text-white/75"
      }`}
    >{children}</button>
  );
}
