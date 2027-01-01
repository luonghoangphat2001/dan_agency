'use strict';

const CskhReviewSentiment = Object.freeze({
  POSITIVE: 'positive',
  NEUTRAL: 'neutral',
  NEGATIVE: 'negative',
});

const CSKH_REVIEW_SENTIMENTS = Object.freeze([
  CskhReviewSentiment.POSITIVE,
  CskhReviewSentiment.NEUTRAL,
  CskhReviewSentiment.NEGATIVE,
]);

const CskhLookupStatus = Object.freeze({
  FOUND: 'found',
  NOT_FOUND: 'not_found',
  INCOMPLETE: 'incomplete',
});

const CskhReviewPolicyConfig = Object.freeze({
  MIN_RATING: 1,
  MAX_RATING: 5,
  SEVERE_MAX_RATING: 2,
  VOUCHER_AMOUNT: 50000,
  SUMMARY_NUMERIC_KEYS: Object.freeze([
    'total_incidents',
    'open_incidents',
    'total_reviews',
    'avg_rating',
    'negative_reviews',
  ]),
});

module.exports = Object.freeze({
  CskhReviewSentiment,
  CSKH_REVIEW_SENTIMENTS,
  CskhLookupStatus,
  CskhReviewPolicyConfig,
});
