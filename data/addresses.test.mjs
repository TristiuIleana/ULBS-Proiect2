import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

import { normalizedText } from "./catalog.mjs";

test("the offline county index contains address, street and locality points", async () => {
  const points = JSON.parse(await readFile(new URL("./addresses.json", import.meta.url), "utf8"));
  const keys = new Set(points.map((point) => normalizedText(point.address)));
  assert.equal(keys.size, points.length);
  assert.ok(points.every((point) =>
    Number.isFinite(point.latitude) && Number.isFinite(point.longitude) &&
    point.latitude >= 45.45 && point.latitude <= 46.35 &&
    point.longitude >= 23.50 && point.longitude <= 25.04
  ));
  const geographicPoints = points.filter(({ address }) => normalizedText(address).endsWith(" sibiu"));
  assert.ok(geographicPoints.some((point) => point.precision === "street"));
  assert.ok(geographicPoints.some((point) => point.precision === "address"));
  assert.ok(points.some((point) => point.address === "Sibiu" && point.precision === "locality"));
  assert.ok(points.some((point) => point.address === "Mediaș" && point.precision === "locality"));
});
