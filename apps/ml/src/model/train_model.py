"""Train a multi-output RandomForestRegressor for tariff + ETA.

Pipeline:
  1. Load `synthetic_data.csv`.
  2. One-hot encode `vehicle_type`.
  3. Train a single `RandomForestRegressor` whose target is the
     2-dim array `[tariff, eta_minutes]` (multi-output regression).
  4. Persist the fitted column transformer + model into `model.pkl`
     via joblib so the serving endpoint can reproduce the exact
     preprocessing.
  5. Print basic R^2 evaluation metrics on a held-out test split.

The persisted object is a dict: `{"pipeline": Pipeline, "features": [...]}`
so the endpoint can transform incoming `PredictRequest` features with
the same column ordering used at training time.
"""

from __future__ import annotations

import joblib
import pandas as pd
from pathlib import Path
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import RandomForestRegressor
from sklearn.metrics import r2_score
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder

from src.model.generate_synthetic_data import OUTPUT_PATH

MODEL_PATH = Path(__file__).resolve().parent / "model.pkl"
RANDOM_STATE = 42

FEATURE_COLUMNS = ["distance_km", "vehicle_type", "hour_of_day", "day_of_week", "month"]
TARGET_COLUMNS = ["tariff", "eta_minutes"]


def train_model(csv_path: Path = OUTPUT_PATH, out_path: Path = MODEL_PATH) -> Path:
    """Train and persist the model. Returns the path to the saved artifact."""
    if not csv_path.exists():
        raise FileNotFoundError(
            f"Synthetic data not found at {csv_path}. "
            "Run `python -m src.model.generate_synthetic_data` first."
        )

    df = pd.read_csv(csv_path)
    X = df[FEATURE_COLUMNS]
    y = df[TARGET_COLUMNS]

    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, random_state=RANDOM_STATE
    )

    preprocessor = ColumnTransformer(
        transformers=[
            (
                "vehicle",
                OneHotEncoder(
                    categories=[["motorcycle", "light_truck", "heavy_truck"]],
                    handle_unknown="ignore",
                    sparse_output=False,
                ),
                ["vehicle_type"],
            ),
        ],
        remainder="passthrough",
    )

    pipeline = Pipeline(
        steps=[
            ("preprocessor", preprocessor),
            (
                "regressor",
                RandomForestRegressor(
                    n_estimators=100,
                    random_state=RANDOM_STATE,
                    n_jobs=-1,
                ),
            ),
        ]
    )

    pipeline.fit(X_train, y_train)

    # Evaluation metrics on the held-out split.
    y_pred = pipeline.predict(X_test)
    r2_tariff = r2_score(y_test["tariff"], y_pred[:, 0])
    r2_eta = r2_score(y_test["eta_minutes"], y_pred[:, 1])
    print(f"R^2 (tariff):     {r2_tariff:.4f}")
    print(f"R^2 (eta_minutes): {r2_eta:.4f}")

    out_path.parent.mkdir(parents=True, exist_ok=True)
    joblib.dump(
        {"pipeline": pipeline, "features": FEATURE_COLUMNS, "targets": TARGET_COLUMNS},
        out_path,
    )
    print(f"Saved model to {out_path}")
    return out_path


if __name__ == "__main__":
    from src.model.generate_synthetic_data import generate_synthetic_data

    if not OUTPUT_PATH.exists():
        generate_synthetic_data()
    train_model()