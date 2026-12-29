"""Request-scoped middleware.

- request id + access log: assigns/propagates ``X-Request-ID`` and logs each request.
- security headers for every response.
"""

import re
import time
import uuid

from fastapi import Request

from app.logging_config import logger

_VALID_REQUEST_ID = re.compile(r"[\w.-]{1,64}")

# Hugging Face shows the app inside a frame on huggingface.co.
_CONTENT_SECURITY_POLICY = "; ".join((
    "default-src 'self'",
    "style-src 'self' https://fonts.googleapis.com",
    "font-src https://fonts.gstatic.com",
    "img-src 'self' data:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'self' https://huggingface.co https://*.hf.space",
))
_DOCS_PATHS = ("/docs", "/redoc")  # Swagger and ReDoc load scripts from a CDN.


async def security_headers_middleware(request: Request, call_next):
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    if not request.url.path.startswith(_DOCS_PATHS):
        response.headers["Content-Security-Policy"] = _CONTENT_SECURITY_POLICY
    return response


async def request_id_middleware(request: Request, call_next):
    request_id = request.headers.get("X-Request-ID", "")
    if not _VALID_REQUEST_ID.fullmatch(request_id):
        request_id = str(uuid.uuid4())
    request.state.request_id = request_id

    start = time.perf_counter()
    logger.info(
        "request.start",
        extra={
            "request_id": request_id,
            "method": request.method,
            "path": request.url.path,
        },
    )

    try:
        response = await call_next(request)
    except Exception:
        duration_ms = round((time.perf_counter() - start) * 1000, 2)
        logger.exception(
            "request.error",
            extra={
                "request_id": request_id,
                "method": request.method,
                "path": request.url.path,
                "duration_ms": duration_ms,
            },
        )
        raise

    duration_ms = round((time.perf_counter() - start) * 1000, 2)
    response.headers["X-Request-ID"] = request_id
    logger.info(
        "request.end",
        extra={
            "request_id": request_id,
            "method": request.method,
            "path": request.url.path,
            "status_code": response.status_code,
            "duration_ms": duration_ms,
        },
    )
    return response
