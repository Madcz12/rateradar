"""Model package: data generation, training, and the persisted artifact."""

from src.model.generate_synthetic_data import generate_synthetic_data
from src.model.train_model import train_model

__all__ = ["generate_synthetic_data", "train_model"]