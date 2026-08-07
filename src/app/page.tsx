"use client";

import { useState } from "react";
import { Wand2, Printer, Database, ScanLine, TriangleAlert } from "lucide-react";
import { ManagementTab } from "../components/ManagementTab";
import { GeneratorTab } from "../components/GeneratorTab";
import { PrintLayoutTab } from "../components/PrintLayoutTab";
import { Tab } from "../types/frontend";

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
