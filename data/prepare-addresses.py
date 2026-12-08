"""Build the offline address index from a Romania OpenStreetMap PBF extract."""

import argparse
import json
import re
import unicodedata
from collections import defaultdict
from pathlib import Path

import osmium

# A broad candidate window. The actual county boundary is read from the PBF.
SOUTH, WEST, NORTH, EAST = 45.45, 23.50, 46.35, 25.04
PLACE_KINDS = {"city", "town", "village", "hamlet"}
HOUSE_NUMBER = re.compile(r"[0-9]{1,5}[A-ZȘȚ]?(?:[-/][0-9]{1,5}[A-ZȘȚ]?)?", re.I)


def in_window(latitude, longitude):
    return SOUTH <= latitude <= NORTH and WEST <= longitude <= EAST


def normalized(value):
    ascii_case = "".join(
        character
        for character in unicodedata.normalize("NFD", value.casefold())
        if not unicodedata.combining(character)
    )
    return re.sub(r"[^a-z0-9]+", " ", ascii_case).strip()


def distance_squared(first, second):
    return (first[0] - second[0]) ** 2 + ((first[1] - second[1]) * 0.7) ** 2


def county_boundary(source):
    for relation in osmium.FileProcessor(source, osmium.osm.RELATION):
        if (
            relation.tags.get("ISO3166-2") == "RO-SB"
            or relation.tags.get("boundary") == "administrative"
            and relation.tags.get("admin_level") == "4"
            and normalized(relation.tags.get("name", "")) in {"sibiu", "judetul sibiu"}
        ):
            return {
                member.ref
                for member in relation.members
                if member.type == "w" and member.role in {"outer", "inner"}
            }
    raise ValueError("Sibiu administrative boundary missing from OpenStreetMap")


def inside(point, edges):
    latitude, longitude = point
    crossed = False
    for (first_lat, first_lon), (next_lat, next_lon) in edges:
        if (first_lat > latitude) == (next_lat > latitude):
            continue
        intersection = first_lon + (next_lon - first_lon) * (latitude - first_lat) / (next_lat - first_lat)
        if longitude < intersection:
            crossed = not crossed
    return crossed


def point_center(points):
    return tuple((min(values) + max(values)) / 2 for values in zip(*points))


def extract_points(source, boundaries):
    boundary_edges = []
    addresses = []
    roads = []
    settlements = []
    tagged_nodes = osmium.filter.KeyFilter("addr:housenumber", "place").enable_for(osmium.osm.NODE)
    features = (
        osmium.FileProcessor(source, osmium.osm.NODE | osmium.osm.WAY)
        .with_locations()
        .with_filter(tagged_nodes)
    )
    for element in features:
        tags = element.tags
        number = tags.get("addr:housenumber", "").strip()
        address_street = tags.get("addr:street", "").strip()
        is_address = bool(address_street and HOUSE_NUMBER.fullmatch(number))
        name = tags.get("name", "").strip()
        is_settlement = bool(name and tags.get("place") in PLACE_KINDS)
        is_road = bool(name and tags.get("highway") and not element.is_node())
        is_boundary = not element.is_node() and element.id in boundaries
        if not (is_address or is_settlement or is_road or is_boundary):
            continue
        if element.is_node():
            if not element.location.valid():
                continue
            point = (element.location.lat, element.location.lon)
        else:
            points = [
                (node.location.lat, node.location.lon)
                for node in element.nodes
                if node.location.valid()
            ]
            if not points:
                continue
            if is_boundary:
                boundary_edges.extend(zip(points, points[1:]))
            if not any(in_window(*position) for position in points):
                continue
            point = point_center(points)
        if not in_window(*point):
            continue
        if is_settlement:
            settlements.append((name, point))
        if is_address:
            addresses.append((address_street, number, tags.get("addr:city", "").strip(), point))
        if is_road:
            roads.append((name, point))
    if not boundary_edges:
        raise ValueError("Sibiu boundary ways missing from OpenStreetMap")
    return boundary_edges, settlements, addresses, roads


def record(address, point, precision):
    return {
        "address": address,
        "latitude": round(point[0], 7),
        "longitude": round(point[1], 7),
        "precision": precision,
    }


def build_index(edges, settlements, addresses, roads):
    places = {
        normalized(name): (name, point)
        for name, point in settlements
        if inside(point, edges)
    }
    indexed = {
        key: record(name, point, "locality")
        for key, (name, point) in places.items()
    }
    street_points = defaultdict(list)

    def locate(point, city=""):
        city_key = normalized(city)
        if city_key in places:
            return places[city_key][0]
        if city:
            return None
        name, center = min(places.values(), key=lambda place: distance_squared(point, place[1]))
        if distance_squared(point, center) <= 0.035 ** 2:
            return name
        return None

    for street, point in roads:
        if inside(point, edges) and (locality := locate(point)):
            street_points[(street, locality)].append(point)

    for street, number, city, point in addresses:
        if inside(point, edges) and (locality := locate(point, city)):
            key = street + " " + number + ", " + locality
            indexed.setdefault(normalized(key), record(key, point, "address"))
            street_points[(street, locality)].append(point)

    for (street, locality), points in street_points.items():
        key = street + ", " + locality
        center = point_center(points)
        representative = min(points, key=lambda point: distance_squared(point, center))
        indexed.setdefault(normalized(key), record(key, representative, "street"))
    return [indexed[key] for key in sorted(indexed)]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("romania_pbf", type=Path)
    args = parser.parse_args()
    boundary = county_boundary(args.romania_pbf)
    index = build_index(*extract_points(args.romania_pbf, boundary))
    if not any(entry["precision"] == "address" for entry in index):
        raise ValueError("no house-number points found in Sibiu")
    target = Path(__file__).with_name("addresses.json")
    rows = (json.dumps(entry, ensure_ascii=False, separators=(",", ":")) for entry in index)
    target.write_text("[\n  " + ",\n  ".join(rows) + "\n]\n", encoding="utf-8", newline="\n")
    print(f"{len(index)} offline lookup points")


if __name__ == "__main__":
    main()
