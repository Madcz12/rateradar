"""Tests for the RateRadar ML service."""

from collections.abc import Iterator

import pytest
from fastapi.testclient import TestClient

from src.main import app


@pytest.fixture(scope="module")
def client() -> Iterator[TestClient]:
    with TestClient(app) as c:
        yield c


def test_health_endpoint_returns_ok(client: TestClient) -> None:
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_predict_returns_valid_structure(client: TestClient) -> None:
    payload = {
        "distance_km": 4.2,
        "vehicle_type": "motorcycle",
        "hour_of_day": 14,
        "day_of_week": 2,
        "month": 7,
    }
    response = client.post("/predict", json=payload)
    assert response.status_code == 200, response.text
    body = response.json()
    assert isinstance(body["estimated_tariff"], float)
    assert isinstance(body["estimated_eta_minutes"], int)
    assert body["estimated_tariff"] > 0
    assert body["estimated_eta_minutes"] >= 0


def test_predict_one_hot_handles_known_vehicle_types(client: TestClient) -> None:
    for vehicle in ("motorcycle", "light_truck", "heavy_truck"):
        response = client.post(
            "/predict",
            json={
                "distance_km": 15.0,
                "vehicle_type": vehicle,
                "hour_of_day": 8,
                "day_of_week": 1,
                "month": 3,
            },
        )
        assert response.status_code == 200, response.text
        body = response.json()
        assert body["estimated_tariff"] > 0


def test_predict_rejects_missing_field_with_422(client: TestClient) -> None:
    response = client.post(
        "/predict",
        json={
            "distance_km": 4.2,
            "vehicle_type": "motorcycle",
            "day_of_week": 2,
            "month": 7,
        },
    )
    assert response.status_code == 422


def test_predict_rejects_out_of_range_hour_with_422(client: TestClient) -> None:
    response = client.post(
        "/predict",
        json={
            "distance_km": 4.2,
            "vehicle_type": "motorcycle",
            "hour_of_day": 25,
            "day_of_week": 2,
            "month": 7,
        },
    )
    assert response.status_code == 422


def test_predict_returns_503_when_model_not_loaded(client: TestClient) -> None:
    import src.main as main_module

    saved = main_module._model_bundle
    main_module._model_bundle = None
    try:
        response = client.post(
            "/predict",
            json={
                "distance_km": 4.2,
                "vehicle_type": "motorcycle",
                "hour_of_day": 14,
                "day_of_week": 2,
                "month": 7,
            },
        )
        assert response.status_code == 503
    finally:
        main_module._model_bundle = saved


def test_heavy_truck_tariff_higher_than_motorcycle(client: TestClient) -> None:
    payload = {
        "distance_km": 10.0,
        "hour_of_day": 12,
        "day_of_week": 3,
        "month": 5,
    }
    moto = client.post("/predict", json={"vehicle_type": "motorcycle", **payload}).json()
    truck = client.post("/predict", json={"vehicle_type": "heavy_truck", **payload}).json()
    assert truck["estimated_tariff"] > moto["estimated_tariff"]