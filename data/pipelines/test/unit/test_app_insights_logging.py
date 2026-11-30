import logging
from unittest.mock import Mock

import azure.monitor.opentelemetry
import pytest

from pipelines.infra.run_forecasts import configure_app_insights


@pytest.mark.parametrize("connection_string", [None, "test-connection-string"])
def test_app_insights_logging(
    connection_string: str | None,
    monkeypatch: pytest.MonkeyPatch,
    caplog: pytest.LogCaptureFixture,
) -> None:
    # Arrange
    if connection_string is None:
        monkeypatch.delenv("APPLICATIONINSIGHTS_CONNECTION_STRING", raising=False)
    else:
        monkeypatch.setenv("APPLICATIONINSIGHTS_CONNECTION_STRING", connection_string)
    monkeypatch.setenv("OTEL_SERVICE_NAME", "test-service")
    configure_monitor = Mock()
    monkeypatch.setattr(
        azure.monitor.opentelemetry, "configure_azure_monitor", configure_monitor
    )
    noisy_loggers = [
        logging.getLogger("azure.core.pipeline.policies.http_logging_policy"),
        logging.getLogger("azure.monitor.opentelemetry.exporter.export._base"),
        logging.getLogger("azure.monitor.opentelemetry.exporter._quickpulse._manager"),
        logging.getLogger("opentelemetry.sdk._shared_internal"),
    ]
    for name in (
        "azure.core.pipeline.policies.http_logging_policy",
        "azure.monitor.opentelemetry",
        "opentelemetry.sdk._shared_internal",
    ):
        target = logging.getLogger(name)
        monkeypatch.setattr(target, "level", target.level)
        target.setLevel(logging.NOTSET)

    # Act
    with caplog.at_level(logging.INFO):
        configure_app_insights()
        for noisy_logger in noisy_loggers:
            noisy_logger.info("SDK info")
            noisy_logger.warning(f"SDK warning {connection_string}")
        logging.getLogger("pipelines.forecast").info("pipeline info")
        logging.getLogger("azure.other").info("other Azure info")

    # Assert
    assert sum(record.message == "SDK info" for record in caplog.records) == (
        len(noisy_loggers) if connection_string is None else 0
    )
    assert sum(
        record.message == f"SDK warning {connection_string}"
        for record in caplog.records
    ) == len(noisy_loggers)
    assert "pipeline info" in caplog.messages
    assert "other Azure info" in caplog.messages
    if connection_string is None:
        configure_monitor.assert_not_called()
    else:
        configure_monitor.assert_called_once_with(
            connection_string=connection_string, logger_name=""
        )
