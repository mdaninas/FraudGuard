from fastapi import APIRouter, HTTPException, Path, Query

from app.schemas.response_schema import InvestigationLogItem
from app.tools.sql_tool import get_investigation_by_id, get_recent_investigations

MAX_SQLITE_ID = 2**63 - 1

router = APIRouter(tags=["investigation"])


@router.get("/investigations", response_model=list[InvestigationLogItem])
def list_investigations(limit: int = Query(20, ge=1, le=200)) -> list[dict]:
    return get_recent_investigations(limit=limit)


@router.get("/investigations/{investigation_id}", response_model=InvestigationLogItem)
def get_investigation(investigation_id: int = Path(ge=1)) -> dict:
    report = get_investigation_by_id(investigation_id) if investigation_id <= MAX_SQLITE_ID else None
    if report is None:
        raise HTTPException(status_code=404, detail="Investigation not found")
    return report
