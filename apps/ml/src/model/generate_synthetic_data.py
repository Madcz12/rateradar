"""Synthetic shipping data generator.

Produces ~1000 rows of synthetic Colombian-shaped shipping data used to
train the route-quoting model. The generation logic encodes sensible
per-kilometer rates and speeds per vehicle type so the trained model
learns a realistic mapping rather than pure noise:

- motorbike:  fast (high speed), cheap per km
- light_truck: medium speed, medium per-km rate
- heavy_truck: slow, premium per-km rate

Time-of-day, day-of-week, and month introduce modest traffic/demand
seasonality so the model has features to learn from beyond the vehicle
type and distance.
"""

from __future__ import annotations

import csv
import random
from pathlib import Path

VEHICLE_TYPES = ("motorcycle", "light_truck", "heavy_truck")

# Per-vehicle per-kilometer base rate (in local currency).
PER_KM_RATE = {
    "motorcycle": 1200.0,
    "light_truck": 1800.0,
    "heavy_truck": 2800.0,
}
# Average cruising speed (km/h) per vehicle type, used to derive ETA.
AVG_SPEED_KMH = {
    "motorcycle": 35.0,
    "light_truck": 28.0,
    "heavy_truck": 22.0,
}

OUTPUT_PATH = Path(__file__).resolve().parent / "synthetic_data.csv"
ROWS = 1000
SEED = 42


def _base_tariff(distance_km: float, vehicle_type: str) -> float:
    rate = PER_KM_RATE[vehicle_type]
    # Slight economy-of-scale: longer routes get a marginally lower per-km rate.
    return rate * distance_km * (1.0 - 0.05 * min(distance_km / 100.0, 1.0))


def _base_eta_minutes(distance_km: float, vehicle_type: str) -> float:
    speed = AVG_SPEED_KMH[vehicle_type]
    return (distance_km / speed) * 60.0


def _seasonal_factors(hour: int, day_of_week: int, month: int) -> tuple[float, float]:
    """Return (tariff_multiplier, eta_multiplier) for time-based demand/traffic."""
    # Rush hours (7-9, 17-19) increase ETA and slightly increase tariff.
    rush = 1.0
    if hour in (7, 8, 9, 17, 18, 19):
        rush = 1.4
    # Weekend traffic is lighter but demand slightly higher on Sundays.
    weekend = 0.9 if day_of_week in (5, 6) else 1.0
    eta_multiplier = rush * (0.95 + 0.1 * weekend)
    # Holiday months (Dec, Jun) bump tariff.
    holiday = 1.15 if month in (6, 12) else 1.0
    tariff_multiplier = holiday * (0.97 + 0.06 * weekend)
    return tariff_multiplier, eta_multiplier


def generate_synthetic_data(rows: int = ROWS, seed: int = SEED, out_path: Path = OUTPUT_PATH) -> Path:
    """Generate `rows` rows of synthetic shipment data and write to CSV.

    Returns the path to the written CSV file.
    """
    rng = random.Random(seed)
    out_path.parent.mkdir(parents=True, exist_ok=True)

    with out_path.open("w", newline="", encoding="utf-8") as fh:
        writer = csv.writer(fh)
        writer.writerow(
            [
                "distance_km",
                "vehicle_type",
                "hour_of_day",
                "day_of_week",
                "month",
                "tariff",
                "eta_minutes",
            ]
        )
        for _ in range(rows):
            vehicle_type = rng.choice(VEHICLE_TYPES)
            # Skewed toward short urban routes (1-40 km) with a few long hauls.
            distance_km = round(rng.expovariate(1.0 / 12.0), 2)
            if distance_km > 80:
                distance_km = round(min(distance_km, 300.0), 2)
            hour = rng.randint(0, 23)
            day_of_week = rng.randint(0, 6)
            month = rng.randint(1, 12)

            tariff_mult, eta_mult = _seasonal_factors(hour, day_of_week, month)
            noise_tariff = rng.uniform(0.92, 1.08)
            noise_eta = rng.uniform(0.9, 1.1)

            tariff = round(_base_tariff(distance_km, vehicle_type) * tariff_mult * noise_tariff, 2)
            eta_minutes = round(_base_eta_minutes(distance_km, vehicle_type) * eta_mult * noise_eta)

            writer.writerow(
                [distance_km, vehicle_type, hour, day_of_week, month, tariff, eta_minutes]
            )
    return out_path


if __name__ == "__main__":
    path = generate_synthetic_data()
    print(f"Wrote {ROWS} synthetic rows to {path}")