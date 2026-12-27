import json
import math
from collections import Counter, defaultdict
from pathlib import Path
from typing import Dict, List
from app.shared.schemas.common_schema import StandardResponse
from app.modules.rag.services.hybrid_rag_service import tokenize_vi
from app.modules.classification.enums.sentiment_label_enum import ReviewSentiment, SupportPriority
from app.modules.classification.interfaces.text_classifier import TextClassifier
from app.modules.classification.schemas.classification_schema import ReviewClassifyRequest, ReviewClassifyData

CORPUS_PATH = Path(__file__).resolve().parent.parent / "data" / "review_training_corpus.json"
LAPLACE_ALPHA = 1.0


class NaiveBayesReviewClassifier(TextClassifier):
    """
    Multinomial Naive Bayes text classifier with Laplace smoothing (alpha=1.0).
    Trained from externalized Vietnamese E-Commerce review corpus JSON ($0).
    """

    def __init__(self, corpus_path: Path = CORPUS_PATH):
        self._class_doc_counts: Counter = Counter()
        self._class_token_counts: Dict[str, Counter] = defaultdict(Counter)
        self._class_total_tokens: Counter = Counter()
        self._vocab: set = set()
        self._total_docs: int = 0
        self._load_and_fit(corpus_path)

    def _load_and_fit(self, corpus_path: Path) -> None:
        with open(corpus_path, "r", encoding="utf-8") as fh:
            samples: List[Dict[str, str]] = json.load(fh)
        for sample in samples:
            self.fit_sample(sample["label"], sample["text"])

    def fit_sample(self, label: str, text: str) -> None:
        tokens = tokenize_vi(text)
        self._class_doc_counts[label] += 1
        self._total_docs += 1
        for tok in tokens:
            self._class_token_counts[label][tok] += 1
            self._class_total_tokens[label] += 1
            self._vocab.add(tok)

    def classify_review(self, payload: ReviewClassifyRequest) -> StandardResponse[ReviewClassifyData]:
        tokens = tokenize_vi(payload.text)
        vocab_size = max(len(self._vocab), 1)
        log_scores: Dict[str, float] = {}

        for label, doc_count in self._class_doc_counts.items():
            log_prob = math.log(doc_count / max(self._total_docs, 1))
            denom = self._class_total_tokens[label] + LAPLACE_ALPHA * vocab_size
            for tok in tokens:
                count = self._class_token_counts[label].get(tok, 0)
                log_prob += math.log((count + LAPLACE_ALPHA) / denom)

            # Star-rating prior adjustment when explicit rating is provided
            if payload.rating is not None:
                if payload.rating <= 2 and label in (ReviewSentiment.NEGATIVE.value, ReviewSentiment.URGENT_COMPLAINT.value):
                    log_prob += 0.6
                elif payload.rating >= 4 and label == ReviewSentiment.POSITIVE.value:
                    log_prob += 0.6

            log_scores[label] = log_prob

        max_log = max(log_scores.values())
        exp_scores = {k: math.exp(v - max_log) for k, v in log_scores.items()}
        total_exp = sum(exp_scores.values()) or 1.0
        probs = {k: round(v / total_exp, 4) for k, v in exp_scores.items()}

        best_label = max(probs, key=probs.get)
        confidence = probs[best_label]

        if best_label == ReviewSentiment.URGENT_COMPLAINT.value:
            priority = SupportPriority.CRITICAL
        elif best_label == ReviewSentiment.NEGATIVE.value:
            priority = SupportPriority.HIGH
        else:
            priority = SupportPriority.NORMAL

        data = ReviewClassifyData(
            label=best_label,
            confidence=confidence,
            support_priority=priority.value,
            probabilities=probs,
        )
        return StandardResponse.success(data=data, message="Review classified via Multinomial Naive Bayes.")
