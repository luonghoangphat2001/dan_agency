from enum import Enum


class StockRiskLevel(str, Enum):
    OUT_OF_STOCK = "out_of_stock"
    CRITICAL = "critical"
    WARNING = "warning"
    HEALTHY = "healthy"


class AnomalyDirection(str, Enum):
    SPIKE = "spike"
    DROP = "drop"
    NORMAL = "normal"
