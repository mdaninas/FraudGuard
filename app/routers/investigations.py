from fastapi import APIRouter, Query

from app.schemas.response_schema import InvestigationLogItem
from app.tools.sql_tool import get_recent_investigations

router = APIRouter(tags=["investigation"])


@router.get("/investigations", response_model=list[InvestigationLogItem])
def list_investigations(limit: int = Query(20, ge=1, le=200)) -> list[dict]:
    return get_recent_investigations(limit=limit)
