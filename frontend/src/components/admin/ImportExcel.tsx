"use client";

import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { Icon } from "../Icons";
import { adminDownload, adminUpload } from "@/lib/adminApi";

type Change = { field: string; label: string; from: string; to: string };
type Listing = { unitCode: string; code?: string; type: "resale" | "rent"; title: string; priceLabel: string; areaM2: number; floorLabel: string; direction: string | null; bedrooms: number | null; building: string; district: string; action: "create" | "update" | "same"; changes: Change[] };
type Row = {
  sheet: string;
  row: number;
  raw: Record<"district" | "building" | "code" | "kind" | "direction" | "floor" | "area" | "sale" | "rent", string>;
  listings: Listing[];
  errors: string[];
  warnings: string[];
  action: "create" | "update" | "same" | "error";
};
type Result = { dryRun: boolean; notes: string[]; districts: string[]; buildings: { name: string; district: string }[]; rows: Row[]; summary: { create: number; update: number; same: number; error: number } };

const FILTERS = [
  { key: "all", label: "Tất cả" },
  { key: "create", label: "Tạo mới" },
  { key: "update", label: "Cập nhật" },
  { key: "same", label: "Không đổi" },
  { key: "warn", label: "Cần xem lại" },
  { key: "error", label: "Lỗi, bỏ qua" },
] as const;
type FilterKey = (typeof FILTERS)[number]["key"];

const BADGE = {
  create: "bg-[#E8F3EC] text-verified",
  update: "bg-cream text-esp",
  same: "bg-page text-muted",
  error: "bg-price/10 text-price",
} as const;

/** "Nhập từ Excel": upload anh Tuấn's price sheet → preview (nothing saved) → import as drafts / update existing codes. */
export default function ImportExcel() {
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [res, setRes] = useState<Result | null>(null);
  const [busy, setBusy] = useState<"" | "check" | "apply">("");
  const [err, setErr] = useState("");
  const [filter, setFilter] = useState<FilterKey>("all");

  async function run(f: File, dryRun: boolean) {
    setBusy(dryRun ? "check" : "apply");
    setErr("");
    try {
      setRes(await adminUpload<Result>(`/admin/import/units${dryRun ? "?dryRun=1" : ""}`, f, "Nhập file thất bại"));
      setFilter("all");
    } catch (e) {
      setErr((e as Error).message);
      if (dryRun) setRes(null);
    } finally {
      setBusy("");
    }
  }

  function pick(f: File | undefined) {
    if (!f) return;
    setFile(f);
    run(f, true);
  }

  const counts = useMemo(() => {
    const rows = res?.rows ?? [];
    const n = (a: Row["action"]) => rows.filter((r) => r.action === a).length;
    return { all: rows.length, create: n("create"), update: n("update"), same: n("same"), warn: rows.filter((r) => r.warnings.length).length, error: n("error") };
  }, [res]);
  const shown = (res?.rows ?? []).filter((r) => filter === "all" || (filter === "warn" ? r.warnings.length : r.action === filter));
  const total = res ? res.summary.create + res.summary.update : 0;

  async function download(path: string, name: string) {
    setErr("");
    try {
      await adminDownload(path, name);
    } catch (e) {
      setErr((e as Error).message);
    }
  }

  function apply() {
    if (!file || !res) return;
    const parts = [`${res.summary.create} tin mới (bản nháp)`, `${res.summary.update} tin cập nhật số liệu`];
    if (res.buildings.length) parts.push(`${res.buildings.length} tòa mới`);
    if (res.districts.length) parts.push(`${res.districts.length} phân khu mới`);
    if (window.confirm(`Nhập ${parts.join(", ")}?${res.summary.error ? `\n${res.summary.error} dòng lỗi sẽ bị bỏ qua.` : ""}`)) run(file, false);
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[24px] font-extrabold text-esp">Nhập / xuất Excel</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={() => download("/admin/export/template", "mau-nhap-can-ho.xlsx")} className="h-10 rounded border border-line bg-white px-4 text-[12px] font-semibold text-esp hover:bg-cream">
            Tải file mẫu
          </button>
          <button onClick={() => download("/admin/export/units", "can-ho.xlsx")} className="h-10 rounded border border-line bg-white px-4 text-[12px] font-semibold text-esp hover:bg-cream">
            <Icon name="doc" size={14} className="mr-1.5 inline align-[-2px]" />
            Xuất toàn bộ căn
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3 rounded border border-dashed border-line bg-white px-5 py-4">
        <input ref={input} type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" className="hidden" onChange={(e) => (pick(e.target.files?.[0]), (e.target.value = ""))} />
        <button onClick={() => input.current?.click()} disabled={!!busy} className="btn-gold h-11 !py-0 disabled:opacity-60">
          <Icon name="doc" size={16} /> {file ? "CHỌN FILE KHÁC" : "CHỌN FILE EXCEL"}
        </button>
        <span className="text-[13px] text-muted">{busy === "check" ? "Đang đọc file…" : file ? file.name : "Chưa chọn file"}</span>
        {file && res?.dryRun && !busy && (
          <button onClick={() => run(file, true)} className="text-[12px] font-semibold text-gold hover:text-esp">
            Đọc lại
          </button>
        )}
      </div>

      {err && <p className="whitespace-pre-line rounded border border-price/30 bg-price/5 px-4 py-3 text-[13px] text-price">{err}</p>}

      {res && (
        <>
          {res.dryRun ? (
            <div className="flex flex-wrap items-center justify-between gap-4 rounded border border-lineL bg-white px-5 py-4">
              <div className="flex flex-col gap-1 text-[13px] text-ink">
                <p>
                  <b className="text-verified">{res.summary.create} tin mới</b> · <b className="text-esp">{res.summary.update} tin cập nhật</b> · {res.summary.same} tin không đổi · <b className="text-price">{res.summary.error} dòng lỗi</b> (bỏ qua)
                </p>
                {res.buildings.length > 0 && <p className="text-muted">Tòa mới: {res.buildings.map((b) => `${b.name} (${b.district})`).join(", ")}</p>}
                {res.districts.length > 0 && <p className="text-muted">Phân khu mới: {res.districts.join(", ")}</p>}
                <p className="text-[12px] text-soft">Đây là bản xem trước — chưa lưu gì.</p>
              </div>
              <button onClick={apply} disabled={!total || !!busy} className="btn-gold h-11 !py-0 disabled:opacity-50">
                {busy === "apply" ? "ĐANG NHẬP…" : `NHẬP ${total} TIN`}
              </button>
            </div>
          ) : (
            <p role="status" className="rounded border border-verified/30 bg-[#E8F3EC] px-4 py-3 text-[13px] text-verified">
              Đã nhập: {res.summary.create} tin mới (bản nháp), {res.summary.update} tin cập nhật
              {res.buildings.length ? `, ${res.buildings.length} tòa mới` : ""}
              {res.districts.length ? `, ${res.districts.length} phân khu mới` : ""}.{" "}
              {res.summary.create > 0 && (
                <Link href="/admin/properties?status=draft" className="font-semibold underline">
                  Thêm ảnh và đăng các căn nháp →
                </Link>
              )}
              {res.buildings.length > 0 && (
                <>
                  {" · "}
                  <Link href="/admin/buildings" className="font-semibold underline">
                    Điền phí quản lý cho tòa mới →
                  </Link>
                </>
              )}
            </p>
          )}

          {res.notes.map((n) => (
            <p key={n} className="rounded border border-gold/30 bg-cream px-4 py-2.5 text-[13px] text-esp">
              {n}
            </p>
          ))}

          <div className="flex flex-wrap gap-2" role="group" aria-label="Lọc dòng">
            {FILTERS.map((f) => (
              <button key={f.key} onClick={() => setFilter(f.key)} aria-pressed={filter === f.key} className={`rounded-full px-3.5 py-1.5 text-[12px] font-semibold ${filter === f.key ? "bg-esp text-white" : "border border-line bg-white text-esp hover:bg-cream"}`}>
                {f.label} ({counts[f.key]})
              </button>
            ))}
          </div>

          {/* Flipped twice so the horizontal scrollbar sits above the table, where it's visible without scrolling down. */}
          <div className="overflow-x-auto rounded border border-lineL bg-white [transform:rotateX(180deg)]">
            <table className="w-full min-w-[900px] text-left text-[13px] [transform:rotateX(180deg)]">
              <thead className="bg-cream text-[11px] uppercase tracking-[0.06em] text-muted">
                <tr>
                  <th className="px-4 py-3 font-semibold">Dòng</th>
                  <th className="px-4 py-3 font-semibold">Trong file</th>
                  <th className="px-4 py-3 font-semibold">Web sẽ lưu</th>
                  <th className="px-4 py-3 font-semibold">Kết quả</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((r) => (
                  <tr key={`${r.sheet}-${r.row}`} className="border-t border-lineL align-top">
                    <td className="whitespace-nowrap px-4 py-3 text-muted">
                      {r.row}
                      <span className="block text-[11px] text-soft">{r.sheet}</span>
                    </td>
                    <td className="px-4 py-3 text-ink">
                      <b>{r.raw.code || "—"}</b> · {r.raw.building || "—"} · {r.raw.kind}
                      <span className="block text-[12px] text-muted">
                        {[r.raw.area && `DT ${r.raw.area}`, r.raw.floor && `tầng ${r.raw.floor}`, r.raw.direction, r.raw.sale && `bán ${r.raw.sale}`, r.raw.rent && `thuê ${r.raw.rent}`].filter(Boolean).join(" · ")}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      {r.listings.map((l) => (
                        <span key={l.type} className="mb-1 block">
                          <span className="text-muted">Tin {l.type === "rent" ? "thuê" : "bán"}:</span>{" "}
                          {l.action === "create" ? (
                            <>
                              <b className="text-esp">{l.priceLabel}</b> · {String(l.areaM2).replace(".", ",")} m²{l.floorLabel ? ` · ${l.floorLabel}` : ""}
                              {l.direction ? ` · ${l.direction}` : ""}
                            </>
                          ) : l.changes.length ? (
                            l.changes.map((c) => (
                              <span key={c.field} className="block pl-3">
                                {c.label}: <s className="text-soft">{c.from}</s> → <b className="text-esp">{c.to}</b>
                              </span>
                            ))
                          ) : (
                            <span className="text-soft">không đổi</span>
                          )}
                          <span className="block text-[11px] text-soft">
                            {l.unitCode} · {l.district} / {l.building}
                            {l.code ? ` · ${l.code}` : ""}
                          </span>
                        </span>
                      ))}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`inline-block rounded px-2 py-0.5 text-[11px] font-bold ${BADGE[r.action]}`}>{{ create: "TẠO MỚI", update: "CẬP NHẬT", same: "KHÔNG ĐỔI", error: "LỖI" }[r.action]}</span>
                      {r.errors.map((e) => (
                        <span key={e} className="mt-1 block text-[12px] text-price">
                          {e}
                        </span>
                      ))}
                      {r.warnings.map((w) => (
                        <span key={w} className="mt-1 block text-[12px] text-gold">
                          ⚠ {w}
                        </span>
                      ))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
