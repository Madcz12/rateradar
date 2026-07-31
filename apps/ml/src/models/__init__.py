"""Pydantic request/response schemas for the ML prediction endpoint."""

from src.models.prediction import PredictRequest, PredictResponse

__all__ = ["PredictRequest", "PredictResponse"]