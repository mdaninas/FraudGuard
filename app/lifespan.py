from contextlib import asynccontextmanager
import logging

from fastapi import FastAPI

logger = logging.getLogger("fraudguard")


@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("FraudGuard starting up")
    yield
    logger.info("FraudGuard shutting down")
    # FastAPI's lifespan automatically drains in-flight requests
    # before yielding control back here.
