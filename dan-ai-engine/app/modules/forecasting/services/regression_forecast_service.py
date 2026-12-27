import math
from typing import List, Tuple
from app.shared.schemas.common_schema import StandardResponse
from app.modules.forecasting.enums.risk_alert_enum import StockRiskLevel, AnomalyDirection
from app.modules.forecasting.interfaces.forecaster import DemandForecaster
from app.modules.forecasting.schemas.forecast_schema import (
    InventoryForecastRequest,
    InventoryForecastData,
    AnomalyCheckRequest,
    AnomalyCheckData,
)


class RegressionForecastService(DemandForecaster):
    """
    Pure-Python Ordinary Least Squares (OLS) Linear Regression + Z-Score Anomaly Detector.
    Provides deterministic Days-of-Stock, reorder quantity, and revenue anomaly alerts ($0).
    """

    def forecast_inventory(self, payload: InventoryForecastRequest) -> StandardResponse[InventoryForecastData]:
        slope, intercept = self._fit_linear_regression(payload.daily_sales_history)
        n = len(payload.daily_sales_history)

        future_preds = [max(0.0, slope * (n + i) + intercept) for i in range(payload.horizon_days)]
        predicted_horizon_demand = sum(future_preds)
        avg_daily_demand = predicted_horizon_demand / payload.horizon_days

        if payload.current_stock <= 0:
            days_left = 0.0
            risk = StockRiskLevel.OUT_OF_STOCK
        elif avg_daily_demand <= 1e-6:
            days_left = 999.0
            risk = StockRiskLevel.HEALTHY
        else:
            days_left = payload.current_stock / avg_daily_demand
            if days_left <= payload.lead_time_days:
                risk = StockRiskLevel.CRITICAL
            elif days_left <= payload.lead_time_days * 2:
                risk = StockRiskLevel.WARNING
            else:
                risk = StockRiskLevel.HEALTHY

        target_stock = math.ceil(avg_daily_demand * (payload.lead_time_days + payload.horizon_days)) + payload.safety_stock
        recommended_reorder = max(0, target_stock - payload.current_stock)

        data = InventoryForecastData(
            sku=payload.sku,
            current_stock=payload.current_stock,
            slope_per_day=round(slope, 4),
            predicted_daily_demand=round(avg_daily_demand, 2),
            predicted_horizon_demand=round(predicted_horizon_demand, 2),
            days_of_stock_left=round(days_left, 2),
            recommended_reorder_qty=recommended_reorder,
            risk_level=risk.value,
        )
        return StandardResponse.success(data=data, message="Inventory demand forecast computed.")

    def detect_anomaly(self, payload: AnomalyCheckRequest) -> StandardResponse[AnomalyCheckData]:
        vals = payload.historical_values
        mean = sum(vals) / len(vals)
        variance = sum((v - mean) ** 2 for v in vals) / len(vals)
        std_dev = math.sqrt(variance)

        if std_dev <= 1e-9:
            z_score = 0.0 if abs(payload.current_value - mean) <= 1e-9 else (10.0 if payload.current_value > mean else -10.0)
        else:
            z_score = (payload.current_value - mean) / std_dev

        is_anomaly = abs(z_score) >= payload.z_threshold
        if not is_anomaly:
            direction = AnomalyDirection.NORMAL
        elif z_score > 0:
            direction = AnomalyDirection.SPIKE
        else:
            direction = AnomalyDirection.DROP

        pct_change = ((payload.current_value - mean) / mean * 100.0) if abs(mean) > 1e-9 else 0.0

        data = AnomalyCheckData(
            metric_name=payload.metric_name,
            current_value=payload.current_value,
            mean=round(mean, 2),
            std_dev=round(std_dev, 2),
            z_score=round(z_score, 3),
            is_anomaly=is_anomaly,
            direction=direction.value,
            pct_change_vs_mean=round(pct_change, 2),
        )
        return StandardResponse.success(data=data, message="Z-Score anomaly check completed.")

    def _fit_linear_regression(self, ys: List[float]) -> Tuple[float, float]:
        n = len(ys)
        xs = list(range(n))
        mean_x = sum(xs) / n
        mean_y = sum(ys) / n
        denom = sum((x - mean_x) ** 2 for x in xs)
        if denom <= 1e-9:
            return 0.0, mean_y
        slope = sum((x - mean_x) * (y - mean_y) for x, y in zip(xs, ys)) / denom
        intercept = mean_y - slope * mean_x
        return slope, intercept
