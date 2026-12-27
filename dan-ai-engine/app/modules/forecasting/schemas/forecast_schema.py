from typing import List
from pydantic import BaseModel, Field


class InventoryForecastRequest(BaseModel):
    sku: str = Field(..., min_length=1)
    current_stock: int = Field(..., ge=0)
    daily_sales_history: List[float] = Field(..., min_length=2, description="Ordered daily unit sales")
    lead_time_days: int = Field(default=5, ge=1)
    safety_stock: int = Field(default=10, ge=0)
    horizon_days: int = Field(default=7, ge=1, le=90)


class InventoryForecastData(BaseModel):
    sku: str
    current_stock: int
    slope_per_day: float
    predicted_daily_demand: float
    predicted_horizon_demand: float
    days_of_stock_left: float
    recommended_reorder_qty: int
    risk_level: str


class AnomalyCheckRequest(BaseModel):
    metric_name: str = Field(..., min_length=1)
    historical_values: List[float] = Field(..., min_length=3)
    current_value: float
    z_threshold: float = Field(default=2.0, gt=0.0)


class AnomalyCheckData(BaseModel):
    metric_name: str
    current_value: float
    mean: float
    std_dev: float
    z_score: float
    is_anomaly: bool
    direction: str
    pct_change_vs_mean: float
