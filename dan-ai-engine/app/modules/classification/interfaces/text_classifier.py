from abc import ABC, abstractmethod
from app.shared.schemas.common_schema import StandardResponse
from app.modules.classification.schemas.classification_schema import ReviewClassifyRequest, ReviewClassifyData


class TextClassifier(ABC):
    """Abstract OOP interface for supervised text classification engines."""

    @abstractmethod
    def classify_review(self, payload: ReviewClassifyRequest) -> StandardResponse[ReviewClassifyData]:
        raise NotImplementedError
