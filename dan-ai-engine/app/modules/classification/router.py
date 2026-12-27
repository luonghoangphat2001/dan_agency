from fastapi import APIRouter, Depends, status
from app.shared.schemas.common_schema import StandardResponse
from app.modules.classification.interfaces.text_classifier import TextClassifier
from app.modules.classification.schemas.classification_schema import ReviewClassifyRequest, ReviewClassifyData
from app.modules.classification.services.naive_bayes_classifier import NaiveBayesReviewClassifier

router = APIRouter(prefix="/classify", tags=["classification"])
_classifier_instance = NaiveBayesReviewClassifier()


def get_classifier() -> TextClassifier:
    return _classifier_instance


@router.post("/review", response_model=StandardResponse[ReviewClassifyData], status_code=status.HTTP_200_OK)
def classify_review(
    payload: ReviewClassifyRequest,
    classifier: TextClassifier = Depends(get_classifier),
):
    return classifier.classify_review(payload)
