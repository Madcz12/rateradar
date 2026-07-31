"""Pydantic schemas for the `POST /predict` endpoint.

These schemas mirror the contract expected by the backend `MlService`
(`apps/backend/src/ml/ml.service.ts`): the request carries the enriched
features and the response carries the predicted tariff and ETA. A
`confidence` field is included so the backend wrapper, which reads
`data.confidence`, receives a sane number even though the spec's minimum
contract only requires tariff and ETA.
"""

from pydantic import BaseModel, Field


class PredictRequest(BaseModel):
    """Feature payload accepted by `POST /predict`."""

    distance_km: float = Field(..., ge=0, description="Route distance in kilometers")
    vehicle_type: str = Field(
        ...,
        description="One of: motorcycle, light_truck, heavy_truck",
    )
    hour_of_day: int = Field(..., ge=0, le=23, description="Hour of the day (0-23)")
    day_of_week: int = Field(..., ge=0, le=6, description="Day of the week (0=Monday .. 6=Sunday)")
    month: int = Field(..., ge=1, le=12, description="Month of the year (1-12)")


class PredictResponse(BaseModel):
    """Prediction returned by `POST /predict`."""

    estimated_tariff: float = Field(..., description="Estimated tariff in local currency")
    estimated_eta_minutes: int = Field(..., ge=0, description="Estimated ETA in minutes")
    confidence: float = Field(
        default=1.0,
        ge=0,
        le=1,
        description="Prediction confidence (1.0 for the deterministic synthetic model).",
    )