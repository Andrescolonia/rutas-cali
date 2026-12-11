"""Recorta un extracto PBF de OpenStreetMap y genera el grafo de Rutas Cali."""

import argparse
import hashlib
import json
from pathlib import Path

import osmium

BOUNDS = (3.348, -76.612, 3.490, -76.438)
ORIGIN = (3.4651034, -76.5216064)
GOAL = (3.374044, -76.5332801)
SOURCE_URL = "https://download.geofabrik.de/south-america/colombia.html"
ROAD_CLASSES = {
    "motorway": 2,
    "trunk": 2,
    "primary": 2,
    "secondary": 1,
    "tertiary": 1,
    "unclassified": 0,
    "residential": 0,
    "living_street": 0,
    "service": 0,
}


def road_direction(tags):
    value = tags.get("oneway")
    if value == "-1":
        return -1
    if value in {"yes", "true", "1"}:
        return 1
    if value in {"no", "false", "0"}:
        return 0
    if tags.get("junction") in {"roundabout", "circular"} or tags.get("highway") == "motorway":
        return 1
    return 0


def permits_cars(tags):
    access = next(
        (tags[key] for key in ("motorcar", "motor_vehicle", "vehicle", "access") if key in tags),
        None,
    )
    return access not in {"no", "private", "agricultural", "forestry", "emergency"}


def clipped_lines(way):
    south, west, north, east = BOUNDS
    line = []
    for point in way.nodes:
        if not point.location.valid():
            coordinates = None
        else:
            lat, lon = point.lat, point.lon
            inside = south <= lat <= north and west <= lon <= east
            coordinates = (round(lat, 6), round(lon, 6)) if inside else None
        if coordinates is None:
            if len(line) >= 2:
                yield line
            line = []
        else:
            line.append((point.ref, coordinates))
    if len(line) >= 2:
        yield line


def build_map(pbf_path):
    with osmium.io.Reader(str(pbf_path)) as reader:
        timestamp = reader.header().get("osmosis_replication_timestamp")
    if not timestamp:
        raise ValueError("El extracto PBF debe incluir la fecha de la instantánea de OpenStreetMap.")
    nodes, roads, rivers, node_indices = [], [], [], {}
    ways = osmium.FileProcessor(str(pbf_path)).with_locations().with_filter(
        osmium.filter.EntityFilter(osmium.osm.WAY)
    )
    for way in ways:
        highway = way.tags.get("highway", "").removesuffix("_link")
        waterway = way.tags.get("waterway") == "river"
        if waterway:
            rivers.extend([coords for _, coords in line] for line in clipped_lines(way))
        if highway not in ROAD_CLASSES or not permits_cars(way.tags):
            continue
        for line in clipped_lines(way):
            indices = []
            for osm_id, coords in line:
                if osm_id not in node_indices:
                    node_indices[osm_id] = len(nodes)
                    nodes.append(coords)
                indices.append(node_indices[osm_id])
            roads.append([ROAD_CLASSES[highway], road_direction(way.tags), *indices])

    def closest(target):
        lat, lon = target
        return min(range(len(nodes)), key=lambda i: (nodes[i][0] - lat) ** 2 + (nodes[i][1] - lon) ** 2)

    with pbf_path.open("rb") as source:
        sha256 = hashlib.file_digest(source, "sha256").hexdigest()

    if not roads:
        raise ValueError("El archivo no incluye vías para la zona de Cali.")
    return {
        "source": {"name": "OpenStreetMap / Geofabrik", "url": SOURCE_URL, "timestamp": timestamp, "sha256": sha256},
        "bounds": BOUNDS,
        "nodes": nodes,
        "roads": roads,
        "rivers": rivers,
        "origin": closest(ORIGIN),
        "destination": closest(GOAL),
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("pbf", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    map_data = build_map(args.pbf)
    args.output.write_text(json.dumps(map_data, separators=(",", ":")) + "\n", encoding="utf-8")
    print(f"{len(map_data['nodes']):,} nodos · {len(map_data['roads']):,} tramos · {len(map_data['rivers'])} líneas de río")


if __name__ == "__main__":
    main()
