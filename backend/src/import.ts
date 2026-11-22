import { BadRequestException, Controller, Get, Post, Query, StreamableFile, UploadedFile, UseGuards, UseInterceptors } from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import ExcelJS from "exceljs";
import { randomBytes } from "crypto";
import { DataSource, In } from "typeorm";
import { JwtGuard, Roles } from "./auth";
import { check } from "./dto";
import { Building, District, LISTED, Property } from "./entities";
import { notifyMatches } from "./notify";

/*
 * "Nhập / xuất Excel": anh Tuấn's own price sheet (one row per căn) ⇄ buildings, phân khu and listings.
 * Columns are found by their header text, so their order and any extra columns don't matter:
 *   [phân khu, usually an unnamed column left of "Toà"] · Toà · Mã căn · Loại hình · Hướng · Tầng · Diện tích · Giá bán · Giá thuê
 * Rules agreed with anh Tuấn:
 *   - a căn is (tòa, mã căn); it has at most one listing per kind (bán / thuê), found by (tòa, mã căn, kind);
 *   - a new căn becomes draft listing(s) — the sheet has no photos;
 *   - an existing căn takes the sheet's numbers (giá, diện tích, tầng, hướng, phòng ngủ); its photos, text, title and status
 *     are the web's and are never touched;
 *   - the file only adds or updates: căn missing from it, or a price left empty, never hide or delete anything (just a warning).
 */

const MAX_BYTES = 5 * 1024 * 1024;
const MAX_ROWS = 5000;

/** Lowercase, no accents, single spaces: "Giá bán\n(bao phí)" → "gia ban (bao phi)". */
export const norm = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[đĐ]/g, "d").toLowerCase().replace(/\s+/g, " ").trim();

type Col = "district" | "building" | "code" | "kind" | "direction" | "floor" | "area" | "sale" | "rent";
const HEADERS: [Col, (h: string) => boolean][] = [
  ["code", (h) => h.includes("ma can")],
  ["building", (h) => h === "toa" || h.startsWith("toa ") || h === "toa nha"],
  ["kind", (h) => h.includes("loai hinh") || h === "loai"],
  ["direction", (h) => h.includes("huong")],
  ["floor", (h) => /\btang\b/.test(h) && !h.includes("dien tich")],
  ["area", (h) => h.includes("dien tich") || h === "dt"],
  ["sale", (h) => h.includes("gia ban")],
  ["rent", (h) => h.includes("gia thue")],
  ["district", (h) => h.includes("phan khu") || h.includes("du an") || h === "khu"],
];

/** Header row = the first of the top 20 rows naming "Mã căn" and a price column. */
export function findColumns(rows: string[][]): { header: number; cols: Partial<Record<Col, number>> } | null {
  for (let r = 0; r < Math.min(rows.length, 20); r++) {
    const cols: Partial<Record<Col, number>> = {};
    rows[r].forEach((cell, c) => {
      const h = norm(cell);
      const hit = h && HEADERS.find(([k, test]) => cols[k] === undefined && test(h));
      if (hit) cols[hit[0]] = c;
    });
    if (cols.code !== undefined && cols.building !== undefined && (cols.sale !== undefined || cols.rent !== undefined)) {
      // The phân khu column often has no title: take the column just left of "Toà" when it is free.
      if (cols.district === undefined && cols.building > 0 && !Object.values(cols).includes(cols.building - 1)) cols.district = cols.building - 1;
      return { header: r, cols };
    }
  }
  return null;
}

const round3 = (n: number) => Math.round(n * 1000) / 1000;
const vi = (n: number) => String(round3(n)).replace(".", ",");

export type Price = { million: number; label: string } | { error: string };

/** "5,4 BP (giảm 100)" → 5 400 triệu · "20tr/tháng" → 20 triệu/tháng. Notes like "bao phí", "thu về", "giảm 100" stay in the sheet. */
export function parsePrice(raw: string, kind: "sale" | "rent"): Price | null {
  const s = norm(raw);
  if (!s) return null;
  if (/cuoi tuan|\/ ?dem|\/ ?ngay|\bngay\b|\bdem\b/.test(s)) return { error: `Giá “${raw.trim()}” tính theo ngày/cuối tuần — nhập tay` };
  if (/\d\s*(-|–|den)\s*\d/.test(s)) return { error: `Giá “${raw.trim()}” là một khoảng — nhập tay` };
  // "3.600" is 3 600 only when written with a dot and 3 trailing digits; "6.2" (number cell) is 6,2.
  const t = s.match(/\d+(?:[.,]\d+)*/)?.[0];
  if (!t) return { error: `Không đọc được giá “${raw.trim()}”` };
  let n = /^\d{1,3}(\.\d{3})+$/.test(t) || /^\d{1,3}(,\d{3}){2,}$/.test(t) ? Number(t.replace(/[.,]/g, "")) : Number(t.replace(",", "."));
  const million = /\b(tr|trieu)\b|\dtr\b|\dtr\//.test(s);
  if (kind === "sale") {
    const ty = /\b(ty|ti|bp|tv)\b|\d(ty|ti|bp|tv)\b|thu ve/.test(s);
    if (!million && (ty || n < 100)) n *= 1000; // tỷ
    else if (!million && n >= 1_000_000) n /= 1_000_000; // written in đồng
    if (n < 100) return { error: `Giá bán “${raw.trim()}” quá thấp — kiểm tra đơn vị` };
    n = round3(n);
    return { million: n, label: n >= 1000 ? `${vi(n / 1000)} tỷ` : `${vi(n)} triệu` };
  }
  if (!million && n >= 100_000) n /= 1_000_000; // written in đồng
  else if (!million && n >= 200) return { error: `Giá thuê “${raw.trim()}” không rõ đơn vị (triệu/tháng?)` };
  n = round3(n);
  if (n <= 0) return { error: `Giá thuê “${raw.trim()}” không hợp lệ` };
  return { million: n, label: `${vi(n)} triệu/tháng` };
}

/** "61,3" → 61.3 · "73M" → 73 · "35X2 = 70 (2 TẦNG)" → 70 (the total after "="). */
export function parseArea(raw: string): number | null {
  const s = raw.includes("=") ? raw.slice(raw.lastIndexOf("=") + 1) : raw;
  const m = s.match(/\d+(?:[.,]\d+)?/);
  const n = m ? Number(m[0].replace(",", ".")) : NaN;
  return n > 0 && n <= 100_000 ? Math.round(n * 100) / 100 : null;
}

const DIRECTIONS: Record<string, string> = {
  dong: "Đông", tay: "Tây", nam: "Nam", bac: "Bắc",
  db: "Đông Bắc", dn: "Đông Nam", tb: "Tây Bắc", tn: "Tây Nam",
  "dong bac": "Đông Bắc", "dong nam": "Đông Nam", "tay bac": "Tây Bắc", "tay nam": "Tây Nam",
};
/** Only the 8 directions the admin form offers; anything else is left empty (with a warning). */
export const parseDirection = (raw: string): string | null | undefined => (raw.trim() ? DIRECTIONS[norm(raw).replace(/[-–]/g, " ").replace(/\s+/g, " ")] : null);

export const parseFloor = (raw: string) => {
  const s = raw.trim().replace(/\s*\(\s*/, " (");
  return !s ? "" : /^t[aầ]ng/i.test(s) ? s.slice(0, 50) : `Tầng ${s}`.slice(0, 50);
};

/** "2 NGỦ (MẶT TRƯỚC)" → 2 · "STUDIO -1 NGỦ" → 1 · "STUDIO" → 1. */
export function parseBeds(raw: string): number | null {
  const s = norm(raw);
  const m = s.match(/(\d+)\s*(ngu|pn|phong ngu)\b/);
  if (m) return Math.min(Number(m[1]), 50);
  return /studio/.test(s) ? 1 : null;
}

/**
 * Mã căn → the site's code format (A–Z, 0–9, "-"): "SF2 06G08A" → "SF2-06G08A", "SF2.2905" → "SF2-2905", "Sf1-0505A" → "SF1-0505A".
 * A code that doesn't start with a letter gets the tòa in front ("41PH09 sf3" in tòa SF3 → "SF3-41PH09").
 * Needs ≥ 3 digits, so labels like "STUDIO" or "1 NGỦ GÓC" typed in the code column are refused.
 */
export function normCode(raw: string, building: string): string | null {
  const b = norm(building).toUpperCase().replace(/[^A-Z0-9]/g, "");
  let c = norm(raw).toUpperCase().replace(/[^A-Z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  if ((c.match(/\d/g) ?? []).length < 3) return null;
  if (!/^[A-Z]/.test(c) && b) c = `${b}-${c.replace(new RegExp(`-?${b}$`), "")}`;
  return /^[A-Z0-9][A-Z0-9-]{2,39}$/.test(c) ? c : null;
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
export type Kind = "resale" | "rent";
export const KIND_LABEL: Record<Kind, string> = { resale: "bán", rent: "thuê" };

export type ImportListing = {
  /** Normalised mã căn; with the tòa and the type it identifies the listing. */
  unitCode: string;
  type: Kind;
  /** Used only when the listing is created (the web owns the title afterwards). */
  title: string;
  priceLabel: string;
  priceMillion: number;
  district: string;
  building: string;
  bedrooms: number | null;
  areaM2: number;
  floorLabel: string;
  direction: string | null;
};
export type ParsedRow = {
  sheet: string;
  /** Excel row number, as the admin sees it in Excel. */
  row: number;
  /** What was in the sheet, to compare with what we read. */
  raw: Record<Col, string>;
  listings: ImportListing[];
  /** Kinds this căn has no price for in the sheet (an existing listing of that kind is left alone, with a warning). */
  absent: Kind[];
  errors: string[];
  warnings: string[];
};

/** One sheet (already turned into text cells) → one ParsedRow per non-empty data row. */
export function parseRows(sheet: string, rows: string[][]): { rows: ParsedRow[]; error?: string } {
  const found = findColumns(rows);
  if (!found) return { rows: [], error: `Sheet “${sheet}”: không thấy dòng tiêu đề có “Mã căn”, “Toà” và “Giá bán”/“Giá thuê” — bỏ qua` };
  const { header, cols } = found;
  const out: ParsedRow[] = [];
  let lastDistrict = "";
  for (let r = header + 1; r < rows.length; r++) {
    const get = (k: Col) => (cols[k] === undefined ? "" : String(rows[r][cols[k]!] ?? "").trim());
    const raw = Object.fromEntries((["district", "building", "code", "kind", "direction", "floor", "area", "sale", "rent"] as Col[]).map((k) => [k, get(k)])) as Record<Col, string>;
    if (!raw.building && !raw.code && !raw.kind && !raw.area && !raw.sale && !raw.rent) {
      if (raw.district) lastDistrict = raw.district;
      continue; // empty line (or a phân khu title line)
    }
    // A phân khu written once for a block of rows (merged or not) applies to the rows below it.
    const district = (raw.district || lastDistrict).replace(/\s+/g, " ").slice(0, 50);
    if (raw.district) lastDistrict = raw.district;
    const p: ParsedRow = { sheet, row: r + 1, raw, listings: [], absent: [], errors: [], warnings: [] };
    out.push(p);

    const building = raw.building.replace(/\s+/g, " ").toUpperCase().slice(0, 60);
    if (!district) p.errors.push("Thiếu phân khu");
    if (!building) p.errors.push("Thiếu tòa");
    const unitCode = normCode(raw.code, building);
    if (!raw.code) p.errors.push("Thiếu mã căn");
    else if (!unitCode) p.errors.push(`Mã căn “${raw.code}” không hợp lệ (cần mã như SF2-2905)`);
    else if (building) {
      // The code names another tòa when it starts with letters (SF2…, E2E1…, S1.02…) that aren't this row's tòa.
      const b = building.replace(/[^A-Z0-9]/g, "");
      const prefix = raw.code.trim().split(/\s+/)[0].toUpperCase();
      if (/^[A-Z]/.test(unitCode) && !unitCode.replace(/-/g, "").startsWith(b)) p.warnings.push(`Mã căn ghi ${prefix} nhưng cột Tòa là ${building}`);
    }
    const area = parseArea(raw.area);
    if (!area) p.errors.push(raw.area ? `Không đọc được diện tích “${raw.area}”` : "Thiếu diện tích");
    const sale = parsePrice(raw.sale, "sale");
    const rent = parsePrice(raw.rent, "rent");
    for (const x of [sale, rent]) if (x && "error" in x) p.errors.push(x.error);
    if (!sale && !rent) p.errors.push("Không có giá bán hay giá thuê");
    if (p.errors.length || !unitCode || !area) continue;

    if (parseDirection(raw.direction) === undefined) p.warnings.push(`Không hiểu hướng “${raw.direction}” — để trống`);
    const kind = raw.kind.replace(/\s+/g, " ").replace(/\s*-\s*/g, " – ").trim().toLowerCase();
    const base = {
      unitCode,
      district,
      building,
      bedrooms: parseBeds(raw.kind),
      areaM2: area,
      floorLabel: parseFloor(raw.floor),
      direction: parseDirection(raw.direction) ?? null,
      title: (kind ? `Căn ${kind} – tòa ${building}` : `Căn hộ tòa ${building}`).slice(0, 140),
    };
    for (const [type, price] of [["resale", sale], ["rent", rent]] as const) {
      if (price && "million" in price) p.listings.push({ ...base, type, title: cap(`${base.title} (${KIND_LABEL[type]})`), priceLabel: price.label, priceMillion: price.million });
      else p.absent.push(type);
    }
  }
  return { rows: out };
}

/** Cell value → text: rich text, formulas (their result), hyperlinks and dates included. Merged cells read their top-left value. */
function cellText(v: ExcelJS.CellValue): string {
  if (v == null) return "";
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (typeof v !== "object") return String(v);
  if ("richText" in v) return v.richText.map((t) => t.text).join("");
  if ("result" in v) return v.result == null || typeof v.result === "object" ? "" : String(v.result);
  if ("text" in v) return typeof v.text === "string" ? v.text : cellText(v.text as ExcelJS.CellValue);
  return "";
}

/** Sheets our own exports add that are never data: the instructions, and listings the import can't match (no tòa / mã căn). */
const GUIDE_SHEET = "Hướng dẫn";
const UNMATCHED_SHEET = "Chưa có mã căn";
const isIgnoredSheet = (name: string) => [GUIDE_SHEET, UNMATCHED_SHEET].some((n) => norm(n) === norm(name));

export async function readWorkbook(buf: Buffer): Promise<{ name: string; rows: string[][] }[]> {
  if (buf.subarray(0, 4).toString("hex") === "d0cf11e0") throw new BadRequestException("File .xls (Excel cũ) — mở file rồi “Lưu thành” .xlsx, hoặc tải từ Google Sheets dạng .xlsx");
  if (buf.subarray(0, 4).toString("hex") !== "504b0304") throw new BadRequestException("Chỉ nhận file Excel .xlsx");
  const wb = new ExcelJS.Workbook();
  try {
    await wb.xlsx.load(buf as never);
  } catch {
    throw new BadRequestException("Không mở được file Excel. Thử lưu lại dạng .xlsx rồi tải lên lại.");
  }
  let total = 0;
  return wb.worksheets
    .filter((ws) => ws.state === "visible" && !isIgnoredSheet(ws.name))
    .map((ws) => {
      const rows: string[][] = [];
      const n = Math.min(ws.rowCount, MAX_ROWS);
      for (let r = 1; r <= n; r++) {
        const row = ws.getRow(r);
        const cells: string[] = [];
        for (let c = 1; c <= Math.min(ws.columnCount, 40); c++) cells.push(cellText(row.getCell(c).value).replace(/\s+/g, " ").trim());
        rows.push(cells);
      }
      total += n;
      if (total > MAX_ROWS) throw new BadRequestException(`File quá lớn (hơn ${MAX_ROWS} dòng)`);
      return { name: ws.name, rows };
    });
}

/** One changed number, as the preview shows it: "Giá: 5,4 tỷ → 5,2 tỷ". */
export type Change = { field: string; label: string; from: string; to: string };
type ListingAction = "create" | "update" | "same";
export type ImportResult = {
  dryRun: boolean;
  notes: string[];
  districts: string[];
  buildings: { name: string; district: string }[];
  rows: (Omit<ParsedRow, "listings"> & { listings: (ImportListing & { action: ListingAction; code?: string; changes: Change[] })[]; action: ListingAction | "error" })[];
  /** create / update / same count listings; error counts rows. */
  summary: { create: number; update: number; same: number; error: number };
};

const show = (v: unknown) => (v == null || v === "" ? "—" : String(v).replace(/^(\d+)\.(\d+)$/, "$1,$2"));

/** The numbers the sheet owns, compared with the listing on the web. Only what differs is written. */
export function diff(cur: Property, l: ImportListing): { set: Partial<Property>; changes: Change[] } {
  const set: Partial<Property> = {};
  const changes: Change[] = [];
  const put = <K extends keyof Property>(field: K, label: string, to: Property[K], from: string, toLabel: string) => {
    set[field] = to;
    changes.push({ field, label, from, to: toLabel });
  };
  // The price label is the web's wording ("Từ 5,4 tỷ"…): it is only replaced when the number itself changes.
  if (Number(cur.priceMillion) !== l.priceMillion) {
    put("priceMillion", "Giá", l.priceMillion, cur.priceLabel, l.priceLabel);
    set.priceLabel = l.priceLabel;
  }
  if (Number(cur.areaM2) !== l.areaM2) put("areaM2", "Diện tích", l.areaM2, `${show(cur.areaM2)} m²`, `${show(l.areaM2)} m²`);
  if (l.bedrooms != null && cur.bedrooms !== l.bedrooms) put("bedrooms", "Phòng ngủ", l.bedrooms, show(cur.bedrooms), show(l.bedrooms));
  if (l.floorLabel && cur.floorLabel !== l.floorLabel) put("floorLabel", "Tầng", l.floorLabel, show(cur.floorLabel), l.floorLabel);
  if (l.direction && cur.direction !== l.direction) put("direction", "Hướng", l.direction, show(cur.direction), l.direction);
  return { set, changes };
}

// Same scheme as the admin form: customers never see it.
const CODE_PREFIX: Record<Kind, string> = { rent: "T", resale: "CN" };
const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const newCode = (type: Kind) => `${CODE_PREFIX[type]}-${Array.from(randomBytes(6), (b) => CODE_CHARS[b % 32]).join("")}`;

/** POST /admin/import/units (multipart "file"): ?dryRun=1 shows what would happen; without it, does it in one transaction. */
@Controller("admin/import")
@UseGuards(JwtGuard)
@Roles("admin")
export class ImportController {
  constructor(private db: DataSource) {}

  @Post("units")
  @UseInterceptors(FileInterceptor("file", { limits: { fileSize: MAX_BYTES, files: 1 } }))
  async units(@UploadedFile() file: Express.Multer.File | undefined, @Query("dryRun") dry?: string): Promise<ImportResult> {
    if (!file) throw new BadRequestException("Chưa chọn file");
    const dryRun = dry === "1" || dry === "true";
    const sheets = await readWorkbook(file.buffer);
    const notes: string[] = [];
    const parsed: ParsedRow[] = [];
    for (const s of sheets) {
      const res = parseRows(s.name, s.rows);
      if (res.error) notes.push(res.error);
      parsed.push(...res.rows);
    }
    if (!parsed.length) throw new BadRequestException(notes.join("\n") || "File không có dòng dữ liệu nào");

    // The same căn twice in the file: keep the first, flag the rest.
    const seen = new Map<string, string>();
    for (const p of parsed) {
      const l = p.listings[0];
      if (!l) continue;
      const key = `${l.building}|${l.unitCode}`;
      if (seen.has(key)) p.errors.push(`Căn ${l.unitCode} tòa ${l.building} trùng với ${seen.get(key)}`);
      else seen.set(key, `${p.sheet} dòng ${p.row}`);
    }

    const result = await this.db.transaction(async (t) => {
      const props = t.getRepository(Property);
      const districts = new Set((await t.getRepository(District).find()).map((d) => d.name));
      const buildings = new Map((await t.getRepository(Building).find()).map((b) => [b.name.toUpperCase(), b]));
      const all = await props.find({ where: { type: In(["rent", "resale"]) } });
      const byUnit = new Map(all.filter((p) => p.unitCode && p.buildingId).map((p) => [`${p.buildingId}|${p.unitCode}|${p.type}`, p]));
      // Listings from the first version of this import had no mã căn: their code was the mã căn (+ "-T" for the rent one).
      const legacy = new Map(all.filter((p) => !p.unitCode).map((p) => [p.code, p]));
      const codes = new Set((await props.find({ select: { code: true } })).map((p) => p.code));
      const newDistricts: string[] = [];
      const newBuildings: { name: string; district: string }[] = [];
      let sort = Math.max(0, ...(await t.getRepository(District).find()).map((d) => d.sortOrder)) + 1;
      const rows: ImportResult["rows"] = [];
      const saved: Property[] = [];
      const findListing = (b: Building | undefined, l: ImportListing) => {
        if (b?.id) {
          const hit = byUnit.get(`${b.id}|${l.unitCode}|${l.type}`);
          if (hit) return hit;
        }
        for (const code of l.type === "rent" ? [`${l.unitCode}-T`, l.unitCode] : [l.unitCode]) {
          const old = legacy.get(code);
          if (old && old.type === l.type && (!old.buildingId || old.buildingId === b?.id)) return old;
        }
        return undefined;
      };

      for (const p of parsed) {
        const listings: ImportResult["rows"][number]["listings"] = [];
        const l0 = p.listings[0];
        const known = l0 && buildings.get(l0.building);
        const plans: { l: ImportListing; cur?: Property; set: Partial<Property>; changes: Change[] }[] = [];
        if (!p.errors.length && l0) {
          // Validate everything first, so a row either goes in whole or not at all.
          for (const l of p.listings) {
            const cur = findListing(known, l);
            const { set, changes } = cur ? diff(cur, l) : { set: {}, changes: [] };
            try {
              if (!cur) await check("properties", { ...this.fields(l), code: "NEW-0000", type: l.type, title: l.title, unitCode: l.unitCode, images: [], status: "draft" }, false);
              else if (Object.keys(set).length) await check("properties", set, true);
            } catch (e) {
              const m = (e as BadRequestException).getResponse?.() as { message?: string | string[] } | undefined;
              p.errors.push(...(Array.isArray(m?.message) ? m.message : [String(m?.message ?? e)]));
            }
            plans.push({ l, cur, set, changes });
          }
          for (const kind of p.absent) {
            const cur = findListing(known, { ...l0, type: kind });
            if (cur && LISTED.includes(cur.status)) p.warnings.push(`File không còn giá ${KIND_LABEL[kind]} — tin ${KIND_LABEL[kind]} đang đăng được giữ nguyên. Nếu căn đã ${KIND_LABEL[kind]}, đổi tình trạng trên web.`);
          }
        }
        if (p.errors.length) {
          rows.push({ ...p, listings: [], action: "error" });
          continue;
        }
        if (!districts.has(l0.district)) {
          districts.add(l0.district);
          newDistricts.push(l0.district);
          if (!dryRun) await t.getRepository(District).save({ name: l0.district, sortOrder: sort++ });
        }
        let b = known;
        if (!b) {
          newBuildings.push({ name: l0.building, district: l0.district });
          b = dryRun ? ({ id: 0, name: l0.building, district: l0.district, managementFee: null } as Building) : await t.getRepository(Building).save({ name: l0.building, district: l0.district, managementFee: null });
          buildings.set(l0.building, b);
        } else if (b.district !== l0.district) p.warnings.push(`Tòa ${b.name} đang thuộc phân khu “${b.district}”, file ghi “${l0.district}” — giữ “${b.district}”`);

        for (const { l, cur, set, changes } of plans) {
          if (!cur) {
            let code = newCode(l.type);
            while (codes.has(code)) code = newCode(l.type);
            codes.add(code);
            const row = { ...this.fields(l), district: b.district, code, type: l.type, title: l.title, unitCode: l.unitCode, images: [], status: "draft", buildingId: b.id || null, description: "" } as Partial<Property>;
            if (!dryRun) saved.push((await props.save(row)) as Property);
            if (b.id) byUnit.set(`${b.id}|${l.unitCode}|${l.type}`, row as Property);
            listings.push({ ...l, action: "create", changes: [] });
            continue;
          }
          if (cur.status === "sold" && changes.length) p.warnings.push(`Tin ${KIND_LABEL[l.type]} đang ở tình trạng “Đã bán / đã cho thuê” — số liệu vẫn được cập nhật`);
          // Older listings get their mã căn and tòa filled in, so later imports find them directly.
          const link = cur.unitCode ? {} : { unitCode: l.unitCode, buildingId: cur.buildingId ?? (b.id || null) };
          const todo = { ...set, ...link };
          if (!dryRun && Object.keys(todo).length) saved.push(await props.save({ ...cur, ...todo }));
          listings.push({ ...l, code: cur.code, action: changes.length ? "update" : "same", changes });
        }
        const acts = listings.map((x) => x.action);
        rows.push({ ...p, listings, action: acts.includes("create") ? "create" : acts.includes("update") ? "update" : "same" });
      }
      return { rows, newDistricts, newBuildings, saved };
    });

    // Published listings whose price changed may now match someone's saved search (drafts never email).
    for (const p of result.saved) notifyMatches(this.db, p).catch((e) => console.error("[notify]", e));

    const count = (a: ListingAction) => result.rows.flatMap((r) => r.listings).filter((l) => l.action === a).length;
    return {
      dryRun,
      notes,
      districts: result.newDistricts,
      buildings: result.newBuildings,
      rows: result.rows,
      summary: { create: count("create"), update: count("update"), same: count("same"), error: result.rows.filter((r) => r.action === "error").length },
    };
  }

  /** The columns the sheet owns, for a new listing. */
  private fields(l: ImportListing) {
    return {
      priceLabel: l.priceLabel,
      priceMillion: l.priceMillion,
      district: l.district,
      areaM2: l.areaM2,
      ...(l.bedrooms != null ? { bedrooms: l.bedrooms } : {}),
      ...(l.floorLabel ? { floorLabel: l.floorLabel } : {}),
      ...(l.direction ? { direction: l.direction } : {}),
    };
  }
}

/* ------------------------------------------------------------------ export ------------------------------------------------------------------ */

const XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
const STATUS_LABEL: Record<string, string> = { available: "Đang đăng", deposit: "Đã cọc", sold: "Đã bán / đã thuê", draft: "Bản nháp" };
/** Same headers the import reads; the extra columns on the right are ignored when the file comes back. */
const EXPORT_HEAD = ["Phân khu", "Toà", "Mã căn", "Loại hình", "Hướng", "Tầng", "Diện tích", "Giá bán", "Giá thuê", "Tình trạng tin bán", "Tình trạng tin thuê", "Mã nội bộ"];
const WIDTHS = [14, 10, 16, 14, 11, 12, 11, 14, 16, 18, 18, 22];

const GUIDE = [
  ["Cách dùng file này"],
  ["Mỗi dòng ở sheet “Căn hộ” là một căn. Web nhận cột theo tiêu đề, thứ tự cột không quan trọng, cột thừa được bỏ qua."],
  ["Bắt buộc: Toà, Mã căn, Diện tích và ít nhất một trong Giá bán / Giá thuê. Phân khu ở cột bên trái cột Toà (viết một lần cho cả khối căn bên dưới cũng được)."],
  ["Giá bán: 5,4 tỷ · 5,4 BP · 850tr.  Giá thuê: 9tr · 9 triệu/tháng.  Diện tích: 61,3 · 73M · 35x2 = 70."],
  ["Căn mới → tạo tin nháp (chưa có ảnh). Căn đã có (cùng Toà + Mã căn) → giá, diện tích, tầng, hướng, phòng ngủ thay theo file; ảnh, mô tả, tiêu đề, tình trạng giữ như trên web."],
  ["Căn không có trong file hoặc ô giá để trống: web giữ nguyên tin, không ẩn, không xoá. Muốn ẩn / báo đã bán thì đổi tình trạng trên web."],
  [`Sheet “${UNMATCHED_SHEET}” (chỉ có trong file xuất): tin chưa gắn Tòa + Mã căn, nên nhập Excel chưa cập nhật được. Điền Tòa và Mã căn cho tin đó trên web; sheet này được bỏ qua khi nhập lại.`],
];

async function sheetFile(rows: unknown[][], unmatched: unknown[][] = []) {
  const wb = new ExcelJS.Workbook();
  const table = (name: string, data: unknown[][]) => {
    const ws = wb.addWorksheet(name, { views: [{ state: "frozen", ySplit: 1 }] });
    ws.addRow(EXPORT_HEAD).font = { bold: true };
    data.forEach((r) => ws.addRow(r));
    ws.columns.forEach((c, i) => (c.width = WIDTHS[i]));
  };
  table("Căn hộ", rows);
  if (unmatched.length) table(UNMATCHED_SHEET, unmatched);
  const guide = wb.addWorksheet(GUIDE_SHEET);
  GUIDE.forEach((r) => guide.addRow(r));
  guide.getRow(1).font = { bold: true };
  guide.getColumn(1).width = 140;
  return Buffer.from(await wb.xlsx.writeBuffer());
}

const file = (buf: Buffer, name: string) => new StreamableFile(buf, { type: XLSX, disposition: `attachment; filename="${name}"` });

/** GET /admin/export/units[?building=id] → every bán/thuê listing, one row per căn, in the import's own format. */
@Controller("admin/export")
@UseGuards(JwtGuard)
@Roles("admin")
export class ExportController {
  constructor(private db: DataSource) {}

  @Get("units")
  async units(@Query("building") building?: string) {
    const bid = building ? Number(building) : undefined;
    if (building && !Number.isInteger(bid)) throw new BadRequestException("building phải là id tòa");
    const props = await this.db.getRepository(Property).find({ where: { type: In(["rent", "resale"]), ...(bid ? { buildingId: bid } : {}) }, order: { buildingId: "ASC", unitCode: "ASC", code: "ASC" } });
    const towers = new Map((await this.db.getRepository(Building).find()).map((b) => [b.id, b]));
    // One row per căn: its bán and thuê listings side by side. Listings without tòa + mã căn can't round-trip:
    // they go, one row each, to a separate sheet the import ignores.
    const groups = new Map<string, Property[]>();
    for (const p of props) {
      const key = p.unitCode && p.buildingId ? `${p.buildingId}|${p.unitCode}` : `code|${p.code}`;
      groups.set(key, [...(groups.get(key) ?? []), p]);
    }
    const toRow = (ls: Property[]) => {
      const sale = ls.find((l) => l.type === "resale");
      const rent = ls.find((l) => l.type === "rent");
      const any = sale ?? rent!;
      const b = any.buildingId ? towers.get(any.buildingId) : undefined;
      return [
        b?.district ?? any.district,
        b?.name ?? "",
        any.unitCode ?? "",
        any.bedrooms != null ? `${any.bedrooms} NGỦ` : "",
        any.direction ?? "",
        any.floorLabel,
        Number(any.areaM2),
        sale?.priceLabel ?? "",
        rent?.priceLabel ?? "",
        sale ? STATUS_LABEL[sale.status] : "",
        rent ? STATUS_LABEL[rent.status] : "",
        ls.map((l) => l.code).join(", "),
      ];
    };
    const all = [...groups.entries()];
    const rows = all.filter(([k]) => !k.startsWith("code|")).map(([, ls]) => toRow(ls));
    const unmatched = all.filter(([k]) => k.startsWith("code|")).map(([, ls]) => toRow(ls));
    const name = bid ? `can-ho-${(towers.get(bid)?.name ?? bid).toString().replace(/[^\w-]+/g, "_")}.xlsx` : "can-ho.xlsx";
    return file(await sheetFile(rows, unmatched), name);
  }

  /** GET /admin/export/template → empty sheet with two example rows and the instructions. */
  @Get("template")
  async template() {
    return file(
      await sheetFile([
        ["Sky Forest", "SF2", "SF2 2905", "2 NGỦ (MẶT TRƯỚC)", "TB", 29, "61,3", "5,4 tỷ", "9tr"],
        ["", "SF1", "SF1-1908A", "STUDIO - 1 NGỦ", "Nam", 19, "36,3", "3,3 tỷ", ""],
      ]),
      "mau-nhap-can-ho.xlsx",
    );
  }
}
