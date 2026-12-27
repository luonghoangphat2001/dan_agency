import asyncio
from app.main import app
from app.modules.rag.services.hybrid_rag_service import HybridRAGService
from app.modules.rag.schemas.rag_schema import DocumentIngestRequest, HybridSearchQueryRequest
from app.modules.forecasting.services.regression_forecast_service import RegressionForecastService
from app.modules.forecasting.schemas.forecast_schema import InventoryForecastRequest, AnomalyCheckRequest
from app.modules.classification.services.naive_bayes_classifier import NaiveBayesReviewClassifier
from app.modules.classification.schemas.classification_schema import ReviewClassifyRequest
from app.modules.optimization.services.kmeans_clustering_service import KMeansClusteringService
from app.modules.optimization.services.ucb1_bandit_service import UCB1BanditService
from app.modules.optimization.schemas.optimization_schema import SkuClusterRequest, SkuFeatureItem, BanditFeedbackRequest


def test_openapi_mounts_all_ai_algorithm_routes():
    paths = set(app.openapi()["paths"].keys())
    expected = {
        "/health",
        "/api/v1/rag/ingest",
        "/api/v1/rag/query",
        "/api/v1/agent/orchestrate",
        "/api/v1/forecast/inventory",
        "/api/v1/forecast/anomaly",
        "/api/v1/classify/review",
        "/api/v1/optimize/cluster-skus",
        "/api/v1/optimize/bandit/feedback",
        "/api/v1/optimize/bandit/rank",
    }
    assert expected.issubset(paths)


def test_hybrid_rag_bm25_cosine_rrf_real_retrieval():
    rag = HybridRAGService()
    asyncio.run(rag.ingest_document(DocumentIngestRequest(
        document_id="sop_logistics",
        content="Quy trình nhập hàng tồn kho thấp dưới 10 sản phẩm cần tạo PO gấp cho FB-LOW01 Rượu Vang Đỏ Chile.",
        metadata={"category": "logistics"},
    )))
    asyncio.run(rag.ingest_document(DocumentIngestRequest(
        document_id="sop_cfo",
        content="Đề xuất chi ngân sách sửa điều hòa phòng Server 25 triệu cần CEO duyệt khẩn.",
        metadata={"category": "cfo"},
    )))
    res = asyncio.run(rag.query_hybrid_rag(HybridSearchQueryRequest(query="nhap hang ton kho thap FB-LOW01", top_k=2)))
    assert len(res.data.results) >= 1
    assert res.data.results[0].metadata["document_id"] == "sop_logistics"
    assert res.data.results[0].metadata["bm25_score"] > 0
    assert res.data.results[0].metadata["cosine_score"] > 0


def test_regression_forecast_and_zscore_anomaly():
    forecaster = RegressionForecastService()
    inv = forecaster.forecast_inventory(InventoryForecastRequest(
        sku="FB-LOW01",
        current_stock=4,
        daily_sales_history=[2, 3, 4, 5, 6],
        lead_time_days=5,
        safety_stock=10,
        horizon_days=7,
    ))
    assert inv.data.risk_level == "critical"
    assert inv.data.days_of_stock_left < 2.0
    assert inv.data.recommended_reorder_qty > 50

    anom = forecaster.detect_anomaly(AnomalyCheckRequest(
        metric_name="daily_revenue",
        historical_values=[2000000, 2100000, 1950000, 2050000, 2000000],
        current_value=8375000,
    ))
    assert anom.data.is_anomaly is True
    assert anom.data.direction == "spike"
    assert anom.data.z_score > 10.0


def test_naive_bayes_vietnamese_review_classifier():
    clf = NaiveBayesReviewClassifier()
    urgent = clf.classify_review(ReviewClassifyRequest(
        text="Hàng bị vỡ nát chảy nước yêu cầu hoàn tiền gấp lập tức",
        rating=1,
    ))
    assert urgent.data.label == "urgent_complaint"
    assert urgent.data.support_priority == "critical"

    pos = clf.classify_review(ReviewClassifyRequest(
        text="Giao hàng siêu nhanh đóng gói cẩn thận bia ngon tuyệt vời 5 sao",
        rating=5,
    ))
    assert pos.data.label == "positive"
    assert pos.data.support_priority == "normal"


def test_kmeans_clustering_and_ucb1_bandit():
    clusterer = KMeansClusteringService()
    res = clusterer.cluster_skus(SkuClusterRequest(
        k=3,
        items=[
            SkuFeatureItem(sku="FB-GDRWN", price=75000, stock=158, monthly_sales=420),
            SkuFeatureItem(sku="FB-VEAHW", price=55000, stock=67, monthly_sales=380),
            SkuFeatureItem(sku="FB-UNAOI", price=185000, stock=60, monthly_sales=120),
            SkuFeatureItem(sku="FB-DPWRB", price=5500000, stock=161, monthly_sales=5),
        ],
    ))
    seg_by_sku = {a.sku: a.segment_label for a in res.data.assignments}
    assert seg_by_sku["FB-GDRWN"] == "star_performer"
    assert seg_by_sku["FB-DPWRB"] == "slow_or_dead_stock"

    bandit = UCB1BanditService()
    for _ in range(5):
        bandit.record_feedback(BanditFeedbackRequest(arm_id="sop_inventory_v2", reward=1.0))
    for _ in range(5):
        bandit.record_feedback(BanditFeedbackRequest(arm_id="sop_inventory_v1", reward=0.2))
    ranked = bandit.rank_arms()
    assert ranked.data.arms[0].arm_id == "sop_inventory_v2"
    assert ranked.data.arms[0].mean_reward == 1.0
