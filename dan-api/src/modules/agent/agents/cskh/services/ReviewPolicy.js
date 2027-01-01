'use strict';

const localization = require('@lang');
const {
  CskhReviewSentiment,
  CSKH_REVIEW_SENTIMENTS,
  CskhLookupStatus,
  CskhReviewPolicyConfig,
} = require('@modules/agent/agents/cskh/enums/cskh-review-policy.enum');

const FEEDBACK_ID_REGEX = /(?:feedback|review|phản\s*hồi|phan\s*hoi|đánh\s*giá|danh\s*gia)\s*(?:id\s*[:=]?\s*|#)\s*(\d+)(?![\w-])/iu;
const READ_ACTION_REGEX = /(?:liệt\s*kê|liet\s*ke|báo\s*cáo|bao\s*cao|thống\s*kê|thong\s*ke|tra\s*cứu|tra\s*cuu|kiểm\s*tra|kiem\s*tra|rà\s*soát|ra\s*soat|xem|list|report|lookup)/iu;
const REVIEW_TARGET_REGEX = /(?:đánh\s*giá\s*(?:khách\s*hàng|tiêu\s*cực|1-2\s*sao)|danh\s*gia\s*(?:khach\s*hang|tieu\s*cuc|1-2\s*sao)|phản\s*hồi\s*(?:khách\s*hàng|tiêu\s*cực)|phan\s*hoi\s*(?:khach\s*hang|tieu\s*cuc)|review\s*(?:khách\s*hàng|khach\s*hang|tiêu\s*cực|tieu\s*cuc|xấu|xau|1-2\s*sao)|customer\s*(?:reviews?|feedback)|negative\s*(?:reviews?|feedback))/iu;
const NEGATIVE_FILTER_REGEX = /(?:tiêu\s*cực|tieu\s*cuc|review\s*xấu|review\s*xau|1-2\s*sao|negative)/iu;
const POLICY_TOPIC_REGEX = /(?:voucher|phục\s*hồi|phuc\s*hoi|recovery)/iu;
const SIMULATION_GUARD_REGEX = /(?:giả\s*(?:lập|định)|gia\s*(?:lap|dinh)|mô\s*phỏng|mo\s*phong|hypothetical|simulation|chính\s*sách|chinh\s*sach|policy|không\s*thực\s*thi|khong\s*thuc\s*thi|không\s*(?:truy\s*cập|gọi)\s*(?:db|database)|khong\s*(?:truy\s*cap|goi)\s*(?:db|database))/iu;
const POLICY_CASE_REGEX = /(?:rating\s*[:=]?\s*([1-5])|([1-5])\s*(?:sao|stars?))\s*[,;:\-]?\s*(?:sentiment\s*[:=]?\s*)?(positive|neutral|negative)\b/giu;

function evaluate(rating, sentiment) {
  const score = Number(rating);
  if (
    !Number.isInteger(score)
    || score < CskhReviewPolicyConfig.MIN_RATING
    || score > CskhReviewPolicyConfig.MAX_RATING
    || !CSKH_REVIEW_SENTIMENTS.includes(sentiment)
  ) {
    return null;
  }
  const severe = sentiment === CskhReviewSentiment.NEGATIVE || score <= CskhReviewPolicyConfig.SEVERE_MAX_RATING;
  return {
    severe,
    voucher_amount: severe ? CskhReviewPolicyConfig.VOUCHER_AMOUNT : null,
  };
}

function feedbackId(prompt) {
  return String(prompt || '').match(FEEDBACK_ID_REGEX)?.[1] || null;
}

function reviewReadIntent(prompt) {
  const text = String(prompt || '');
  return Boolean(feedbackId(text)) || (READ_ACTION_REGEX.test(text) && REVIEW_TARGET_REGEX.test(text));
}

function isReviewSummaryIntent(prompt) {
  const text = String(prompt || '').normalize('NFD').replace(/\p{M}/gu, '')
    .toLowerCase().replace(/đ/g, 'd').replace(/\s+/g, ' ');
  if (/\b(khong loc|moi sentiment|all sentiments|unfiltered|without filtering)\b/.test(text)) return true;
  // Remove the negative metric before looking for a separate overall metric.
  const overall = /\b(tong so|diem trung binh|diem tb|tong quan|overall|total|average rating|all customer reviews)\b/;
  const metric = /\b(so|ty le|ti le|phan tram|count|number|percentage) (luong |of )?(danh gia |phan hoi |reviews? |feedback )?(khach hang )?(tieu cuc|negative)\b|\bnegative (review )?count\b/;
  return metric.test(text) && overall.test(text.replace(metric, ''));
}

function isNegativeReviewIntent(prompt) {
  return NEGATIVE_FILTER_REGEX.test(String(prompt || ''));
}

function policyReply(prompt) {
  const text = String(prompt || '');
  // Only intercept explicit policy or simulation requests, never actual voucher issuance or live review reads.
  if (!POLICY_TOPIC_REGEX.test(text) || !SIMULATION_GUARD_REGEX.test(text)) {
    return null;
  }
  const cases = [...text.matchAll(POLICY_CASE_REGEX)];
  const header = localization.t('cskh_review.policy');
  if (!cases.length) return header;
  const rows = cases.map((match, index) => {
    const rating = Number(match[1] || match[2]);
    const sentiment = match[3].toLowerCase();
    const assessment = evaluate(rating, sentiment);
    return localization.t('cskh_review.case_result', {
      index: index + 1,
      rating,
      sentiment,
      result: localization.t(assessment?.severe ? 'cskh_review.severe' : 'cskh_review.normal'),
    });
  });
  return [header, ...rows].join('\n');
}

function projectReview(review) {
  const rawId = String(review?.id ?? review?.feedback_id ?? '');
  const id = /^\d+$/.test(rawId) ? rawId : null;
  const sentiment = CSKH_REVIEW_SENTIMENTS.includes(review?.sentiment) ? review.sentiment : null;
  const score = Number(review?.rating);
  const rating = (
    Number.isInteger(score)
    && score >= CskhReviewPolicyConfig.MIN_RATING
    && score <= CskhReviewPolicyConfig.MAX_RATING
  )
    ? score
    : null;
  const assessment = evaluate(rating, sentiment);
  return {
    id,
    rating,
    sentiment,
    severe: assessment?.severe ?? null,
    voucher_amount: assessment?.voucher_amount ?? null,
  };
}

function sanitizeOperations(payload, args = {}) {
  const source = payload?.data || payload || {};
  const summary = Object.fromEntries(
    CskhReviewPolicyConfig.SUMMARY_NUMERIC_KEYS
      .filter((key) => source.summary?.[key] != null && Number.isFinite(Number(source.summary[key])))
      .map((key) => [key, Number(source.summary[key])])
  );
  const reviews = Array.isArray(source.reviews) ? source.reviews.map(projectReview) : [];

  if (args.feedbackId) {
    const id = String(args.feedbackId);
    const match = reviews.find((review) => review.id === id);
    // The dashboard API may return a paginated/partial slice; never infer absence from an incomplete list.
    const complete = (
      Array.isArray(source.reviews)
      && Number.isInteger(summary.total_reviews)
      && reviews.length === summary.total_reviews
      && reviews.every((review) => review.id !== null)
      && new Set(reviews.map((review) => review.id)).size === reviews.length
    );
    const lookup = match
      ? CskhLookupStatus.FOUND
      : (complete ? CskhLookupStatus.NOT_FOUND : CskhLookupStatus.INCOMPLETE);
    return {
      lookup,
      feedbackId: id,
      reviews: match ? [match] : [],
    };
  }

  const filtered = CSKH_REVIEW_SENTIMENTS.includes(args.sentiment)
    ? reviews.filter((review) => review.sentiment === args.sentiment)
    : reviews;
  return {
    summary,
    reviews: filtered,
    incidents: args.section === 'reviews' ? [] : (source.incidents || []),
  };
}

module.exports = {
  evaluate,
  feedbackId,
  reviewReadIntent,
  isReviewSummaryIntent,
  isNegativeReviewIntent,
  policyReply,
  projectReview,
  sanitizeOperations,
};
