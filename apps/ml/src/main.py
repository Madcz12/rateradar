"""RateRadar ML service — FastAPI application entrypoint."""

from fastapi import FastAPI

app = FastAPI(title="RateRadar ML")


@app.get("/health")
def health() -> dict[str, str]:
    """Liveness probe for the ML service."""
    return {"status": "ok"}