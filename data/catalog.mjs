import { readFile, writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";

const sources = [
  { year: 2024, url: "https://drive.google.com/file/d/1n_KkB1qDCxlgP3HgNpyTigLsy9dxAYgw/view" },
  { year: 2025, url: "https://static.admitere.edu.ro/2025/repartizare/SB/index.html" },
  { year: 2026, url: "https://static.admitere.edu.ro/2026/repartizare/SB/index.html" },
];

const fixture = (name) => readFile(new URL("./fixtures/" + name, import.meta.url), "utf8");
const fixtureJson = async (name) => JSON.parse(await fixture(name));

const languages = new Map([
  ["ROM", "Limba română"],
  ["GER", "Limba germană"],
  ["MAG", "Limba maghiară"],
  ["LMA", "Limba maternă"],
  ["ENG", "Limba engleză"],
  ["FRA", "Limba franceză"],
]);

const slotCounts = /\b(\d+)\s+(\d+)\s+(\d+)\s+\d+(?:[.,]\d+)?\s+(\d+(?:[.,]\d+)?)\s*$/u;
const numericLine = /^(?=.*\d)[\d\s.,+–-]+$/u;

function decimalText(value) {
  if (value === "-" || value === null || value === "") return null;
  if (typeof value !== "string" || !/^(?:\d|10)(?:[.,]\d{1,3})?$/u.test(value)) {
    throw new Error("medie invalidă");
  }
  const [whole, fraction = ""] = value.replace(",", ".").split(".");
  if (whole === "10" && /[1-9]/u.test(fraction)) throw new Error("medie peste 10");
  return whole + "." + fraction.padEnd(2, "0");
}

function naturalNumber(value, label) {
  if (!/^\d+$/u.test(value ?? "")) throw new Error(label + " invalid");
  return Number(value);
}

function languageFor(code) {
  if (!languages.has(code)) throw new Error("limbă necunoscută: " + code);
  return languages.get(code);
}

function trackFor(profile) {
  if (["Real", "Umanist"].includes(profile)) return "Teoretică";
  if (["Servicii", "Tehnic", "Resurse naturale și protecția mediului"].includes(profile)) {
    return "Tehnologică";
  }
  return "";
}

function read2024Line(columns, lines) {
  const schoolColumn = [];
  const profileColumn = [];
  const optionColumn = [];
  const unparsed = [];
  let school, study, option, counts;

  for (const [index, line] of lines.entries()) {
    const schoolPart = line.slice(columns.school, columns.profile).trim();
    const profilePart = line.slice(columns.profile, columns.specialization).trim();
    const optionPart = line.slice(columns.specialization, columns.seats).trim();
    const countsPart = counts ? null : line.slice(columns.seats).match(slotCounts);

    if (!schoolPart && !profilePart && !optionPart && !countsPart) {
      unparsed.push(line.trim());
      continue;
    }

    if (schoolPart) schoolColumn.push(schoolPart);
    if (profilePart) profileColumn.push(profilePart);
    if (optionPart) optionColumn.push(optionPart);
    counts ??= countsPart;
    school = schoolColumn.join(" ").match(/^(\d{10})\/(.+?)\/UI$/u);
    study = profileColumn.join(" ").match(/^(.+)\/(Z|S|FR)$/u);
    option = optionColumn.join(" ").match(/^(.+?)\/([A-Z]+)(?:\/Bilingv:([A-Z]+))?\/\s*((?:\d\s*){3})$/u);
    if (school && study && option && counts) {
      unparsed.push(...lines.slice(index + 1).map((remaining) => remaining.trim()));
      break;
    }
  }
  if (!school || !study || !option || !counts) throw new Error("coloane incomplete sau format necunoscut");
  const [, schoolId, schoolName] = school;
  const [, profile, attendance] = study;
  const [, title, language, bilingual, code] = option;
  const [, seats, vacant, admitted, cutoff] = counts;
  const offeredSeats = naturalNumber(seats, "număr de locuri");
  const occupied = offeredSeats - naturalNumber(vacant, "număr de locuri libere");
  if (occupied < 0) throw new Error("mai multe locuri libere decât locuri scoase la concurs");
  const offering = {
    year: 2024, code: code.replaceAll(/\s/gu, ""), schoolId, schoolName,
    name: title.replaceAll(/-\s+/gu, "-"), language: languageFor(language),
    bilingual: bilingual ? languageFor(bilingual) : "", profile, track: trackFor(profile),
    attendance: { Z: "Zi", S: "Seral", FR: "Frecvență redusă" }[attendance],
    dual: false, seats: offeredSeats, occupied,
    admitted: naturalNumber(admitted, "număr de candidați admiși"),
    cutoff: decimalText(cutoff),
  };
  return { offering, unparsed };
}

export function parse2024(text) {
  const rows = [];
  const warnings = [];
  for (const [pageIndex, page] of text.split("\f").entries()) {
    if (!page.trim()) continue;
    const lines = page.split(/\r?\n/u);
    const headingIndex = lines.findIndex((line) => line.includes("Liceu") && line.includes("Specializare") && line.includes("locuri"));
    if (headingIndex < 0) {
      warnings.push("2024 pagina " + (pageIndex + 1) + ": antet absent");
      continue;
    }
    const heading = lines[headingIndex];
    const columns = {
      school: heading.indexOf("Liceu") - 1,
      profile: heading.indexOf("Profil") - 4,
      specialization: heading.indexOf("Specializare") - 2,
      seats: heading.indexOf("locuri") - 3,
    };
    const body = lines.slice(headingIndex + 1).filter((line) =>
      line.trim() && !/^\s*(libere|Tipărit de:|Data şi ora:)/u.test(line) &&
      !/^\s*Pagina\s+\d+\s*\/\s*\d+\s*$/u.test(line));
    const boundaries = [];
    for (const [index, line] of body.entries()) {
      if (/\b\d{10}\//u.test(line)) boundaries.push(index);
    }
    if (!boundaries.length || boundaries[0] !== 0) {
      const leadingLines = body.slice(0, boundaries[0] ?? body.length);
      warnings.push("2024 pagina " + (pageIndex + 1) + ": linii fără cod SIIIR: " + leadingLines.join(" | "));
    }
    for (const [index, start] of boundaries.entries()) {
      const rawLines = body.slice(start, boundaries[index + 1]);
      try {
        const { offering, unparsed } = read2024Line(columns, rawLines);
        rows.push(offering);
        for (const line of unparsed) {
          const reason = numericLine.test(line) ? "linie numerică neinterpretată" : "linie neinterpretată";
          warnings.push(`2024 pagina ${pageIndex + 1}: cod ${offering.code}, ${reason}: ${line}`);
        }
      } catch (error) {
        warnings.push("2024 pagina " + (pageIndex + 1) + ": " + error.message + ": " + rawLines.map((line) => line.trim()).join(" | "));
      }
    }
  }
  return { rows, warnings };
}

function readMinistryLine(year, raw) {
  const { j, c, lc, l, sp, lp, lb, nlt, nlo, fi, p, f, d, um } = raw;
  if (j !== "SB" || !/^\d{3}$/u.test(c ?? "") || !/^\d{10}$/u.test(lc ?? "") ||
      ![l, sp, lp, fi, p, f].every((value) => typeof value === "string" && value.trim())) {
    throw new Error("identificare sau câmpuri obligatorii invalide");
  }
  if (year === 2026 && d !== "DA" && d !== "NU") throw new Error("regim dual necunoscut");
  const seats = naturalNumber(nlt, "număr de locuri");
  const occupied = naturalNumber(nlo, "număr de locuri ocupate");
  if (occupied > seats) throw new Error("mai multe locuri ocupate decât locuri scoase la concurs");
  return {
    year, code: c, schoolId: lc, schoolName: l, name: sp, language: lp,
    bilingual: lb === "-" ? "" : (lb ?? ""), profile: p, track: f,
    attendance: fi, dual: d === "DA", seats, occupied, cutoff: decimalText(um),
  };
}

export function parseMinistryReport(year, rawRows) {
  const rows = [];
  const warnings = [];
  if (![2025, 2026].includes(year) || !Array.isArray(rawRows)) {
    throw new Error("format de raport nesuportat");
  }
  for (const [index, raw] of rawRows.entries()) {
    try {
      rows.push(readMinistryLine(year, raw));
    } catch (error) {
      warnings.push(year + " rând " + (index + 1) + ": " + error.message + ": " + JSON.stringify(raw));
    }
  }
  return { rows, warnings };
}

export function normalizedText(value) {
  return value.normalize("NFD").replaceAll(/\p{M}/gu, "").toLowerCase()
    .replaceAll(/[^a-z0-9]+/gu, " ").trim();
}

function signature(row) {
  return [row.schoolId, row.name, row.language, row.bilingual, row.profile, row.track, row.attendance,
    row.dual ? "dual" : ""].map(normalizedText).join("|");
}

function rowKey(row) {
  return row.year + ":" + row.code;
}

export function mapSeries(rows, aliases = []) {
  const sorted = rows.toSorted((first, second) => first.year - second.year || first.code.localeCompare(second.code));
  const groups = new Map();
  const byKey = new Map();
  const mappings = new Map();
  for (const row of sorted) {
    const key = rowKey(row);
    if (byKey.has(key)) throw new Error("Cod duplicat în raport: " + key);
    byKey.set(key, row);
    const match = signature(row);
    if (!groups.has(match)) groups.set(match, []);
    groups.get(match).push(row);
  }
  for (const group of groups.values()) {
    const years = new Set(group.map((row) => row.year));
    if (years.size !== group.length) continue;
    for (let index = 1; index < group.length; index += 1) {
      const previous = group[index - 1];
      const current = group[index];
      if (current.year === previous.year + 1) {
        mappings.set(rowKey(current), { from: rowKey(previous), to: rowKey(current), reason: "Atribuțe identice normalizate" });
      }
    }
  }

  const explicitDestinations = new Set();
  for (const alias of aliases) {
    const previous = byKey.get(alias.from);
    const current = byKey.get(alias.to);
    if (!previous || !current || current.year !== previous.year + 1 || !alias.reason) {
      throw new Error("Mapare explicită invalidă: " + JSON.stringify(alias));
    }
    if (explicitDestinations.has(alias.to)) {
      throw new Error("Mapare ambiguă din mai multe specializări: " + alias.to);
    }
    explicitDestinations.add(alias.to);
    mappings.set(alias.to, alias);
  }

  const successors = new Map();
  for (const mapping of mappings.values()) {
    if (successors.has(mapping.from)) {
      throw new Error("Mapare ambiguă către mai multe specializări: " + mapping.from);
    }
    successors.set(mapping.from, mapping.to);
  }
  const assigned = new Map();
  const totals = new Map();
  for (const row of sorted) {
    const key = rowKey(row);
    const previous = mappings.get(key)?.from;
    const seriesId = previous ? assigned.get(previous) : key;
    assigned.set(key, seriesId);
    if (row.cutoff !== null) totals.set(seriesId, (totals.get(seriesId) ?? 0) + 1);
  }
  return sorted.map(({ schoolName, ...row }) => {
    const key = rowKey(row);
    const seriesId = assigned.get(key);
    return {
      ...row, seriesId, comparable: (totals.get(seriesId) ?? 0) > 1,
      previous: mappings.get(key) ?? null,
    };
  });
}

export async function buildCatalog() {
  const [report2024, report2025, report2026, schools, aliases] = await Promise.all([
    fixture("2024-isj.txt"), fixtureJson("2025-ministry.json"), fixtureJson("2026-ministry.json"),
    fixtureJson("schools.json"), fixtureJson("aliases.json"),
  ]);
  const reports = [parse2024(report2024), parseMinistryReport(2025, report2025), parseMinistryReport(2026, report2026)];
  const rows = reports.flatMap((report) => report.rows);
  const schoolIds = new Set(schools.map((school) => school.id));
  const unknownSchools = rows.filter((row) => !schoolIds.has(row.schoolId));
  if (unknownSchools.length) {
    throw new Error("Adrese oficiale lipsă pentru: " + [...new Set(unknownSchools.map((row) => row.schoolName))].join(", "));
  }
  const warnings = reports.flatMap((report) => report.warnings);
  return { years: sources.map((source) => source.year), schools, offerings: mapSeries(rows, aliases), sources, warnings };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = await buildCatalog();
  for (const warning of output.warnings) process.stderr.write(warning + "\n");
  const target = new URL("./catalog.json", import.meta.url);
  await writeFile(target, JSON.stringify(output, null, 2) + "\n", "utf8");
}
