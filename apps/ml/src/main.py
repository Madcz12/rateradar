"""RateRadar ML service — FastAPI application entrypoint.

Exposes a `POST /predict` endpoint backed by a persisted
`RandomForestRegressor` (see `src/model/train_model.py`). The model is
loaded once at startup via a lifespan handler; if the artifact is
missing the service still boots but `/predict` returns HTTP 503 until a
model becomes available.
"""

from __future__ import annotations

import logging
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Any

import joblib
import pandas as pd
from fastapi import FastAPI, HTTPException

from src.models.prediction import PredictRequest, PredictResponse

logger = logging.getLogger("rateradar-ml")

MODEL_PATH = Path(__file__).resolve().parent / "model" / "model.pkl"

# module-level state populated by the lifespan handler.
_model_bundle: dict[str, Any] | None = None


def _load_model_bundle() -> dict[str, Any] | None:
    """Load the persisted model bundle from disk, if present."""
    if not MODEL_PATH.exists():
        logger.warning("Model artifact not found at %s — /predict will return 503", MODEL_PATH)
        return None
    try:
        bundle = joblib.load(MODEL_PATH)
    except Exception as exc:  # noqa: BLE001 — log and degrade rather than crash startup
        logger.error("Failed to load model artifact: %s", exc)
        return None
    logger.info("Model loaded from %s", MODEL_PATH)
    return bundle


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Load the trained model on startup; release it on shutdown."""
    global _model_bundle  # noqa: PLW0603 — single-slot startup state
    _model_bundle = _load_model_bundle()
    yield
    _model_bundle = None


app = FastAPI(title="RateRadar ML", lifespan=lifespan)


@app.get("/health")
def health() -> dict[str, str]:
    """Liveness probe for the ML service."""
    return {"status": "ok"}


@app.post("/predict", response_model=PredictResponse)
def predict(request: PredictRequest) -> PredictResponse:
    """Predict tariff and ETA from route + vehicle features."""
    if _model_bundle is None:
        raise HTTPException(
            status_code=503,
            detail="ML model not loaded. Train it via `python -m src.model.train_model` first.",
        )

    features = _model_bundle["features"]
    input_df = pd.DataFrame(
        [
            {
                "distance_km": request.distance_km,
                "vehicle_type": request.vehicle_type,
                "hour_of_day": request.hour_of_day,
                "day_of_week": request.day_of_week,
                "month": request.month,
            }
        ],
        columns=features,
    )

    try:
        prediction = _model_bundle["pipeline"].predict(input_df)[0]
    except Exception as exc:  # noqa: BLE001
        raise HTTPException(status_code=500, detail=f"Prediction failed: {exc}") from exc

    estimated_tariff = float(prediction[0])
    estimated_eta_minutes = int(round(float(prediction[1])))
    return PredictResponse(
        estimated_tariff=estimated_tariff,
        estimated_eta_minutes=max(estimated_eta_minutes, 0),
    )