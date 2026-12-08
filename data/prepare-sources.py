"""Prepare aggregate admission fixtures from files documented in DATA.md."""

import argparse
import json
import re
from pathlib import Path
from xml.etree import ElementTree
from zipfile import ZipFile

FIXTURES = Path(__file__).with_name("fixtures")


def write_fixture(name, value):
    (FIXTURES / name).write_text(
        json.dumps(value, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )


def worksheet(workbook):
    with ZipFile(workbook) as archive:
        strings = [
            "".join(element.itertext())
            for element in ElementTree.fromstring(archive.read("xl/sharedStrings.xml"))
        ]
        rows = ElementTree.fromstring(
            archive.read("xl/worksheets/sheet1.xml")
        ).find("{*}sheetData")
        for row in rows:
            values = {}
            for cell in row:
                value = cell.find("{*}v")
                if value is not None:
                    column = re.match("[A-Z]+", cell.get("r")).group()
                    values[column] = (
                        strings[int(value.text)] if cell.get("t") == "s" else value.text
                    )
            yield values


def coordinate_index(source):
    points = {}
    for row in worksheet(source / "coordinates.xlsx"):
        if re.fullmatch(r"\d{10}", row.get("A", "")) and {"B", "C"} <= row.keys():
            latitude, longitude = float(row["B"]), float(row["C"])
            if 45.4 <= latitude <= 46.4 and 23.5 <= longitude <= 25.1:
                points[row["A"]] = round(latitude, 7), round(longitude, 7)
    supplemental = json.loads(
        (FIXTURES / "school-coordinate-overrides.json").read_text(encoding="utf-8-sig")
    )
    for entry in supplemental:
        if "sourceId" in entry:
            points[entry["id"]] = points[entry["sourceId"]]
        else:
            points[entry["id"]] = entry["latitude"], entry["longitude"]
    return points


def prepare_schools(source, history):
    schools = {}
    for year in (2025, 2026):
        report = json.loads((source / f"{year}-schools.json").read_text(encoding="utf-8-sig"))
        for row in report:
            schools[row["lc"]] = {
                "id": row["lc"], "name": row["l"], "address": row["a"],
            }

    historical_ids = set(re.findall(r"\b(\d{10})/", history))
    for row in worksheet(source / "2026-school-network.xlsx"):
        school_id = row.get("N", "")
        if school_id not in schools and school_id not in historical_ids and row.get("AV") not in {"Acreditat", "Autorizat"}:
            continue
        school = schools.get(school_id, {})
        locality = row.get("J", "").strip()
        street = row.get("V", "").strip()
        number = row.get("W", "").strip()
        address = ", ".join(part for part in [" ".join(part for part in [street, number] if part), locality] if part)
        schools[school_id] = {
            "id": school_id,
            "name": row.get("P", school.get("name", "")).strip(),
            "address": address or school.get("address", "").strip(),
        }

    overrides = json.loads(
        (FIXTURES / "school-coordinate-overrides.json").read_text(encoding="utf-8-sig")
    )
    for entry in overrides:
        if entry.get("address") and entry["id"] in schools:
            schools[entry["id"]]["address"] = entry["address"]
    coordinates = coordinate_index(source)
    for school in schools.values():
        school["latitude"], school["longitude"] = coordinates.get(school["id"], (None, None))
    write_fixture("schools.json", sorted(schools.values(), key=lambda school: school["id"]))


def prepare_reports(source):
    from pypdf import PdfReader

    pages = []
    for page in PdfReader(source / "2024-inspector-summary.pdf").pages:
        content = page.extract_text(extraction_mode="layout")
        body = re.split(r"^\s*Tipărit de:", content, maxsplit=1, flags=re.MULTILINE)[0]
        pages.append(body.strip("\n"))
    history = "\n\f\n".join(pages) + "\n"
    (FIXTURES / "2024-isj.txt").write_text(history, encoding="utf-8")

    for year in (2025, 2026):
        source_file = source / f"{year}-spec.json"
        records = json.loads(source_file.read_text(encoding="utf-8-sig"))
        write_fixture(f"{year}-ministry.json", records)
    return history


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source_directory", type=Path)
    args = parser.parse_args()
    FIXTURES.mkdir(exist_ok=True)
    prepare_schools(args.source_directory, prepare_reports(args.source_directory))


if __name__ == "__main__":
    main()
