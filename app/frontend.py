"""Serve the built UI without exposing files outside its public directory."""

from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles


def mount_frontend(app: FastAPI, directory: Path) -> None:
    root = directory.resolve()
    if not (root / "index.html").is_file():
        return
    if (root / "assets").is_dir():
        app.mount("/assets", StaticFiles(directory=root / "assets"), name="assets")

    @app.get("/{full_path:path}", include_in_schema=False)
    def serve_spa(full_path: str) -> FileResponse:
        # Reject Windows separators, absolute paths, hidden files and traversal
        # before resolving. The containment check also covers symlink targets.
        path = Path(full_path)
        if (
            "\\" in full_path
            or ":" in full_path
            or path.is_absolute()
            or any(part.startswith(".") for part in path.parts)
        ):
            raise HTTPException(status_code=404, detail="Not found")
        try:
            candidate = (root / path).resolve()
            if not candidate.is_relative_to(root):
                raise HTTPException(status_code=404, detail="Not found")
            if candidate.is_file():
                return FileResponse(candidate)
        except (OSError, ValueError):
            raise HTTPException(status_code=404, detail="Not found") from None
        if full_path.strip("/") in {"", "investigate", "history", "evaluate", "suspicious"}:
            return FileResponse(root / "index.html")
        raise HTTPException(status_code=404, detail="Not found")
