from fastapi import APIRouter, Depends, status
from app.shared.schemas.common_schema import StandardResponse
from app.modules.forecasting.interfaces.forecaster import DemandForecaster
from app.modules.forecasting.schemas.forecast_schema import (
    InventoryForecastRequest,
    InventoryForecastData,
    AnomalyCheckRequest,
    AnomalyCheckData,
)
from app.modules.forecasting.services.regression_forecast_service import RegressionForecastService

router = APIRouter(prefix="/forecast", tags=["forecasting"])


def get_forecaster() -> DemandForecaster:
    return RegressionForecastService()


@router.post("/inventory", response_model=StandardResponse[InventoryForecastData], status_code=status.HTTP_200_OK)
def forecast_inventory(
    payload: InventoryForecastRequest,
    forecaster: DemandForecaster = Depends(get_forecaster),
):
    return forecaster.forecast_inventory(payload)


@router.post("/anomaly", response_model=StandardResponse[AnomalyCheckData], status_code=status.HTTP_200_OK)
def detect_anomaly(
    payload: AnomalyCheckRequest,
    forecaster: DemandForecaster = Depends(get_forecaster),
):
    return forecaster.detect_anomaly(payload)
