"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import {
  Link2, Layers, Square, Circle, RectangleHorizontal,
  Palette, Shield, Ruler, Image as ImageIcon, Download,
  ExternalLink, CheckCircle2, AlertTriangle, Printer,
  Grid2X2, Wand2, RotateCcw, Eye, RefreshCw, Loader2,
  ScanLine, FileJson, TriangleAlert, X, Plus, Minus,
  ChevronRight, Settings2, Layout, Database,
} from "lucide-react";
import { ManagementTab } from "./ManagementTab";

// ─── Types ──────────────────────────────────────────────────────────────────
type DotShape = "square" | "dots" | "rounded" | "classy" | "classy-rounded" | "extra-rounded";
type EyeOuter = "square" | "rounded";
type EyeInner = "square" | "dot" | "rounded";
type OverallShape = "square" | "circle" | "rounded-rectangle";
type ErrorCorrection = "L" | "M" | "Q" | "H";
type Tab = "generator" | "print" | "manage";

interface QRConfig {
  originalUrl: string;
  label: string;
  dotShape: DotShape;
  eyeOuterShape: EyeOuter;
  eyeInnerShape: EyeInner;
  fgColor: string;
  bgColor: string;
  overallShape: OverallShape;
  errorCorrection: ErrorCorrection;
  logoUrl: string | null;
  sizePixels: number;
}

interface GeneratedQR {
  uniqueCode: string;
  trackingUrl: string;
  imageStoragePath: string;
}

interface QRRecord {
  uniqueCode: string;
  originalUrl: string;
  label?: string;
  scanCount: number;
  isActive: boolean;
  createdAt: string;
  imageStoragePath: string;
}

// ─── Defaults ────────────────────────────────────────────────────────────────
const DEFAULT_CONFIG: QRConfig = {
  originalUrl: "https://talentyug.com",
  label: "",
  dotShape: "square",
  eyeOuterShape: "square",
  eyeInnerShape: "square",
  fgColor: "#000000",
  bgColor: "#ffffff",
  overallShape: "square",
  errorCorrection: "H",
  logoUrl: null,
  sizePixels: 512,
};

// ─── Option Definitions ───────────────────────────────────────────────────────
const DOT_SHAPES: { value: DotShape; label: string }[] = [
  { value: "square",         label: "Square" },
  { value: "dots",           label: "Dots" },
  { value: "rounded",        label: "Rounded" },
  { value: "classy",         label: "Classy" },
  { value: "classy-rounded", label: "Classy Rnd" },
  { value: "extra-rounded",  label: "Extra Rnd" },
];

const OVERALL_SHAPES: { value: OverallShape; label: string; Icon: React.FC<{ size: number; className?: string }> }[] = [
  { value: "square",            label: "Square",      Icon: Square },
  { value: "circle",            label: "Circle",      Icon: Circle },
  { value: "rounded-rectangle", label: "Rounded Rect",Icon: RectangleHorizontal },
];

const EC_LEVELS: { value: ErrorCorrection; label: string; desc: string }[] = [
  { value: "L", label: "L",  desc: "7%" },
  { value: "M", label: "M",  desc: "15%" },
  { value: "Q", label: "Q",  desc: "25%" },
  { value: "H", label: "H",  desc: "30% — use with logo" },
];

// ─── Dot Shape SVG previews ───────────────────────────────────────────────────
function DotPreview({ shape, fg }: { shape: DotShape; fg: string }) {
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

// ─── Sub-components ───────────────────────────────────────────────────────────
function Section({ title, icon: Icon, children }: {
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

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="text-xs font-medium text-white/45 mb-1.5 block">{label}</label>
      {children}
    </div>
  );
}

function OptionBtn({ active, onClick, children, id }: {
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

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function Home() {
  const [tab, setTab] = useState<Tab>("generator");
  const isLocalhost = typeof window !== "undefined" && window.location.hostname === "localhost";

  return (
    <div className="min-h-screen bg-[#09090e] text-white" style={{ fontFamily: "'Inter', 'system-ui', sans-serif" }}>
      {/* Header */}
      <header className="border-b border-white/5 px-8 py-4 flex items-center justify-between sticky top-0 z-20 backdrop-blur-md" style={{ background: "rgba(9,9,14,0.85)" }}>
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: "linear-gradient(135deg,#7c3aed,#4f46e5)" }}>
            <ScanLine size={16} className="text-white" />
          </div>
          <div>
            <h1 className="text-sm font-bold text-white leading-none">TalentYug QR Manager</h1>
            <p className="text-[11px] text-white/35 mt-0.5">QR Code Generation & Management</p>
          </div>
        </div>
        {/* Tab switcher */}
        <nav className="flex gap-1 p-1 rounded-xl bg-white/5 border border-white/8">
          {([
            { id: "generator", label: "Generator", Icon: Wand2 },
          { id: "print",     label: "Print Layout", Icon: Printer },
          { id: "manage",   label: "Manage",       Icon: Database },
          ] as const).map(({ id, label, Icon }) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-medium transition-all ${
                tab === id
                  ? "bg-violet-600 text-white shadow"
                  : "text-white/50 hover:text-white/80"
              }`}
            >
              <Icon size={13} /> {label}
            </button>
          ))}
        </nav>
      </header>

      {/* Localhost warning */}
      {isLocalhost && (
        <div className="mx-6 mt-4 px-4 py-3 rounded-xl border border-amber-500/30 bg-amber-500/8 flex items-start gap-3">
          <TriangleAlert size={16} className="text-amber-400 mt-0.5 shrink-0" />
          <div>
            <p className="text-sm font-medium text-amber-300">Running on localhost</p>
            <p className="text-xs text-amber-400/70 mt-0.5">
              QR codes encode <code className="font-mono bg-amber-500/15 px-1 rounded">http://localhost:3000/verify/...</code> — 
              scanning from a phone will fail until you deploy and set <code className="font-mono bg-amber-500/15 px-1 rounded">NEXT_PUBLIC_BASE_URL</code> to your production URL.
            </p>
          </div>
        </div>
      )}

      <div className="p-6">
        {tab === "generator" ? <GeneratorTab /> : tab === "print" ? <PrintLayoutTab /> : <ManagementTab />}
      </div>
    </div>
  );
}

// ─── Generator Tab ─────────────────────────────────────────────────────────────
function GeneratorTab() {
  const [config, setConfig] = useState<QRConfig>(DEFAULT_CONFIG);
  const [previewSrc, setPreviewSrc] = useState<string | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [generated, setGenerated] = useState<GeneratedQR | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const debounceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const fetchPreview = useCallback(async (cfg: QRConfig) => {
    setPreviewLoading(true);
    try {
      const res = await fetch("/api/qr/preview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          dotShape: cfg.dotShape, eyeOuterShape: cfg.eyeOuterShape, eyeInnerShape: cfg.eyeInnerShape,
          fgColor: cfg.fgColor, bgColor: cfg.bgColor, overallShape: cfg.overallShape,
          errorCorrection: cfg.errorCorrection, logoUrl: cfg.logoUrl, sizePixels: 400,
        }),
      });
      const data = await res.json();
      if (data.data?.imageBase64) setPreviewSrc(data.data.imageBase64);
    } catch { /* silent */ }
    finally { setPreviewLoading(false); }
  }, []);

  useEffect(() => {
    if (debounceTimer.current) clearTimeout(debounceTimer.current);
    debounceTimer.current = setTimeout(() => fetchPreview(config), 400);
    return () => { if (debounceTimer.current) clearTimeout(debounceTimer.current); };
  }, [config, fetchPreview]);

  const update = <K extends keyof QRConfig>(key: K, value: QRConfig[K]) =>
    setConfig((prev) => ({ ...prev, [key]: value }));

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingLogo(true);
    try {
      const fd = new FormData();
      fd.append("logo", file);
      const res = await fetch("/api/qr/upload-logo", { method: "POST", body: fd });
      const data = await res.json();
      if (data.data?.logoUrl) update("logoUrl", data.data.logoUrl);
      else setError(data.message ?? "Logo upload failed");
    } catch { setError("Logo upload failed"); }
    finally { setUploadingLogo(false); }
  };

  const handleGenerate = async () => {
    if (!config.originalUrl) { setError("Please enter a destination URL"); return; }
    setGenerating(true); setError(null); setGenerated(null);
    try {
      const res = await fetch("/api/qr/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(config),
      });
      const data = await res.json();
      if (data.error) setError(JSON.stringify(data.details ?? data.message));
      else { setGenerated(data.data); setPreviewSrc(data.data.imageStoragePath); }
    } catch (err) { setError(err instanceof Error ? err.message : "Unknown error"); }
    finally { setGenerating(false); }
  };

  return (
    <div className="max-w-[1400px] mx-auto grid grid-cols-1 lg:grid-cols-[1fr_400px] gap-6">
      {/* Left: Controls */}
      <div className="space-y-4">

        {/* Content */}
        <Section title="Content" icon={Link2}>
          <div className="space-y-3">
            <Field label="Destination URL *">
              <input id="originalUrl" type="url" value={config.originalUrl}
                onChange={(e) => update("originalUrl", e.target.value)}
                placeholder="https://your-destination.com"
                className="w-full bg-white/4 border border-white/10 rounded-lg px-3 py-2 text-sm text-white placeholder-white/25 focus:outline-none focus:border-violet-500/60 focus:ring-1 focus:ring-violet-500/20 transition-all" />
            </Field>
            <Field label="Label (optional)">
              <input id="label" type="text" value={config.label}
                onChange={(e) => update("label", e.target.value)}
                placeholder='e.g. "Office Door Sticker Jan 2025"'
                className="w-full bg-white/4 border border-white/10 rounded-lg px-3 py-2 text-sm text-white placeholder-white/25 focus:outline-none focus:border-violet-500/60 transition-all" />
            </Field>
          </div>
        </Section>

        {/* Dot Shape */}
        <Section title="Dot / Module Shape" icon={Layers}>
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
            {DOT_SHAPES.map((s) => (
              <button key={s.value} id={`dot-${s.value}`}
                onClick={() => update("dotShape", s.value)}
                className={`p-3 rounded-xl border flex flex-col items-center gap-2 transition-all duration-150 ${
                  config.dotShape === s.value
                    ? "border-violet-500 bg-violet-500/15 text-violet-300"
                    : "border-white/10 bg-white/[0.03] text-white/50 hover:border-white/25"
                }`}
              >
                <DotPreview shape={s.value} fg={config.dotShape === s.value ? "#a78bfa" : "#6b7280"} />
                <span className="text-[10px] font-medium">{s.label}</span>
              </button>
            ))}
          </div>
        </Section>

        {/* Eye Shape */}
        <Section title="Eye / Corner Shape" icon={Eye}>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Outer Frame">
              <div className="flex gap-2">
                {[{ value: "square" as EyeOuter, label: "Square" }, { value: "rounded" as EyeOuter, label: "Rounded" }].map((o) => (
                  <OptionBtn key={o.value} id={`eye-outer-${o.value}`} active={config.eyeOuterShape === o.value}
                    onClick={() => update("eyeOuterShape", o.value)}>{o.label}</OptionBtn>
                ))}
              </div>
            </Field>
            <Field label="Inner Dot">
              <div className="flex gap-2">
                {[
                  { value: "square" as EyeInner, label: "Square" },
                  { value: "dot" as EyeInner, label: "Dot" },
                  { value: "rounded" as EyeInner, label: "Rounded" },
                ].map((i) => (
                  <OptionBtn key={i.value} id={`eye-inner-${i.value}`} active={config.eyeInnerShape === i.value}
                    onClick={() => update("eyeInnerShape", i.value)}>{i.label}</OptionBtn>
                ))}
              </div>
            </Field>
          </div>
        </Section>

        {/* Colors */}
        <Section title="Colors" icon={Palette}>
          <div className="grid grid-cols-2 gap-4">
            {[
              { key: "fgColor" as const, label: "Foreground (dark)", hint: "" },
              { key: "bgColor" as const, label: "Background (light)", hint: "Use #ffffff00 for transparent" },
            ].map(({ key, label, hint }) => (
              <Field key={key} label={label}>
                <div className="flex gap-2 items-center">
                  <input id={`${key}-picker`} type="color"
                    value={config[key].slice(0, 7)}
                    onChange={(e) => update(key, e.target.value)}
                    className="w-10 h-10 rounded-lg border border-white/10 cursor-pointer p-0.5 bg-transparent" />
                  <input id={`${key}-text`} type="text"
                    value={config[key]}
                    onChange={(e) => { if (/^#[0-9A-Fa-f]{0,8}$/.test(e.target.value)) update(key, e.target.value); }}
                    className="flex-1 bg-white/4 border border-white/10 rounded-lg px-3 py-2 text-sm font-mono text-white focus:outline-none focus:border-violet-500/60 transition-all"
                    maxLength={9} />
                </div>
                {hint && <p className="text-[10px] text-white/30 mt-1">{hint}</p>}
              </Field>
            ))}
          </div>
        </Section>

        {/* Overall Shape */}
        <Section title="Overall QR Shape" icon={Settings2}>
          <div className="flex gap-3">
            {OVERALL_SHAPES.map(({ value, label, Icon }) => (
              <button key={value} id={`shape-${value}`} onClick={() => update("overallShape", value)}
                className={`flex-1 py-3 rounded-xl border flex flex-col items-center gap-2 transition-all ${
                  config.overallShape === value
                    ? "border-violet-500 bg-violet-500/15 text-violet-300"
                    : "border-white/10 bg-white/[0.03] text-white/50 hover:border-white/25"
                }`}
              >
                <Icon size={22} />
                <span className="text-[11px] font-medium">{label}</span>
              </button>
            ))}
          </div>
          {config.overallShape !== "square" && (
            <p className="mt-3 text-[11px] text-amber-400/80 flex items-center gap-1.5">
              <AlertTriangle size={12} /> Use error correction H with non-square shapes for best scan reliability.
            </p>
          )}
        </Section>

        {/* Error Correction */}
        <Section title="Error Correction Level" icon={Shield}>
          <div className="flex gap-2">
            {EC_LEVELS.map((ec) => (
              <button key={ec.value} id={`ec-${ec.value}`} onClick={() => update("errorCorrection", ec.value)}
                className={`flex-1 py-3 rounded-xl border text-center transition-all ${
                  config.errorCorrection === ec.value
                    ? "border-violet-500 bg-violet-500/15 text-violet-300"
                    : "border-white/10 bg-white/[0.03] text-white/50 hover:border-white/25"
                }`}
              >
                <div className="text-base font-bold font-mono">{ec.label}</div>
                <div className="text-[10px] text-white/40 mt-0.5">{ec.desc}</div>
              </button>
            ))}
          </div>
        </Section>

        {/* Size & Logo */}
        <Section title="Size & Logo" icon={Ruler}>
          <div className="space-y-4">
            <Field label={`Output size: ${config.sizePixels}px × ${config.sizePixels}px`}>
              <input id="sizePixels" type="range" min={200} max={2000} step={50} value={config.sizePixels}
                onChange={(e) => update("sizePixels", Number(e.target.value))}
                className="w-full accent-violet-500" />
              <div className="flex justify-between text-[10px] text-white/30 mt-1"><span>200px</span><span>2000px</span></div>
            </Field>

            <Field label="Logo (center overlay — max 25% of QR area)">
              <div className="space-y-2">
                <div className="flex gap-2 items-center">
                  <label htmlFor="logo-upload"
                    className={`cursor-pointer flex items-center gap-2 px-4 py-2 rounded-lg border border-dashed border-white/20 hover:border-violet-500/50 text-white/50 hover:text-violet-300 text-xs font-medium transition-all ${uploadingLogo ? "opacity-50 pointer-events-none" : ""}`}
                  >
                    {uploadingLogo ? <Loader2 size={13} className="animate-spin" /> : <ImageIcon size={13} />}
                    {uploadingLogo ? "Uploading…" : "Upload to Cloudinary"}
                    <input id="logo-upload" type="file" accept="image/*" onChange={handleLogoUpload} className="hidden" disabled={uploadingLogo} />
                  </label>
                  {config.logoUrl && (
                    <button id="remove-logo" onClick={() => update("logoUrl", null)}
                      className="flex items-center gap-1 px-3 py-2 rounded-lg border border-red-500/30 text-red-400 text-xs hover:bg-red-500/10 transition-all">
                      <X size={12} /> Remove
                    </button>
                  )}
                </div>
                {config.logoUrl && (
                  <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-violet-500/10 border border-violet-500/20">
                    <CheckCircle2 size={12} className="text-violet-400 shrink-0" />
                    <span className="text-violet-400 text-xs font-mono truncate">{config.logoUrl}</span>
                  </div>
                )}
                <input id="logoUrl-input" type="url" value={config.logoUrl ?? ""}
                  onChange={(e) => update("logoUrl", e.target.value || null)}
                  placeholder="…or paste a logo URL"
                  className="w-full bg-white/4 border border-white/10 rounded-lg px-3 py-2 text-sm text-white placeholder-white/25 focus:outline-none focus:border-violet-500/60 transition-all" />
              </div>
            </Field>
          </div>
        </Section>
      </div>

      {/* Right: Preview + Generate */}
      <div className="lg:sticky lg:top-24 h-fit space-y-4">

        {/* Preview */}
        <div className="rounded-2xl border border-white/8 overflow-hidden bg-white/[0.02]">
          <div className="px-4 py-3 border-b border-white/8 flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-medium text-white/70">
              <Eye size={14} className="text-violet-400" /> Live Preview
            </div>
            {previewLoading && <div className="flex items-center gap-1.5 text-[11px] text-violet-400"><RefreshCw size={11} className="animate-spin" /> Rendering…</div>}
          </div>
          <div className="p-6 flex items-center justify-center min-h-[300px]">
            {previewSrc ? (
              <img src={previewSrc} alt="QR Preview"
                className={`rounded-xl transition-opacity duration-300 max-w-full ${previewLoading ? "opacity-50" : "opacity-100"}`}
                style={{ width: 260, height: 260, objectFit: "contain", background: config.bgColor.length <= 7 ? config.bgColor : "transparent", boxShadow: "0 0 40px rgba(139,92,246,0.12)" }}
              />
            ) : (
              <div className="w-[260px] h-[260px] rounded-xl border-2 border-dashed border-white/10 flex items-center justify-center">
                <Loader2 size={20} className="text-white/20 animate-spin" />
              </div>
            )}
          </div>
        </div>

        {/* Generate Button */}
        <button id="generate-btn" onClick={handleGenerate} disabled={generating || !config.originalUrl}
          className="w-full py-3.5 rounded-xl font-semibold text-sm flex items-center justify-center gap-2 transition-all duration-200 disabled:opacity-40 disabled:cursor-not-allowed text-white"
          style={{ background: "linear-gradient(135deg,#7c3aed,#4f46e5)", boxShadow: "0 4px 20px rgba(124,58,237,0.35)" }}>
          {generating ? <><Loader2 size={15} className="animate-spin" /> Uploading to Cloudinary…</> : <><Wand2 size={15} /> Generate & Save QR Code</>}
        </button>
        <button id="reset-btn" onClick={() => { setConfig(DEFAULT_CONFIG); setGenerated(null); setError(null); }}
          className="w-full py-2.5 rounded-xl text-xs font-medium text-white/40 hover:text-white/70 flex items-center justify-center gap-1.5 border border-white/8 hover:border-white/15 transition-all">
          <RotateCcw size={12} /> Reset to defaults
        </button>

        {error && (
          <div className="px-4 py-3 rounded-xl border border-red-500/30 bg-red-500/8 text-red-300 text-sm flex items-start gap-2">
            <AlertTriangle size={14} className="mt-0.5 shrink-0" /> <span>{error}</span>
          </div>
        )}

        {/* Result */}
        {generated && (
          <div className="rounded-2xl border border-emerald-500/20 bg-emerald-500/[0.04] overflow-hidden">
            <div className="px-4 py-3 border-b border-emerald-500/10 flex items-center gap-2">
              <CheckCircle2 size={14} className="text-emerald-400" />
              <span className="text-sm font-medium text-emerald-300">Generated Successfully</span>
            </div>
            <div className="p-4 space-y-3">
              <div>
                <p className="text-[11px] text-white/40 mb-1 uppercase tracking-wider">QR Unique Code (QUC)</p>
                <p className="font-mono text-xl font-bold text-emerald-400 tracking-[0.2em]">{generated.uniqueCode}</p>
              </div>
              <div>
                <p className="text-[11px] text-white/40 mb-1 uppercase tracking-wider">Tracking URL (encoded in QR)</p>
                <a href={generated.trackingUrl} target="_blank" rel="noreferrer"
                  className="text-xs text-violet-300 hover:text-violet-200 break-all flex items-start gap-1">
                  <ExternalLink size={11} className="mt-0.5 shrink-0" /> {generated.trackingUrl}
                </a>
              </div>
              <div className="grid grid-cols-2 gap-2 pt-1">
                {[
                  { id: "dl-png", href: `/api/qr/${generated.uniqueCode}/image`, label: "PNG", Icon: Download },
                  { id: "dl-svg", href: `/api/qr/${generated.uniqueCode}/image?format=svg`, label: "SVG", Icon: Download },
                  { id: "test-scan", href: generated.trackingUrl, label: "Test Scan", Icon: ScanLine },
                  { id: "view-record", href: `/api/qr/${generated.uniqueCode}`, label: "View Record", Icon: FileJson },
                ].map(({ id, href, label, Icon }) => (
                  <a key={id} id={id} href={href} target="_blank" rel="noreferrer"
                    className="py-2.5 rounded-lg border border-white/10 bg-white/[0.03] hover:bg-white/8 text-xs font-medium text-center flex items-center justify-center gap-1.5 text-white/60 hover:text-white/90 transition-all">
                    <Icon size={12} /> {label}
                  </a>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* API quick links */}
        <div className="rounded-xl border border-white/8 p-4">
          <p className="text-[11px] font-medium text-white/35 uppercase tracking-wider mb-3">Quick API Links</p>
          {[
            { label: "GET /api/qr", href: "/api/qr", method: "GET" },
            { label: "GET /api/qr?page=1&limit=5", href: "/api/qr?page=1&limit=5", method: "GET" },
          ].map((link) => (
            <a key={link.href} href={link.href} target="_blank" rel="noreferrer"
              className="flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-white/5 transition-all group">
              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-400 shrink-0">{link.method}</span>
              <span className="text-xs text-white/45 group-hover:text-white/75 font-mono truncate">{link.label}</span>
              <ChevronRight size={12} className="ml-auto text-white/20 group-hover:text-white/50" />
            </a>
          ))}
        </div>
      </div>
    </div>
  );
}

// ─── Print Layout Tab ──────────────────────────────────────────────────────────
function PrintLayoutTab() {
  const [qrList, setQrList] = useState<QRRecord[]>([]);
  const [selectedCodes, setSelectedCodes] = useState<string[]>([]);
  const [paperSize, setPaperSize] = useState<"A4" | "A5" | "Letter">("A4");
  const [columns, setColumns] = useState(3);
  const [rows, setRows] = useState(4);
  const [showLabel, setShowLabel] = useState(true);
  const [showUniqueCode, setShowUniqueCode] = useState(true);
  const [margin, setMargin] = useState(20);
  const [padding, setPadding] = useState(10);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resultPages, setResultPages] = useState<string[] | null>(null);

  useEffect(() => {
    fetch("/api/qr?limit=50")
      .then((r) => r.json())
      .then((d) => { if (d.data) setQrList(d.data); })
      .catch(() => {});
  }, []);

  const toggleCode = (code: string) =>
    setSelectedCodes((prev) => prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]);

  const handleGenerate = async () => {
    if (selectedCodes.length === 0) { setError("Select at least one QR code"); return; }
    setGenerating(true); setError(null); setResultPages(null);
    try {
      const res = await fetch("/api/qr/print-layout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ paperSize, columns, rows, qrCodes: selectedCodes, showLabel, showUniqueCode, margin, padding }),
      });
      if (res.headers.get("content-type")?.includes("image/png")) {
        // Single page — PNG blob
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        setResultPages([url]);
      } else {
        // Multi-page — JSON with base64 pages
        const data = await res.json();
        if (data.error) { setError(data.message); return; }
        const pages = (data.pages as { data: string }[]).map(
          (p) => `data:image/png;base64,${p.data}`
        );
        setResultPages(pages);
      }
    } catch (err) { setError(err instanceof Error ? err.message : "Failed"); }
    finally { setGenerating(false); }
  };

  const codesPerPage = columns * rows;
  const totalPages = selectedCodes.length > 0 ? Math.ceil(selectedCodes.length / codesPerPage) : 0;

  return (
    <div className="max-w-[1200px] mx-auto grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-6">

      {/* Left: QR Selection + Config */}
      <div className="space-y-4">

        {/* QR code selector */}
        <div className="rounded-2xl border border-white/8 overflow-hidden bg-white/[0.02]">
          <div className="px-5 py-3.5 border-b border-white/5 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <Grid2X2 size={14} className="text-violet-400" />
              <span className="text-sm font-semibold text-white/80">Select QR Codes</span>
            </div>
            <div className="flex gap-2">
              <button onClick={() => setSelectedCodes(qrList.map((q) => q.uniqueCode))}
                className="text-xs text-violet-400 hover:text-violet-300 flex items-center gap-1"><Plus size={11} /> All</button>
              <button onClick={() => setSelectedCodes([])}
                className="text-xs text-white/40 hover:text-white/70 flex items-center gap-1"><Minus size={11} /> None</button>
            </div>
          </div>
          <div className="p-4">
            {qrList.length === 0 ? (
              <div className="text-center py-10 text-white/30">
                <ScanLine size={32} className="mx-auto mb-3 opacity-30" />
                <p className="text-sm">No QR codes yet. Generate some in the Generator tab.</p>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-80 overflow-y-auto pr-1">
                {qrList.map((qr) => {
                  const selected = selectedCodes.includes(qr.uniqueCode);
                  return (
                    <button key={qr.uniqueCode} id={`select-${qr.uniqueCode}`} onClick={() => toggleCode(qr.uniqueCode)}
                      className={`p-3 rounded-xl border text-left transition-all ${
                        selected
                          ? "border-violet-500 bg-violet-500/15"
                          : "border-white/10 bg-white/[0.03] hover:border-white/25"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-1 mb-2">
                        <span className="font-mono text-[10px] text-white/60">{qr.uniqueCode}</span>
                        {selected && <CheckCircle2 size={12} className="text-violet-400 shrink-0" />}
                      </div>
                      {qr.imageStoragePath && (
                        <img src={qr.imageStoragePath} alt={qr.uniqueCode} className="w-12 h-12 rounded object-contain bg-white mb-2" />
                      )}
                      <p className="text-[10px] text-white/50 truncate">{qr.label || qr.originalUrl}</p>
                      <div className="flex items-center gap-1 mt-1">
                        <ScanLine size={9} className="text-white/30" />
                        <span className="text-[10px] text-white/30">{qr.scanCount} scans</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Layout Config */}
        <div className="rounded-2xl border border-white/8 overflow-hidden bg-white/[0.02]">
          <div className="px-5 py-3.5 border-b border-white/5 flex items-center gap-2.5">
            <Layout size={14} className="text-violet-400" />
            <span className="text-sm font-semibold text-white/80">Layout Configuration</span>
          </div>
          <div className="p-5 grid grid-cols-2 sm:grid-cols-3 gap-4">
            <Field label="Paper Size">
              <select id="paper-size" value={paperSize} onChange={(e) => setPaperSize(e.target.value as typeof paperSize)}
                className="w-full bg-white/4 border border-white/10 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-violet-500/60 transition-all">
                {["A4", "A5", "Letter"].map((s) => <option key={s} value={s} className="bg-[#09090e]">{s}</option>)}
              </select>
            </Field>
            <Field label={`Columns: ${columns}`}>
              <input id="columns" type="range" min={1} max={10} value={columns} onChange={(e) => setColumns(Number(e.target.value))}
                className="w-full accent-violet-500" />
            </Field>
            <Field label={`Rows: ${rows}`}>
              <input id="rows" type="range" min={1} max={20} value={rows} onChange={(e) => setRows(Number(e.target.value))}
                className="w-full accent-violet-500" />
            </Field>
            <Field label={`Margin: ${margin}px`}>
              <input id="margin" type="range" min={0} max={80} step={5} value={margin} onChange={(e) => setMargin(Number(e.target.value))}
                className="w-full accent-violet-500" />
            </Field>
            <Field label={`Padding: ${padding}px`}>
              <input id="padding" type="range" min={0} max={40} step={5} value={padding} onChange={(e) => setPadding(Number(e.target.value))}
                className="w-full accent-violet-500" />
            </Field>
            <div className="flex flex-col gap-2">
              {[
                { id: "show-label", label: "Show Label", value: showLabel, set: setShowLabel },
                { id: "show-code", label: "Show QUC", value: showUniqueCode, set: setShowUniqueCode },
              ].map(({ id, label, value, set }) => (
                <button key={id} id={id} onClick={() => set(!value)}
                  className={`flex items-center gap-2 px-3 py-2 rounded-lg border text-xs font-medium transition-all ${
                    value ? "border-violet-500/50 bg-violet-500/10 text-violet-300" : "border-white/10 text-white/40 hover:border-white/25"
                  }`}>
                  <div className={`w-3.5 h-3.5 rounded flex items-center justify-center ${value ? "bg-violet-500" : "border border-white/30"}`}>
                    {value && <CheckCircle2 size={10} className="text-white" />}
                  </div>
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Right: Summary + Generate */}
      <div className="lg:sticky lg:top-24 h-fit space-y-4">
        <div className="rounded-2xl border border-white/8 p-5 bg-white/[0.02] space-y-4">
          <p className="text-sm font-semibold text-white/80 flex items-center gap-2"><Printer size={14} className="text-violet-400" /> Print Summary</p>
          <div className="space-y-2 text-xs text-white/50">
            {[
              ["Paper", paperSize],
              ["Grid", `${columns} col × ${rows} row`],
              ["Per page", `${codesPerPage} QR codes`],
              ["Selected", `${selectedCodes.length} codes`],
              ["Pages needed", `${totalPages}`],
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between">
                <span className="text-white/35">{k}</span>
                <span className="text-white/70 font-medium">{v}</span>
              </div>
            ))}
          </div>

          <button id="generate-print-btn" onClick={handleGenerate}
            disabled={generating || selectedCodes.length === 0}
            className="w-full py-3.5 rounded-xl font-semibold text-sm flex items-center justify-center gap-2 text-white disabled:opacity-40 disabled:cursor-not-allowed transition-all"
            style={{ background: "linear-gradient(135deg,#7c3aed,#4f46e5)", boxShadow: "0 4px 20px rgba(124,58,237,0.3)" }}>
            {generating ? <><Loader2 size={14} className="animate-spin" /> Generating…</> : <><Printer size={14} /> Generate Print Layout</>}
          </button>

          {error && (
            <div className="px-3 py-2.5 rounded-xl border border-red-500/30 bg-red-500/8 text-red-300 text-xs flex items-start gap-2">
              <AlertTriangle size={12} className="mt-0.5 shrink-0" /> {error}
            </div>
          )}
        </div>

        {/* Result pages */}
        {resultPages && (
          <div className="rounded-2xl border border-emerald-500/20 bg-emerald-500/[0.04] overflow-hidden">
            <div className="px-4 py-3 border-b border-emerald-500/10 flex items-center gap-2">
              <CheckCircle2 size={14} className="text-emerald-400" />
              <span className="text-sm font-medium text-emerald-300">{resultPages.length} page{resultPages.length > 1 ? "s" : ""} generated</span>
            </div>
            <div className="p-4 space-y-3">
              {resultPages.map((src, i) => (
                <div key={i} className="rounded-lg overflow-hidden border border-white/8">
                  <img src={src} alt={`Page ${i + 1}`} className="w-full" />
                  <a id={`dl-page-${i + 1}`} href={src} download={`print-layout-page-${i + 1}.png`}
                    className="flex items-center justify-center gap-1.5 py-2.5 text-xs text-white/60 hover:text-white/90 hover:bg-white/5 transition-all border-t border-white/8">
                    <Download size={12} /> Download Page {i + 1}
                  </a>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
