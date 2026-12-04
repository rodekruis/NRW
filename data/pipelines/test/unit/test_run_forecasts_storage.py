import json
import os
from datetime import datetime, UTC
from pathlib import Path
from unittest.mock import MagicMock

import numpy as np
import pytest
import xarray as xr

from pipelines.infra import run_forecasts as run_forecasts_module
from pipelines.infra.data_submitter import DataSubmitter
from pipelines.infra.data_types.data_config_types import CountryRunConfig, OutputMode
from pipelines.infra.data_types.enums import ForecastSource, HazardType
from pipelines.infra.data_types.gefs_product_provider import (
    download_gefs_product_from_seed_repo,
    GefsProduct,
)
from pipelines.infra.data_types.glofas_discharge_provider import (
    download_glofas_discharge_from_seed_repo,
)
from pipelines.infra.run_forecasts import CountryRunResult, ForecastRunContext
from pipelines.infra.utils.raster import slice_netcdf_to_bounds
from pipelines.infra.utils.storage_helpers import (
    archive_alert_glofas_files,
    get_glofas_country_split_path,
)

CONFIG_PATH = "pipelines/infra/configs/floods.yaml"


@pytest.mark.parametrize("mock", [0, 1])
@pytest.mark.parametrize("environment", ["test", "staging"])
@pytest.mark.parametrize("submission_errors", [[], ["submission failed"]])
def test_mock_files_and_api_debug_output_never_reach_persistent_cache(
    mock: int,
    environment: str,
    submission_errors: list[str],
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
    mock_api_client: MagicMock,
    valid_submitter: DataSubmitter,
) -> None:
    # Arrange
    persistent_cache = tmp_path / "persistent-cache"
    persistent_cache.mkdir()
    existing_file = persistent_cache / "existing.nc"
    existing_file.write_bytes(b"existing live data")
    monkeypatch.setenv("DATA_CACHE_DIR", str(persistent_cache))
    monkeypatch.setenv("NRW_ENVIRONMENT", environment)
    monkeypatch.setenv("GITHUB_DATA_BASE_URL", "https://example.com/seed")
    monkeypatch.setattr(
        run_forecasts_module, "ApiClient", lambda **_kwargs: mock_api_client
    )

    fixture_path = tmp_path / "fixture.nc"
    xr.Dataset(
        {"dis": (("lat", "lon"), np.ones((2, 2), dtype=np.float32))},
        coords={"lat": [1.0, 0.0], "lon": [36.0, 37.0]},
    ).to_netcdf(fixture_path)
    monkeypatch.setattr(
        "shared.download_helpers.download_object",
        lambda _url: fixture_path.read_bytes(),
    )
    monkeypatch.setattr(
        "pipelines.infra.data_types.gefs_product_provider.download_json_source",
        lambda _url, **_kwargs: {"files": ["track.atcf"]},
    )
    monkeypatch.setattr(
        "pipelines.infra.data_types.gefs_product_provider.download_object",
        lambda _url: b"mock cyclone track",
    )
    workspace_paths: list[Path] = []
    written_files: list[Path] = []
    submitter = valid_submitter
    if mock == 0:
        submitter = DataSubmitter(mock_api_client)
        submitter.set_forecast_metadata(
            issued_at=datetime.now(UTC),
            hazard_type=HazardType.FLOODS,
            forecast_sources=[ForecastSource.GLOFAS_RIVER_DISCHARGE],
            country_code_iso3="ETH",
        )

    def submit_forecast(forecast: dict[str, object]) -> list[str]:
        debug_file = next(workspace_paths[-1].rglob("forecast.json"))
        assert json.loads(debug_file.read_text()) == forecast
        alerts = forecast["alerts"]
        assert isinstance(alerts, list)
        assert len(alerts) == mock
        written_files.append(debug_file)
        return submission_errors

    mock_api_client.submit_forecast.side_effect = submit_forecast

    def run_country(
        context: ForecastRunContext, country: CountryRunConfig
    ) -> CountryRunResult:
        workspace = Path(os.environ["DATA_CACHE_DIR"])
        workspace_paths.append(workspace)
        variant = "alert" if mock == 1 else "no-alert"
        source_path = download_glofas_discharge_from_seed_repo(
            country.country_code_iso_3, variant
        )[0]
        sliced_path = slice_netcdf_to_bounds(
            source_path,
            (35.0, -1.0, 38.0, 2.0),
            get_glofas_country_split_path(country.country_code_iso_3, source_path),
        )
        if mock == 1:
            archive_alert_glofas_files([sliced_path])
        cyclone_paths = [
            path
            for product in GefsProduct
            for path in download_gefs_product_from_seed_repo(
                country.country_code_iso_3, product, variant
            )
        ]
        written_files.extend(
            Path(path) for path in [source_path, sliced_path, *cyclone_paths]
        )
        alert_archives = list(workspace.glob("glofas/country_split_alert/**/*.nc"))
        assert bool(alert_archives) == (mock == 1)
        written_files.extend(alert_archives)
        assert all(path.is_file() for path in written_files)
        assert all(path.is_relative_to(workspace) for path in written_files)
        assert Path(context.output_path).is_relative_to(workspace)
        errors = submitter.send_all(
            context.output_mode, str(Path(context.output_path) / "ETH")
        )
        return CountryRunResult(country, errors, False, True)

    monkeypatch.setattr(run_forecasts_module, "_run_country", run_country)

    # Act
    errors = run_forecasts_module.run_forecasts(
        CONFIG_PATH,
        mock=mock,
        country_filter=["ETH"],
        output_path=str(persistent_cache / "pipeline-output"),
    )

    # Assert
    assert errors == submission_errors
    mock_api_client.submit_forecast.assert_called_once()
    assert os.environ["DATA_CACHE_DIR"] == str(persistent_cache)
    assert list(persistent_cache.rglob("*")) == [existing_file]
    assert existing_file.read_bytes() == b"existing live data"
    assert all(not workspace.exists() for workspace in workspace_paths)
    assert all(not path.exists() for path in written_files)


@pytest.mark.parametrize("cache_configured", [False, True])
@pytest.mark.parametrize("raise_on_retry", [False, True])
def test_mock_workspace_survives_retries_and_is_restored_after_exceptions(
    cache_configured: bool,
    raise_on_retry: bool,
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    # Arrange
    original_cache = str(tmp_path / "persistent-cache") if cache_configured else None
    if original_cache is None:
        monkeypatch.delenv("DATA_CACHE_DIR", raising=False)
    else:
        monkeypatch.setenv("DATA_CACHE_DIR", original_cache)
    monkeypatch.setattr(run_forecasts_module, "ApiClient", MagicMock())
    workspace_paths: list[Path] = []
    country_codes: list[str] = []

    def run_country(
        _context: ForecastRunContext, country: CountryRunConfig
    ) -> CountryRunResult:
        workspace = Path(os.environ["DATA_CACHE_DIR"])
        workspace_paths.append(workspace)
        country_codes.append(country.country_code_iso_3)
        marker = workspace / "retry-marker"
        if len(country_codes) == 1:
            marker.write_text("available during retry")
            return CountryRunResult(country, ["transient failure"], True, False)
        assert marker.read_text() == "available during retry"
        if len(country_codes) == 3 and raise_on_retry:
            raise RuntimeError("forecast failed")
        return CountryRunResult(country, [], False, True)

    monkeypatch.setattr(run_forecasts_module, "_run_country", run_country)

    # Act
    if raise_on_retry:
        with pytest.raises(RuntimeError, match="forecast failed"):
            run_forecasts_module.run_forecasts(
                CONFIG_PATH, mock=1, country_filter=["ETH", "KEN"]
            )
    else:
        assert (
            run_forecasts_module.run_forecasts(
                CONFIG_PATH, mock=1, country_filter=["ETH", "KEN"]
            )
            == []
        )

    # Assert
    assert country_codes == ["ETH", "KEN", "ETH"]
    assert len(set(workspace_paths)) == 1
    assert not workspace_paths[0].exists()
    assert os.environ.get("DATA_CACHE_DIR") == original_cache


def test_successive_mock_runs_preserve_local_output_and_live_cache(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    # Arrange
    persistent_cache = tmp_path / "persistent-cache"
    persistent_cache.mkdir()
    output_path = tmp_path / "output"
    monkeypatch.setenv("DATA_CACHE_DIR", str(persistent_cache))
    monkeypatch.setattr(run_forecasts_module, "ApiClient", MagicMock())
    cache_paths: list[Path] = []
    output_paths: list[Path] = []

    def run_country(
        context: ForecastRunContext, country: CountryRunConfig
    ) -> CountryRunResult:
        cache_paths.append(Path(os.environ["DATA_CACHE_DIR"]))
        output_paths.append(Path(context.output_path))
        Path(context.output_path).mkdir(parents=True, exist_ok=True)
        (Path(context.output_path) / "forecast.json").write_text("{}")
        return CountryRunResult(country, [], False, True)

    monkeypatch.setattr(run_forecasts_module, "_run_country", run_country)

    # Act
    for mock, output_mode in [
        (1, OutputMode.API),
        (0, OutputMode.LOCAL),
        (None, OutputMode.API),
    ]:
        assert (
            run_forecasts_module.run_forecasts(
                CONFIG_PATH,
                mock=mock,
                country_filter=["ETH"],
                output_mode=output_mode,
                output_path=str(output_path),
            )
            == []
        )

    # Assert
    assert cache_paths[0] != cache_paths[1]
    assert all(not path.exists() for path in cache_paths[:2])
    assert cache_paths[2] == persistent_cache
    assert not output_paths[0].exists()
    assert output_paths[1:] == [output_path, output_path]
    assert (output_path / "forecast.json").is_file()
    assert os.environ["DATA_CACHE_DIR"] == str(persistent_cache)


def test_mock_run_rejects_temporary_storage_inside_persistent_cache(
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
    caplog: pytest.LogCaptureFixture,
) -> None:
    # Arrange
    persistent_cache = tmp_path / "persistent-cache"
    persistent_cache.mkdir()
    monkeypatch.setenv("DATA_CACHE_DIR", str(persistent_cache))
    monkeypatch.setattr(
        run_forecasts_module, "gettempdir", lambda: str(persistent_cache / "temp")
    )
    temporary_directory = MagicMock()
    run_country = MagicMock()
    monkeypatch.setattr(run_forecasts_module, "TemporaryDirectory", temporary_directory)
    monkeypatch.setattr(run_forecasts_module, "_run_country", run_country)
    monkeypatch.setattr(run_forecasts_module, "ApiClient", MagicMock())

    # Act
    with pytest.raises(ValueError, match="outside DATA_CACHE_DIR"):
        run_forecasts_module.run_forecasts(CONFIG_PATH, mock=1, country_filter=["ETH"])

    # Assert
    temporary_directory.assert_not_called()
    run_country.assert_not_called()
    assert os.environ["DATA_CACHE_DIR"] == str(persistent_cache)
    assert list(persistent_cache.iterdir()) == []
    assert "outside DATA_CACHE_DIR" in caplog.text


def test_mock_run_fails_without_falling_back_when_temporary_storage_is_unavailable(
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
    caplog: pytest.LogCaptureFixture,
) -> None:
    # Arrange
    persistent_cache = tmp_path / "persistent-cache"
    persistent_cache.mkdir()
    monkeypatch.setenv("DATA_CACHE_DIR", str(persistent_cache))
    monkeypatch.setattr(
        run_forecasts_module,
        "TemporaryDirectory",
        MagicMock(side_effect=OSError("disk full")),
    )
    run_country = MagicMock()
    monkeypatch.setattr(run_forecasts_module, "_run_country", run_country)
    monkeypatch.setattr(run_forecasts_module, "ApiClient", MagicMock())

    # Act
    with pytest.raises(OSError, match="disk full"):
        run_forecasts_module.run_forecasts(CONFIG_PATH, mock=0, country_filter=["ETH"])

    # Assert
    run_country.assert_not_called()
    assert os.environ["DATA_CACHE_DIR"] == str(persistent_cache)
    assert list(persistent_cache.iterdir()) == []
    assert "Failed to create mock temporary storage: disk full" in caplog.text
