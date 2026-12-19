"""Read and write the GloFAS station files of the seed repo, and write the data migration that brings a station attribute to existing databases."""

import json
from pathlib import Path

STATION_THRESHOLDS_DIRECTORY = Path("hazard/flood/glofas-stations")
JSON_INDENT = 2

type SeedStation = dict[str, object]
type StationsByFile = dict[Path, list[SeedStation]]


def load_station_files(seed_repo_path: Path, countries: list[str]) -> StationsByFile:
    return {
        path: json.loads(path.read_text(encoding="utf-8"))
        for path in (
            seed_repo_path
            / STATION_THRESHOLDS_DIRECTORY
            / f"{country}_station_thresholds.json"
            for country in sorted(countries)
        )
    }


def station_file_country(path: Path) -> str:
    return path.name.split("_")[0]


def write_station_files(stations_by_file: StationsByFile) -> None:
    for path, stations in stations_by_file.items():
        path.write_text(
            json.dumps(stations, indent=JSON_INDENT, ensure_ascii=True) + "\n",
            encoding="utf-8",
        )


def write_attribute_migration(
    updates: list[tuple[str, SeedStation]], attribute: str, comment: str
) -> str:
    """One UPDATE per station, matched on country, layer and station code; a database without the station is unaffected."""
    lines = [
        f"-- {comment}",
        f"-- Prisma does not rerun an applied migration: once deployed, change {attribute} with a new migration.",
        "",
    ]
    for country, station in updates:
        value_json = json.dumps(station[attribute]).replace("'", "''")
        lines.append(
            f'UPDATE "api-service"."geo-feature" SET "attributes" = jsonb_set("attributes", \'{{{attribute}}}\', \'{value_json}\'::jsonb), "updated" = CURRENT_TIMESTAMP\n'
            f"WHERE \"countryCodeIso3\" = '{country}' AND \"layerName\" = 'glofasStations' AND \"referenceId\" = '{station['station_code']}';"
        )
    return "\n".join(lines) + "\n"
