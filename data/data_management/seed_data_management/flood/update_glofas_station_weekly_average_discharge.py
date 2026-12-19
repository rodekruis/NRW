"""Add the weekly average discharge of each GloFAS station to the seed data, and write the data migration that brings it to existing databases.

The averages come from a CSV with columns station_code, week, average_discharge_m3s: one row per station and ISO week
(week 53 counted as week 52), as written by the average discharge analysis in NRW-analysis (AB#45959).
Seed reset is not available in production, so the migration sets the attribute on the glofasStations geo-features.
"""

import argparse
import csv
import math
from pathlib import Path

from data_management.seed_data_management.flood.flood_seed_config import (
    FLOOD_DEEPEST_ADMIN_LEVELS,
)
from data_management.seed_data_management.flood.glofas_station_seed_files import (
    load_station_files,
    SeedStation,
    station_file_country,
    write_attribute_migration,
    write_station_files,
)
from shared.data_helpers import get_seed_data_repo_path

WEEKLY_AVERAGE_DISCHARGE_ATTRIBUTE = "weekly_average_discharge"
WEEKS_PER_YEAR = 52
# Enough to keep small rivers apart from zero.
AVERAGE_DISCHARGE_DECIMALS = 3

type WeeklyAverage = dict[str, float | int]
type AveragesByStation = dict[str, dict[int, float]]


def main() -> None:
    arguments = parse_arguments()
    stations_by_file = load_station_files(
        get_seed_data_repo_path(), arguments.countries
    )
    averages = load_weekly_averages_csv(arguments.weekly_averages_csv)

    # Validate all stations before writing anything, so rejected input leaves the seed data unchanged.
    countries_and_stations: list[tuple[str, SeedStation]] = []
    for path, stations in stations_by_file.items():
        for station in stations:
            station[WEEKLY_AVERAGE_DISCHARGE_ATTRIBUTE] = build_weekly_averages(
                str(station["station_code"]), averages
            )
            countries_and_stations.append((station_file_country(path), station))

    print(f"{len(countries_and_stations)} stations get a weekly average discharge")
    if arguments.dry_run:
        return

    write_station_files(stations_by_file)
    if arguments.migration_path:
        arguments.migration_path.parent.mkdir(parents=True, exist_ok=True)
        arguments.migration_path.write_text(
            write_attribute_migration(
                countries_and_stations,
                WEEKLY_AVERAGE_DISCHARGE_ATTRIBUTE,
                arguments.migration_comment,
            ),
            encoding="utf-8",
        )
        print(f"Wrote {arguments.migration_path}")


def parse_arguments() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--weekly-averages-csv", type=Path, required=True)
    parser.add_argument(
        "--migration-path",
        type=Path,
        help="Write the data migration here, e.g. services/api-service/src/prisma/migrations/<name>/migration.sql",
    )
    parser.add_argument(
        "--migration-comment",
        default="Set the weekly average discharge of the GloFAS stations, as in the seed data.",
    )
    parser.add_argument(
        "--countries", nargs="+", default=sorted(FLOOD_DEEPEST_ADMIN_LEVELS)
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Only validate the averages and report how many stations would get them",
    )
    return parser.parse_args()


def load_weekly_averages_csv(path: Path) -> AveragesByStation:
    averages: AveragesByStation = {}
    with path.open(encoding="utf-8") as file:
        for row in csv.DictReader(file):
            averages.setdefault(row["station_code"], {})[int(row["week"])] = float(
                row["average_discharge_m3s"]
            )
    return averages


def build_weekly_averages(
    station_code: str, averages: AveragesByStation
) -> list[WeeklyAverage]:
    """All weeks of the year, so the API finds a value for any chart start."""
    if station_code not in averages:
        raise ValueError(f"No weekly average discharge for station {station_code}")
    by_week = averages[station_code]
    expected_weeks = set(range(1, WEEKS_PER_YEAR + 1))
    if set(by_week) != expected_weeks:
        raise ValueError(
            f"Station {station_code} needs weeks 1 to {WEEKS_PER_YEAR}, got {sorted(by_week)}"
        )
    weekly_averages: list[WeeklyAverage] = []
    for week in sorted(by_week):
        value = by_week[week]
        # An average of 0 is valid (a dry river); NaN or infinity would also break the JSON and the migration's jsonb cast.
        if not math.isfinite(value) or value < 0:
            raise ValueError(
                f"Invalid average discharge {value} in week {week} for station {station_code}"
            )
        weekly_averages.append(
            {
                "week": week,
                "average_discharge": round(value, AVERAGE_DISCHARGE_DECIMALS),
            }
        )
    return weekly_averages


if __name__ == "__main__":
    main()
