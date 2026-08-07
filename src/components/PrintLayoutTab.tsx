"use client";

import { useState, useEffect } from "react";
import { Printer, Grid2X2, ScanLine, CheckCircle2, AlertTriangle, Layout, Plus, Minus, Download, Loader2 } from "lucide-react";
import { QRRecord } from "../types/frontend";
import { Field } from "./ui-components";

export function PrintLayoutTab() {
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
        if (!res.ok || data.error) throw new Error(data.message || "Failed to generate print layout");
        const pages = (data.pages as { data: string }[]).map(
          (p) => `data:image/png;base64,${p.data}`
        );
        setResultPages(pages);
      }
    } catch (err) { 
      setError(err instanceof Error ? err.message : "Failed to generate print layout"); 
    }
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
                        <img src={qr.imageStoragePath} alt={qr.uniqueCode} className="w-12 h-12 rounded object-contain mb-2" />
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
