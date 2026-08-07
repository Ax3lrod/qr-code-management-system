"use client";

import { useState, useEffect, useCallback } from "react";
import {
  Database, Pencil, Trash2, ToggleLeft, ToggleRight,
  Search, Filter, Info, RefreshCw, Loader2, X,
  CheckCircle2, AlertTriangle, ScanLine, Eye,
} from "lucide-react";

interface QRListItem {
  uniqueCode: string;
  originalUrl: string;
  label?: string;
  imageStoragePath: string;
  scanCount: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export function ManagementTab() {
  const [records, setRecords] = useState<QRListItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [filterActive, setFilterActive] = useState<"" | "true" | "false">("");
  const [loading, setLoading] = useState(false);
  const [editTarget, setEditTarget] = useState<QRListItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<QRListItem | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [editLoading, setEditLoading] = useState(false);
  const [editLabel, setEditLabel] = useState("");
  const [editUrl, setEditUrl] = useState("");
  const [toast, setToast] = useState<{ msg: string; type: "ok" | "err" } | null>(null);
  const limit = 10;

  const showToast = (msg: string, type: "ok" | "err" = "ok") => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3000);
  };

  const fetchRecords = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(page), limit: String(limit) });
      if (search) params.set("label", search);
      if (filterActive) params.set("isActive", filterActive);
      const res = await fetch(`/api/qr?${params}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Failed to load records");
      if (data.data) { setRecords(data.data); setTotal(data.meta?.total ?? 0); }
    } catch (err) { 
      showToast(err instanceof Error ? err.message : "Failed to load records", "err"); 
    }
    finally { setLoading(false); }
  }, [page, search, filterActive]);

  useEffect(() => {
    // eslint-disable-next-line
    fetchRecords();
  }, [fetchRecords]);

  const handleToggleActive = async (r: QRListItem) => {
    try {
      const res = await fetch(`/api/qr/${r.uniqueCode}/activate`, { 
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !r.isActive })
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.message || "Failed to toggle");
      showToast(`QR ${r.isActive ? "deactivated" : "activated"}`);
      fetchRecords();
    } catch (err) { 
      showToast(err instanceof Error ? err.message : "Failed to toggle", "err"); 
    }
  };

  const openEdit = (r: QRListItem) => {
    setEditTarget(r); setEditLabel(r.label ?? ""); setEditUrl(r.originalUrl);
  };

  const handleEdit = async () => {
    if (!editTarget) return;
    setEditLoading(true);
    try {
      const res = await fetch(`/api/qr/${editTarget.uniqueCode}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ label: editLabel, originalUrl: editUrl }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.message || "Update failed");
      showToast("Updated"); setEditTarget(null); fetchRecords();
    } catch (err) { 
      showToast(err instanceof Error ? err.message : "Update failed", "err"); 
    }
    finally { setEditLoading(false); }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleteLoading(true);
    try {
      const res = await fetch(`/api/qr/${deleteTarget.uniqueCode}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.message || "Delete failed");
      showToast("Deleted"); setDeleteTarget(null); fetchRecords();
    } catch (err) { 
      showToast(err instanceof Error ? err.message : "Delete failed", "err"); 
    }
    finally { setDeleteLoading(false); }
  };

  const totalPages = Math.ceil(total / limit);

  return (
    <div className="max-w-[1100px] mx-auto space-y-4">
      {/* Toast */}
      {toast && (
        <div className={`fixed top-20 right-6 z-50 flex items-center gap-2 px-4 py-3 rounded-xl border shadow-xl text-sm font-medium ${
          toast.type === "ok" ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300" : "border-red-500/30 bg-red-500/10 text-red-300"
        }`}>
          {toast.type === "ok" ? <CheckCircle2 size={14} /> : <AlertTriangle size={14} />} {toast.msg}
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-white/30" />
          <input id="search-label" type="text" placeholder="Search by label…" value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            className="w-full bg-white/4 border border-white/10 rounded-lg pl-9 pr-3 py-2 text-sm text-white placeholder-white/25 focus:outline-none focus:border-violet-500/60 transition-all" />
        </div>
        <div className="flex gap-2 items-center">
          <Filter size={13} className="text-white/30 shrink-0" />
          {(["", "true", "false"] as const).map((v) => (
            <button key={v} id={`filter-${v || "all"}`} onClick={() => { setFilterActive(v); setPage(1); }}
              className={`px-3 py-2 rounded-lg border text-xs font-medium transition-all ${filterActive === v ? "border-violet-500 bg-violet-500/15 text-violet-300" : "border-white/10 text-white/40 hover:border-white/25"}`}>
              {v === "" ? "All" : v === "true" ? "Active" : "Inactive"}
            </button>
          ))}
          <button id="refresh-btn" onClick={fetchRecords} className="p-2 rounded-lg border border-white/10 text-white/40 hover:text-white/70 transition-all">
            <RefreshCw size={13} className={loading ? "animate-spin" : ""} />
          </button>
        </div>
      </div>

      <div className="flex items-center gap-2 text-xs text-white/35">
        <Info size={12} /> <span>{total} total · page {page} of {totalPages || 1}</span>
      </div>

      {/* Records */}
      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 size={24} className="text-violet-400 animate-spin" />
        </div>
      ) : records.length === 0 ? (
        <div className="text-center py-16 text-white/30">
          <Database size={36} className="mx-auto mb-3 opacity-30" />
          <p className="text-sm">No QR codes found.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {records.map((r) => (
            <div key={r.uniqueCode} className="rounded-xl border border-white/8 bg-white/[0.02] p-4 flex items-center gap-4 hover:border-white/15 transition-all">
              {r.imageStoragePath
                ? <img src={r.imageStoragePath} alt={r.uniqueCode} className="w-14 h-14 rounded-lg object-contain shrink-0" />
                : <div className="w-14 h-14 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center shrink-0"><ScanLine size={20} className="text-white/20" /></div>
              }
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <span className="font-mono text-xs font-bold text-violet-400 tracking-wider">{r.uniqueCode}</span>
                  <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-medium ${r.isActive ? "bg-emerald-500/15 text-emerald-400" : "bg-red-500/15 text-red-400"}`}>
                    {r.isActive ? "Active" : "Inactive"}
                  </span>
                </div>
                <p className="text-sm text-white/70 truncate">{r.label || <span className="text-white/30 italic">No label</span>}</p>
                <p className="text-xs text-white/35 truncate">{r.originalUrl}</p>
                <div className="flex items-center gap-3 mt-1.5">
                  <span className="text-[10px] text-white/30 flex items-center gap-1"><ScanLine size={9} /> {r.scanCount} scans</span>
                  <span className="text-[10px] text-white/30">created {new Date(r.createdAt).toLocaleDateString()}</span>
                  <span className="text-[10px] text-white/20">updated {new Date(r.updatedAt).toLocaleDateString()}</span>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <a id={`view-${r.uniqueCode}`} href={`/api/qr/${r.uniqueCode}/image`} target="_blank" rel="noreferrer"
                  className="p-2 rounded-lg border border-white/10 text-white/40 hover:text-white/80 hover:border-white/25 transition-all" title="View image">
                  <Eye size={14} />
                </a>
                <button id={`toggle-${r.uniqueCode}`} onClick={() => handleToggleActive(r)}
                  className="p-2 rounded-lg border border-white/10 hover:border-white/25 transition-all" title={r.isActive ? "Deactivate" : "Activate"}>
                  {r.isActive ? <ToggleRight size={14} className="text-emerald-400" /> : <ToggleLeft size={14} className="text-white/40" />}
                </button>
                <button id={`edit-${r.uniqueCode}`} onClick={() => openEdit(r)}
                  className="p-2 rounded-lg border border-white/10 text-white/40 hover:text-violet-300 hover:border-violet-500/40 transition-all" title="Edit">
                  <Pencil size={14} />
                </button>
                <button id={`delete-${r.uniqueCode}`} onClick={() => setDeleteTarget(r)}
                  className="p-2 rounded-lg border border-white/10 text-white/40 hover:text-red-300 hover:border-red-500/40 transition-all" title="Delete">
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2 pt-2">
          <button id="prev-page" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}
            className="px-3 py-1.5 rounded-lg border border-white/10 text-xs text-white/40 disabled:opacity-30 hover:border-white/25 transition-all">Prev</button>
          <span className="text-xs text-white/35">{page} / {totalPages}</span>
          <button id="next-page" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}
            className="px-3 py-1.5 rounded-lg border border-white/10 text-xs text-white/40 disabled:opacity-30 hover:border-white/25 transition-all">Next</button>
        </div>
      )}

      {/* Edit Modal */}
      {editTarget && (
        <div className="fixed inset-0 z-40 flex items-center justify-center p-4" style={{ background: "rgba(0,0,0,0.75)" }}>
          <div className="w-full max-w-md rounded-2xl border border-white/10 bg-[#111118] p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-white flex items-center gap-2"><Pencil size={15} className="text-violet-400" /> Edit QR Code</h3>
              <button onClick={() => setEditTarget(null)} className="text-white/40 hover:text-white/80"><X size={16} /></button>
            </div>
            <p className="text-xs text-white/35 font-mono bg-white/[0.03] px-3 py-1.5 rounded-lg">{editTarget.uniqueCode}</p>
            <div>
              <label className="text-xs font-medium text-white/45 mb-1.5 block">Label</label>
              <input type="text" value={editLabel} onChange={(e) => setEditLabel(e.target.value)} placeholder="Optional label"
                className="w-full bg-white/4 border border-white/10 rounded-lg px-3 py-2 text-sm text-white placeholder-white/25 focus:outline-none focus:border-violet-500/60 transition-all" />
            </div>
            <div>
              <label className="text-xs font-medium text-white/45 mb-1.5 block">Destination URL</label>
              <input type="url" value={editUrl} onChange={(e) => setEditUrl(e.target.value)} placeholder="https://..."
                className="w-full bg-white/4 border border-white/10 rounded-lg px-3 py-2 text-sm text-white placeholder-white/25 focus:outline-none focus:border-violet-500/60 transition-all" />
            </div>
            <div className="flex gap-3 pt-2">
              <button onClick={() => setEditTarget(null)} className="flex-1 py-2.5 rounded-xl border border-white/10 text-sm text-white/50 hover:text-white/80 transition-all">Cancel</button>
              <button id="confirm-edit" onClick={handleEdit} disabled={editLoading}
                className="flex-1 py-2.5 rounded-xl text-sm font-semibold text-white flex items-center justify-center gap-2 disabled:opacity-50 transition-all"
                style={{ background: "linear-gradient(135deg,#7c3aed,#4f46e5)" }}>
                {editLoading ? <Loader2 size={14} className="animate-spin" /> : <CheckCircle2 size={14} />} Save Changes
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation */}
      {deleteTarget && (
        <div className="fixed inset-0 z-40 flex items-center justify-center p-4" style={{ background: "rgba(0,0,0,0.75)" }}>
          <div className="w-full max-w-sm rounded-2xl border border-red-500/20 bg-[#111118] p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-red-500/10 border border-red-500/20 flex items-center justify-center">
                <Trash2 size={18} className="text-red-400" />
              </div>
              <div>
                <h3 className="font-semibold text-white text-sm">Permanently Delete?</h3>
                <p className="text-xs text-white/40 mt-0.5">This cannot be undone.</p>
              </div>
            </div>
            <div className="px-3 py-2 rounded-lg bg-white/[0.03] border border-white/8">
              <p className="font-mono text-xs text-violet-400">{deleteTarget.uniqueCode}</p>
              <p className="text-xs text-white/50 truncate mt-0.5">{deleteTarget.originalUrl}</p>
            </div>
            <div className="flex gap-3">
              <button onClick={() => setDeleteTarget(null)} className="flex-1 py-2.5 rounded-xl border border-white/10 text-sm text-white/50 hover:text-white/80 transition-all">Cancel</button>
              <button id="confirm-delete" onClick={handleDelete} disabled={deleteLoading}
                className="flex-1 py-2.5 rounded-xl text-sm font-semibold text-white flex items-center justify-center gap-2 disabled:opacity-50 bg-red-600 hover:bg-red-500 transition-all">
                {deleteLoading ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={14} />} Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
