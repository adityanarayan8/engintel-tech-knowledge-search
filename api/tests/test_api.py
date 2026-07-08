import math

import pytest
from fastapi.testclient import TestClient

from app.main import app

@pytest.fixture(scope="module")
def client():
    with TestClient(app) as c:
        yield c

def test_health(client):
    r = client.get("/health")
    assert r.status_code == 200
    body = r.json()
    assert body["status"] == "ok"
    assert body["dimensions"] == 384
    assert "MiniLM" in body["model"]

def test_root_reports_the_service(client):
    r = client.get("/")
    assert r.status_code == 200
    body = r.json()
    assert body["service"] == "engintel-embeddings"
    assert body["dimensions"] == 384


def test_root_answers_before_the_model_loads(client):
    from app import main

    model = main.state.pop("model")
    dims = main.state.pop("dims")
    try:
        r = client.get("/")
        assert r.status_code == 200
        assert r.json()["dimensions"] is None
    finally:
        main.state["model"] = model
        main.state["dims"] = dims


def test_liveness_does_not_depend_on_the_model(client):
    r = client.get("/health/live")
    assert r.status_code == 200
    assert r.json() == {"status": "ok"}

def test_readiness_reports_the_model(client):
    r = client.get("/health/ready")
    assert r.status_code == 200
    assert r.json()["dimensions"] == 384

def test_liveness_stays_up_when_the_model_is_missing(client):
    """A pod whose model failed to load must fail readiness, not liveness."""
    from app import main

    model = main.state.pop("model")
    try:
        assert client.get("/health/live").status_code == 200
        assert client.get("/health/ready").status_code == 503
    finally:
        main.state["model"] = model

def test_embed_shape(client):
    r = client.post("/embed", json={"text": "fatigue cracks around bolt holes"})
    assert r.status_code == 200
    body = r.json()
    assert body["dimensions"] == 384
    assert len(body["embedding"]) == 384
    norm = math.sqrt(sum(x * x for x in body["embedding"]))
    assert norm == pytest.approx(1.0, abs=1e-3)

def test_embed_deterministic(client):
    a = client.post("/embed", json={"text": "surface finish effect on fatigue life"}).json()
    b = client.post("/embed", json={"text": "surface finish effect on fatigue life"}).json()
    assert a["embedding"] == b["embedding"]

def test_related_text_scores_higher_than_unrelated(client):
    q = client.post("/embed", json={"text": "what causes fatigue cracks near bolt holes"}).json()["embedding"]
    near = client.post("/embed", json={"text": "crack initiation at fastener holes under cyclic loading"}).json()["embedding"]
    far = client.post("/embed", json={"text": "orbital mechanics of comets around the sun"}).json()["embedding"]
    dot = lambda x, y: sum(a * b for a, b in zip(x, y))
    assert dot(q, near) > dot(q, far)

def test_batch(client):
    r = client.post("/embed/batch", json={"texts": ["weld residual stress", "gear tooth bending"]})
    assert r.status_code == 200
    body = r.json()
    assert body["count"] == 2
    assert body["dimensions"] == 384
    assert all(len(v) == 384 for v in body["embeddings"])

def test_rejects_empty_text(client):
    assert client.post("/embed", json={"text": ""}).status_code == 422
    assert client.post("/embed", json={"text": "   "}).status_code == 422

def test_rejects_bad_payloads(client):
    assert client.post("/embed", json={}).status_code == 422
    assert client.post("/embed/batch", json={"texts": []}).status_code == 422
    assert client.post("/embed/batch", json={"texts": ["ok", " "]}).status_code == 422

def test_rejects_oversized_text(client):
    assert client.post("/embed", json={"text": "x" * 8001}).status_code == 422
