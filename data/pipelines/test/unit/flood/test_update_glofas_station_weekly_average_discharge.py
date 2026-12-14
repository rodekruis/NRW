import math

import pytest
from data_management.seed_data_management.flood.glofas_station_seed_files import (
    write_attribute_migration,
)
from data_management.seed_data_management.flood.update_glofas_station_weekly_average_discharge import (
    build_weekly_averages,
    WEEKS_PER_YEAR,
)


def all_weeks(value: float) -> dict[int, float]:
    return dict.fromkeys(range(1, WEEKS_PER_YEAR + 1), value)


def test_build_weekly_averages_returns_every_week_in_order_and_rounded():
    # Arrange
    averages = {"G1": {**all_weeks(10.0), 1: 0.12345, 52: 0.0}}

    # Act
    weekly_averages = build_weekly_averages("G1", averages)

    # Assert
    assert [entry["week"] for entry in weekly_averages] == list(
        range(1, WEEKS_PER_YEAR + 1)
    )
    assert weekly_averages[0]["average_discharge"] == 0.123
    assert weekly_averages[-1]["average_discharge"] == 0.0


def test_build_weekly_averages_rejects_a_station_without_averages():
    # Arrange
    averages = {"G2": all_weeks(10.0)}

    # Act & Assert
    with pytest.raises(ValueError, match="No weekly average discharge for station G1"):
        build_weekly_averages("G1", averages)


@pytest.mark.parametrize(
    "weeks",
    [
        {week: 10.0 for week in range(1, WEEKS_PER_YEAR)},
        {**all_weeks(10.0), 53: 10.0},
    ],
    ids=["missing week 52", "extra week 53"],
)
def test_build_weekly_averages_rejects_incomplete_or_extra_weeks(weeks):
    # Arrange
    averages = {"G1": weeks}

    # Act & Assert
    with pytest.raises(ValueError, match="needs weeks 1 to 52"):
        build_weekly_averages("G1", averages)


@pytest.mark.parametrize("value", [-1.0, math.nan, math.inf])
def test_build_weekly_averages_rejects_invalid_values(value):
    # Arrange
    averages = {"G1": {**all_weeks(10.0), 7: value}}

    # Act & Assert
    with pytest.raises(ValueError, match="Invalid average discharge .* in week 7"):
        build_weekly_averages("G1", averages)


def test_write_attribute_migration_sets_the_attribute_per_station():
    # Arrange
    station = {
        "station_code": "G1",
        "weekly_average_discharge": [{"week": 1, "average_discharge": 1.5}],
    }

    # Act
    migration = write_attribute_migration(
        [("ETH", station)], "weekly_average_discharge", "Weekly averages."
    )

    # Assert
    assert migration.startswith("-- Weekly averages.\n")
    assert (
        """jsonb_set("attributes", '{weekly_average_discharge}', '[{"week": 1, "average_discharge": 1.5}]'::jsonb)"""
        in migration
    )
    assert (
        """WHERE "countryCodeIso3" = 'ETH' AND "layerName" = 'glofasStations' AND "referenceId" = 'G1';"""
        in migration
    )
