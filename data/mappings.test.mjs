import assert from "node:assert/strict";
import test from "node:test";
import { mapSeries } from "./catalog.mjs";

const row = (year, code, name, schoolId = "school-a") => ({
  year, code, name, schoolId, profile: "Real", language: "Limba română",
  track: "Teoretică", attendance: "Zi", bilingual: "", dual: false, cutoff: "8.40",
});
const link = (from, to) => ({ from, to, reason: "Corespondență documentată în cazul de test" });

test("rename: matches the same designation when spelling is updated", () => {
  const [before, after] = mapSeries([
    row(2024, "101", "Ştiinţe ale Naturii"), row(2025, "206", "Științe ale naturii"),
  ], []);
  assert.equal(after.seriesId, before.seriesId);
});

test("rename: uses an explicit relationship when the designation changes", () => {
  const [before, after] = mapSeries([
    row(2024, "101", "Informatică și matematică"), row(2025, "206", "Matematică-informatică"),
  ], [link("2024:101", "2025:206")]);
  assert.equal(after.seriesId, before.seriesId);
  assert.equal(after.previous.from, "2024:101");
});

test("rename: preserves the first series ID through successive name changes", () => {
  const history = mapSeries([
    row(2024, "101", "Informatică și matematică"), row(2025, "206", "Matematică-informatică"),
    row(2026, "304", "Matematică-informatică intensiv"),
  ], [link("2024:101", "2025:206"), link("2025:206", "2026:304")]);
  assert.deepEqual(history.map((offering) => offering.seriesId), ["2024:101", "2024:101", "2024:101"]);
});

test("merger: a documented continuation across school IDs keeps other programs separate", () => {
  const history = mapSeries([
    row(2024, "101", "Matematică-informatică"), row(2024, "102", "Matematică-informatică", "school-b"),
    row(2025, "206", "Matematică-informatică", "merged-school"),
  ], [link("2024:101", "2025:206")]);
  assert.equal(history[2].seriesId, history[0].seriesId);
  assert.equal(history[1].comparable, false);
});

test("merger: an unresolved many-to-one relationship cannot silently choose a cutoff", () => {
  const input = [
    row(2024, "101", "Matematică-informatică"), row(2024, "102", "Matematică-informatică", "school-b"),
    row(2025, "206", "Matematică-informatică", "merged-school"),
  ];
  assert.ok(mapSeries(input, []).every((offering) => !offering.comparable));
  assert.throws(() => mapSeries(input, [link("2024:101", "2025:206"), link("2024:102", "2025:206")]),
    /Mapare ambiguă din mai multe specializări/);
});
