import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

import { buildCatalog, mapSeries, parse2024, parseMinistryReport } from "./catalog.mjs";

const fixture = (name) => readFile(new URL("./fixtures/" + name, import.meta.url), "utf8");

test("2024 ISJ report recovers all 73 rows, including wrapped bilingual codes", async () => {
  const { rows, warnings } = parse2024(await fixture("2024-isj.txt"));
  assert.equal(rows.length, 73);
  assert.deepEqual(warnings, []);
  const lazar = rows.find((row) => row.code === "113");
  assert.equal(lazar.schoolId, "3261101837");
  assert.equal(lazar.name, "Matematică-Informatică");
  assert.equal(lazar.seats, 26);
  assert.equal(lazar.cutoff, "9.57");
  const bilingual = rows.find((row) => row.code === "121");
  assert.equal(bilingual.bilingual, "Limba engleză");
  assert.equal(bilingual.cutoff, "9.40");
});

test("2024 reports each unparsed numeric line after a complete offering", async () => {
  const source = await fixture("2024-isj.txt");
  const extra = "24    0    24    9.99    8.15";
  const fragment = "8,15";
  const wrapped = "                                                                                  21";
  const damaged = source.replace(wrapped, wrapped + "\n" + " ".repeat(110) + extra + "\n" + fragment);
  assert.notEqual(damaged, source);

  const original = parse2024(source);
  const result = parse2024(damaged);
  assert.deepEqual(result.rows, original.rows);
  assert.equal(result.warnings.length, 2);
  assert.match(result.warnings[0], /^2024 pagina 1: cod 121, linie numerică neinterpretată:/);
  assert.ok(result.warnings[0].endsWith(extra));
  assert.ok(result.warnings[1].endsWith(fragment));
});

test("year parsers preserve null cutoffs, decimal text and invalid row evidence", async () => {
  const current = JSON.parse(await fixture("2026-ministry.json"));
  const rejected = { c: "invalid-code-118", sp: "Specializare din rândul respins" };
  const result = parseMinistryReport(2026, [...current, rejected]);
  assert.equal(result.rows.length, 117);
  assert.equal(result.rows.find((row) => row.code === "441").cutoff, null);
  assert.equal(result.rows.find((row) => row.code === "114").cutoff, "8.95");
  assert.equal(result.warnings.length, 1);
  assert.match(result.warnings[0], /^2026 rând 118: /);
  assert.ok(result.warnings[0].endsWith(JSON.stringify(rejected)));
  const rejectedCode = "RAND-RESPINS-113";
  const old = parse2024((await fixture("2024-isj.txt")).replace("Informatică/ROM/113", rejectedCode));
  assert.equal(old.rows.length, 72);
  assert.equal(old.warnings.length, 1);
  assert.match(old.warnings[0], /^2024 pagina 1: /);
  assert.ok(old.warnings[0].includes(rejectedCode));
});

test("mappings handle code and typography changes, explicit rename, bilingual and split cases", () => {
  const base = {
    schoolId: "123", name: "Ştiinţe ale Naturii", language: "Limba română",
    bilingual: "", profile: "Real", track: "Teoretică", attendance: "Zi",
    dual: false, cutoff: "8.40",
  };
  const offerings = [
    { ...base, year: 2024, code: "111" },
    { ...base, year: 2025, code: "211", name: "Științe ale naturii" },
    { ...base, year: 2025, code: "333", name: "Matematică-informatică" },
    { ...base, year: 2024, code: "332", name: "Informatică și matematică" },
    { ...base, year: 2025, code: "444", bilingual: "Limba engleză" },
    { ...base, year: 2025, code: "555", schoolId: "456" },
    { ...base, year: 2026, code: "661", name: "Științe sociale" },
    { ...base, year: 2026, code: "662", name: "Științe sociale" },
    { ...base, year: 2025, code: "660", name: "Științe sociale" },
  ];
  const byCode = Object.fromEntries(mapSeries(offerings, [
    { from: "2024:332", to: "2025:333", reason: "Redenumire verificată" },
  ]).map((row) => [row.code, row]));
  assert.equal(byCode["111"].seriesId, byCode["211"].seriesId);
  assert.equal(byCode["332"].seriesId, byCode["333"].seriesId);
  assert.notEqual(byCode["111"].seriesId, byCode["444"].seriesId);
  assert.notEqual(byCode["111"].seriesId, byCode["555"].seriesId);
  assert.notEqual(byCode["660"].seriesId, byCode["661"].seriesId);
  assert.equal(byCode["662"].comparable, false);
});

test("generated catalog covers three independent reports and ignores mismatched prior-code references", async () => {
  const catalog = await buildCatalog();
  assert.deepEqual(catalog.years, [2024, 2025, 2026]);
  assert.deepEqual(catalog.years.map((year) => catalog.offerings.filter((row) => row.year === year).length), [73, 74, 117]);
  const lazar = catalog.offerings.find((row) => row.year === 2026 && row.code === "103");
  const history = catalog.offerings.filter((row) => row.seriesId === lazar.seriesId);
  assert.deepEqual(history.map(({ cutoff }) => cutoff), ["9.57", "9.37", "9.05"]);
  assert.ok(catalog.schools.every((school) => Boolean(school.address)));
  assert.ok(catalog.sources.every((source) => /^https:\/\//.test(source.url)));
});
