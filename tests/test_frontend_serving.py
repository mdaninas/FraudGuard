import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.frontend import mount_frontend


@pytest.fixture
def static_client(tmp_path):
    root = tmp_path / "dist"
    root.mkdir()
    (root / "index.html").write_text("<html>FraudGuard</html>")
    (root / "robots.txt").write_text("public asset")
    (tmp_path / "secret.txt").write_text("private data")
    (root / ".env").write_text("hidden data")
    app = FastAPI()
    mount_frontend(app, root)
    return TestClient(app)


@pytest.mark.parametrize("path", ["/", "/history?report=12", "/evaluate", "/suspicious"])
def test_spa_routes_load(static_client, path):
    response = static_client.get(path)
    assert response.status_code == 200
    assert "FraudGuard" in response.text


def test_public_asset_loads(static_client):
    assert static_client.get("/robots.txt").text == "public asset"


@pytest.mark.parametrize("path", [
    "/%2e%2e/secret.txt", "/%2e%2e%2fsecret.txt",
    "/%2e%2e%5csecret.txt", "/C:%5csecret.txt", "/.env",
    "/api/does-not-exist", "/missing.js",
])
def test_private_files_and_unknown_routes_return_404(static_client, path):
    response = static_client.get(path)
    assert response.status_code == 404
    assert "private data" not in response.text
    assert "hidden data" not in response.text
