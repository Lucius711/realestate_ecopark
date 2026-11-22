// Run: npx ts-node src/import.check.ts — unit checks for the Excel import parser (no DB, no server).
import assert from "node:assert";
import ExcelJS from "exceljs";
import { diff, findColumns, normCode, parseArea, parseBeds, parseDirection, parseFloor, parsePrice, parseRows, readWorkbook } from "./import";

const HEADER = ["", "Toà", "Mã căn", "Loại hình", "Hướng", "Tầng", "Diện tích", "giá bán (bao phí)", "giá thuê"];
const row = (...cells: (string | number)[]) => cells.map(String);

(async () => {
  // --- giá bán: tỷ, with the notes anh Tuấn writes next to the number ---
  assert.deepEqual(parsePrice("5,4 BP (giảm 100)", "sale"), { million: 5400, label: "5,4 tỷ" }, "BP + note");
  assert.deepEqual(parsePrice("5,5 THU VỀ", "sale"), { million: 5500, label: "5,5 tỷ" }, "thu về");
  assert.deepEqual(parsePrice("3,6 Tỉ", "sale"), { million: 3600, label: "3,6 tỷ" }, "Tỉ spelling");
  assert.deepEqual(parsePrice("3,05 Tỉ tv", "sale"), { million: 3050, label: "3,05 tỷ" }, "tỷ + tv");
  assert.deepEqual(parsePrice("5.45", "sale"), { million: 5450, label: "5,45 tỷ" }, "number cell → tỷ");
  assert.deepEqual(parsePrice("3.600", "sale"), { million: 3600, label: "3,6 tỷ" }, "3.600 = 3600 triệu (thousands dot)");
  assert.deepEqual(parsePrice("850tr", "sale"), { million: 850, label: "850 triệu" }, "triệu stays triệu");
  assert.deepEqual(parsePrice("5400000000", "sale"), { million: 5400, label: "5,4 tỷ" }, "written in đồng");
  assert.equal(parsePrice("", "sale"), null, "empty = no price");
  assert.deepEqual(parsePrice("0,5", "sale"), { million: 500, label: "500 triệu" }, "0,5 tỷ shows as 500 triệu");

  // --- giá thuê: triệu/tháng; per-night or ranges are refused ---
  assert.deepEqual(parsePrice("20tr/tháng", "rent"), { million: 20, label: "20 triệu/tháng" });
  assert.deepEqual(parsePrice("8tr/ tháng", "rent"), { million: 8, label: "8 triệu/tháng" });
  assert.deepEqual(parsePrice("9TR", "rent"), { million: 9, label: "9 triệu/tháng" });
  assert.deepEqual(parsePrice("7,5", "rent"), { million: 7.5, label: "7,5 triệu/tháng" }, "bare number = triệu");
  assert.deepEqual(parsePrice("12000000", "rent"), { million: 12, label: "12 triệu/tháng" }, "written in đồng");
  assert.match((parsePrice("400 - 500 (CUỐI TUẦN)", "rent") as { error: string }).error, /cuối tuần/, "homestay per weekend refused");
  assert.match((parsePrice("8 - 9tr", "rent") as { error: string }).error, /khoảng/, "range refused");
  assert.match((parsePrice("500", "rent") as { error: string }).error, /đơn vị/, "500 has no clear unit");

  // --- diện tích ---
  assert.equal(parseArea("61,3"), 61.3);
  assert.equal(parseArea("73M"), 73);
  assert.equal(parseArea("35X2 = 70 (2 TẦNG)"), 70, "total after =");
  assert.equal(parseArea(""), null);
  assert.equal(parseArea("0"), null, "0 m² is not an area");

  // --- mã căn → internal code ---
  assert.equal(normCode("SF2 06G08A", "SF2"), "SF2-06G08A");
  assert.equal(normCode("SF2.2905", "SF2"), "SF2-2905");
  assert.equal(normCode("Sf1-0505A", "SF1"), "SF1-0505A");
  assert.equal(normCode("SF3 -1908A", "SF3"), "SF3-1908A", "stray dash");
  assert.equal(normCode("41PH09 sf3", "SF3"), "SF3-41PH09", "tòa moved to the front");
  assert.equal(normCode("2905", "SF2"), "SF2-2905", "bare number gets the tòa");
  assert.equal(normCode("STUDIO", "SF1"), null, "a label is not a code");
  assert.equal(normCode("1 NGÚ GÓC", "SF2"), null, "a description is not a code");

  // --- other columns ---
  assert.equal(parseBeds("2 NGỦ (MẶT TRƯỚC)"), 2);
  assert.equal(parseBeds("STUDIO -1 NGỦ (MẶT SAU)"), 1);
  assert.equal(parseBeds("STUDIO"), 1);
  assert.equal(parseBeds("SHOPHOUSE"), null);
  assert.equal(parseDirection("TB"), "Tây Bắc");
  assert.equal(parseDirection("ĐB"), "Đông Bắc");
  assert.equal(parseDirection("NAM"), "Nam");
  assert.equal(parseDirection("Đông - Nam"), "Đông Nam");
  assert.equal(parseDirection(""), null, "empty = unknown");
  assert.equal(parseDirection("view hồ"), undefined, "not a direction → caller warns");
  assert.equal(parseFloor("29"), "Tầng 29");
  assert.equal(parseFloor("5(thấp)"), "Tầng 5 (thấp)");
  assert.equal(parseFloor("Tầng cao"), "Tầng cao", "already labelled");
  assert.equal(parseFloor(""), "");

  // --- header detection: any column order, extra columns, header not on row 1 ---
  const found = findColumns([row("BẢNG GIÁ SKY FOREST"), row("Ghi chú", "Phân khu", "Mã căn", "Toà", "Giá thuê", "Diện tích")]);
  assert.equal(found?.header, 1, "title line above the header is skipped");
  assert.deepEqual(found?.cols, { district: 1, code: 2, building: 3, rent: 4, area: 5 }, "named phân khu column");
  assert.equal(findColumns([row("Tên", "SĐT")]), null, "not a price sheet");
  assert.equal(findColumns([HEADER])?.cols.district, 0, "unnamed column left of Toà = phân khu");

  // --- rows ---
  const { rows } = parseRows("Sky", [
    HEADER,
    row("Sky Forest", "SF2", "SF2.2905", "2 NGỦ (MẶT TRƯỚC)", "TB", 29, "61,3", "5,4 BP (giảm 100)", "9tr"),
    row("", "SF3", "SF2 18A10", "2 NGỦ", "", "", "63,4", "5,4 BP", ""),
    row("", "", "", "", "", "", "", "", ""),
    row("", "SF1", "SF1 1512", "2 NGỦ (MẶT SAU)", "NAM", "", "", "", "8tr/ tháng"),
    row("", "SF1", "SF1 2001", "2 NGỦ", "view hồ", "", "70", "6 tỷ", ""),
    row("", "SF1", "SF1 2002", "2 NGỦ", "", "", "70", "6 tỷ", ""),
    row("", "SF1", "SF1 2002", "2 NGỦ", "", "", "70", "", "9tr"),
  ]);
  assert.deepEqual(rows.map((r) => r.row), [2, 3, 5, 6, 7, 8], "blank line skipped, Excel row numbers kept");

  const [both, mismatch, noArea, oddDir] = rows;
  assert.deepEqual(both.listings.map((l) => [l.unitCode, l.type, l.priceMillion]), [["SF2-2905", "resale", 5400], ["SF2-2905", "rent", 9]], "both prices → 2 listings of the same căn");
  assert.deepEqual([both.absent, noArea.absent, mismatch.absent], [[], [], ["rent"]], "kinds without a price are listed (nothing priced on an error row)");
  assert.equal(both.listings[0].title, "Căn 2 ngủ (mặt trước) – tòa SF2 (bán)");
  assert.deepEqual([both.listings[0].floorLabel, both.listings[0].direction, both.listings[0].bedrooms, both.listings[0].areaM2], ["Tầng 29", "Tây Bắc", 2, 61.3]);
  assert.equal(mismatch.listings[0].district, "Sky Forest", "phân khu carried down from the row above");
  assert.equal(mismatch.listings[0].building, "SF3", "the Toà column wins");
  assert.match(mismatch.warnings.join(), /SF2 nhưng cột Tòa là SF3/);
  // tòa names that aren't "letters + digits" (E2E1, S1.02) are checked too
  const warnOf = (building: string, code: string) => parseRows("t", [HEADER, row("P", building, code, "", "", "", "60", "5 tỷ", "")]).rows[0].warnings.join();
  assert.match(warnOf("E2E2", "E2E1 2001"), /cột Tòa là E2E2/, "E2E1 code in tòa E2E2 flagged");
  assert.match(warnOf("S1.03", "S1.02 1205"), /cột Tòa là S1\.03/, "S1.02 code in tòa S1.03 flagged");
  assert.equal(warnOf("S1.02", "S1.02 1205"), "", "matching dotted tòa: no warning");
  assert.equal(warnOf("SF3", "41PH09 sf3"), "", "code without a tòa prefix: no warning");
  assert.deepEqual(noArea.errors, ["Thiếu diện tích"]);
  assert.equal(noArea.listings.length, 0, "a row with an error saves nothing");
  assert.equal(oddDir.listings[0].direction, null);
  assert.match(oddDir.warnings.join(), /hướng “view hồ”/);
  assert.equal(parseRows("x", [row("a"), row("b")]).error?.includes("không thấy dòng tiêu đề"), true, "sheet without a header is reported");

  // --- diff: only the sheet's numbers, only what changed; the web's price wording survives an unchanged price ---
  const cur = { priceMillion: 5400, priceLabel: "Từ 5,4 tỷ", areaM2: 61.3, bedrooms: 2, floorLabel: "Tầng 12", direction: "Tây Bắc" } as never;
  const sheet = { unitCode: "SF2-1201", type: "resale", title: "x", priceLabel: "5,4 tỷ", priceMillion: 5400, district: "d", building: "SF2", bedrooms: 2, areaM2: 61.3, floorLabel: "Tầng 12", direction: "Tây Bắc" } as const;
  assert.deepEqual(diff(cur, { ...sheet }), { set: {}, changes: [] }, "same numbers → nothing, label 'Từ 5,4 tỷ' kept");
  const d = diff(cur, { ...sheet, priceMillion: 5200, priceLabel: "5,2 tỷ", areaM2: 62, direction: null, floorLabel: "", bedrooms: null });
  assert.deepEqual(d.set, { priceMillion: 5200, priceLabel: "5,2 tỷ", areaM2: 62 }, "empty cells in the sheet never blank the web's values");
  assert.deepEqual(d.changes.map((c) => `${c.label}: ${c.from} → ${c.to}`), ["Giá: Từ 5,4 tỷ → 5,2 tỷ", "Diện tích: 61,3 m² → 62 m²"]);

  // --- a real .xlsx: merged cells, number cells, .xls / non-Excel refused ---
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Sky Forest");
  ws.addRow(HEADER);
  ws.addRow(["Sky Forest", "SF3", "41PH09 sf3", "STUDIO -1 NGỦ", "ĐB", "", "35X2 = 70", 2.95, "7tr"]);
  ws.addRow(["", "SF1", "SF1 0303", "STUDIO -1 NGỦ", "NAM", 3, "33M"]);
  ws.mergeCells("A2:A3");
  ws.mergeCells("H2:H3"); // one sale price for two rows
  const hidden = wb.addWorksheet("Nháp", { state: "hidden" });
  hidden.addRow(HEADER);
  hidden.addRow(["X", "SF9", "SF9 9999", "", "", "", "50", "9 tỷ"]);
  wb.addWorksheet("Hướng dẫn").addRow(["Mỗi dòng là một căn"]);
  const unmatched = wb.addWorksheet("Chưa có mã căn"); // exports put listings without tòa / mã căn here
  unmatched.addRow(HEADER);
  unmatched.addRow(["Quận Đảo", "", "", "", "", "", "32", "", "7tr"]);
  const sheets = await readWorkbook(Buffer.from(await wb.xlsx.writeBuffer()));
  assert.deepEqual(sheets.map((s) => s.name), ["Sky Forest"], "hidden sheets, the instructions and the “Chưa có mã căn” sheet are ignored");
  const xs = parseRows(sheets[0].name, sheets[0].rows).rows;
  assert.equal(xs[1].listings[0].priceLabel, "2,95 tỷ", "merged price cell applies to both rows");
  assert.equal(xs[1].listings[0].district, "Sky Forest", "merged phân khu cell applies to both rows");
  assert.equal(xs[1].listings[0].floorLabel, "Tầng 3", "number cell read as text");
  await assert.rejects(readWorkbook(Buffer.from("d0cf11e0a1b11ae1", "hex")), /\.xls/, "old .xls explained");
  await assert.rejects(readWorkbook(Buffer.from("hello")), /\.xlsx/, "non-Excel refused");
  await assert.rejects(readWorkbook(Buffer.from("504b030400000000", "hex")), /Không mở được/, "broken zip refused");

  console.log("import check ok");
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
