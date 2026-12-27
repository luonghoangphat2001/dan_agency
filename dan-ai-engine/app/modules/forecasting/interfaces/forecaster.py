from abc import ABC, abstractmethod
from app.shared.schemas.common_schema import StandardResponse
from app.modules.forecasting.schemas.forecast_schema import (
    InventoryForecastRequest,
    InventoryForecastData,
    AnomalyCheckRequest,
    AnomalyCheckData,
)


class DemandForecaster(ABC):
    """Abstract OOP interface for demand forecasting and metric anomaly detection."""

    @abstractmethod
    def forecast_inventory(self, payload: InventoryForecastRequest) -> StandardResponse[InventoryForecastData]:
        raise NotImplementedError

    @abstractmethod
    def detect_anomaly(self, payload: AnomalyCheckRequest) -> StandardResponse[AnomalyCheckData]:
        raise NotImplementedError
