'use strict';

const axios = require('axios');

/**
 * Client communicating with dan-ai-engine (Python FastAPI Microservice - Port 8000).
 * Handles Hybrid RAG ingestion, Vector Querying, and LangGraph Multi-Agent Orchestration.
 */
class AIEngineClient {
  #client;

  /**
   * @param {string} [baseUrl]
   */
  constructor(baseUrl = process.env.AI_ENGINE_URL || 'http://127.0.0.1:8000') {
    this.#client = axios.create({
      baseURL: baseUrl,
      timeout: 30000,
      headers: { 'Content-Type': 'application/json' }
    });
  }

  /**
   * Check if Python AI Engine microservice is responsive.
   * @returns {Promise<boolean>}
   */
  async isHealthy() {
    try {
      const response = await this.#client.get('/health');
      return response.status === 200 && response.data?.status === 'ok';
    } catch (_) {
      return false;
    }
  }

  /**
   * Ingest text/document vector into Qdrant Vector DB via dan-ai-engine.
   * @param {{ documentId: string, content: string, metadata?: object }} payload
   */
  async ingestDocument(payload) {
    const { data } = await this.#client.post('/api/v1/rag/ingest', payload);
    return data;
  }

  /**
   * Query Hybrid RAG (Dense + Sparse BM25 + Re-ranker).
   * @param {{ query: string, topK?: number, category?: string }} payload
   */
  async queryHybridRAG(payload) {
    const { data } = await this.#client.post('/api/v1/rag/query', payload);
    return data;
  }

  /**
   * Trigger LangGraph Multi-Agent Orchestrator.
   * @param {{ prompt: string, userId: string, executiveRole?: string }} payload
   */
  async orchestrateAgent(payload) {
    const { data } = await this.#client.post('/api/v1/agent/orchestrate', {
      prompt: payload.prompt,
      user_id: payload.userId,
      executive_role: payload.executiveRole,
    });
    return data.data;
  }

  /**
   * Forecast SKU Days-of-Stock & reorder quantity via OLS Linear Regression.
   * @param {{ sku: string, currentStock: number, dailySalesHistory: number[], leadTimeDays?: number, safetyStock?: number, horizonDays?: number }} payload
   */
  async forecastInventory(payload) {
    const { data } = await this.#client.post('/api/v1/forecast/inventory', {
      sku: payload.sku,
      current_stock: payload.currentStock,
      daily_sales_history: payload.dailySalesHistory,
      lead_time_days: payload.leadTimeDays ?? 5,
      safety_stock: payload.safetyStock ?? 10,
      horizon_days: payload.horizonDays ?? 7,
    });
    return data.data;
  }

  /**
   * Detect metric spike/drop via Z-Score anomaly detection.
   * @param {{ metricName: string, historicalValues: number[], currentValue: number, zThreshold?: number }} payload
   */
  async detectAnomaly(payload) {
    const { data } = await this.#client.post('/api/v1/forecast/anomaly', {
      metric_name: payload.metricName,
      historical_values: payload.historicalValues,
      current_value: payload.currentValue,
      z_threshold: payload.zThreshold ?? 2.0,
    });
    return data.data;
  }

  /**
   * Classify Vietnamese customer review sentiment & support priority via Multinomial Naive Bayes.
   * @param {{ text: string, rating?: number }} payload
   */
  async classifyReview(payload) {
    const { data } = await this.#client.post('/api/v1/classify/review', payload);
    return data.data;
  }

  /**
   * Segment SKUs via K-Means clustering (star_performer / steady_mover / slow_or_dead_stock).
   * @param {{ items: Array<{ sku: string, price: number, stock: number, monthly_sales: number }>, k?: number }} payload
   */
  async clusterSkus(payload) {
    const { data } = await this.#client.post('/api/v1/optimize/cluster-skus', payload);
    return data.data;
  }

  /**
   * Record CEO feedback reward (0..1) into UCB1 Multi-Armed Bandit and return updated strategy rankings.
   * @param {{ armId: string, reward: number }} payload
   */
  async recordBanditFeedback(payload) {
    const { data } = await this.#client.post('/api/v1/optimize/bandit/feedback', {
      arm_id: payload.armId,
      reward: payload.reward,
    });
    return data.data;
  }

  /**
   * Fetch current UCB1 strategy rankings.
   */
  async rankBanditArms() {
    const { data } = await this.#client.get('/api/v1/optimize/bandit/rank');
    return data.data;
  }
}

const defaultClient = new AIEngineClient();
module.exports = defaultClient;
module.exports.AIEngineClient = AIEngineClient;

