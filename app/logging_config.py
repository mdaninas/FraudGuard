"""Structured (JSON) logging setup for FraudGuard AI.

Usage:
    from app.logging_config import logger, setup_logging
    setup_logging()              # configure root logger (call once at startup)
    logger.info("event", extra={"request_id": "..."})
"""

import json
import logging
import sys
from datetime import datetime, timezone

# Attributes set by logging.LogRecord that we should NOT treat as user-supplied extras.
_RESERVED_LOG_ATTRS = frozenset(
    {
        "name", "msg", "args", "levelname", "levelno", "pathname", "filename",
        "module", "exc_info", "exc_text", "stack_info", "lineno", "funcName",
        "created", "msecs", "relativeCreated", "thread", "threadName",
        "processName", "process", "message", "taskName",
    }
)


class JsonFormatter(logging.Formatter):
    """Minimal JSON formatter — emits one JSON object per log line."""

    def format(self, record: logging.LogRecord) -> str:
        payload: dict[str, object] = {
            "timestamp": datetime.fromtimestamp(record.created, tz=timezone.utc).isoformat(),
            "level": record.levelname,
            "name": record.name,
            "message": record.getMessage(),
        }
        for key, value in record.__dict__.items():
            if key in _RESERVED_LOG_ATTRS or key.startswith("_"):
                continue
            payload[key] = value
        if record.exc_info:
            payload["exc_info"] = self.formatException(record.exc_info)
        return json.dumps(payload, default=str)


def setup_logging(level: str = "INFO") -> None:
    """Configure the root logger with a single JSON stdout handler.

    Safe to call multiple times — existing handlers are replaced so we don't
    double-emit when reloading (e.g. uvicorn --reload, pytest re-imports).
    """
    handler = logging.StreamHandler(sys.stdout)
    handler.setFormatter(JsonFormatter())

    root = logging.getLogger()
    root.setLevel(level.upper())
    root.handlers = [handler]


logger = logging.getLogger("fraudguard")
