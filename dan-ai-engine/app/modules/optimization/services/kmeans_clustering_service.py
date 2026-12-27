import math
from typing import Dict, List, Tuple
from app.shared.schemas.common_schema import StandardResponse
from app.modules.optimization.interfaces.optimizer import SegmentClusterer
from app.modules.optimization.schemas.optimization_schema import (
    SkuClusterRequest,
    SkuClusterData,
    SkuClusterAssignment,
)

MAX_ITERATIONS = 50


class KMeansClusteringService(SegmentClusterer):
    """
    Deterministic K-Means clustering with z-score feature standardization
    and farthest-point (K-Means++ style) initialization ($0, pure Python).
    """

    def cluster_skus(self, payload: SkuClusterRequest) -> StandardResponse[SkuClusterData]:
        items = payload.items
        k = min(payload.k, len(items))
        raw_vectors = [[float(i.price), float(i.stock), float(i.monthly_sales)] for i in items]
        norm_vectors, means, stds = self._standardize(raw_vectors)

        centroids = self._init_centroids_farthest(norm_vectors, k)
        assignments = [0] * len(items)
        iterations = 0

        for it in range(1, MAX_ITERATIONS + 1):
            iterations = it
            changed = False
            for idx, vec in enumerate(norm_vectors):
                nearest = min(range(k), key=lambda c: self._sq_dist(vec, centroids[c]))
                if assignments[idx] != nearest:
                    assignments[idx] = nearest
                    changed = True

            new_centroids: List[List[float]] = []
            for c in range(k):
                members = [norm_vectors[i] for i, a in enumerate(assignments) if a == c]
                if not members:
                    new_centroids.append(centroids[c])
                else:
                    dims = len(norm_vectors[0])
                    new_centroids.append([sum(m[d] for m in members) / len(members) for d in range(dims)])
            centroids = new_centroids
            if not changed:
                break

        # Denormalize centroids & assign intuitive business segment labels by monthly_sales centroid
        denorm_centroids: List[Dict[str, float]] = []
        for c in centroids:
            denorm_centroids.append({
                "price": round(c[0] * stds[0] + means[0], 2),
                "stock": round(c[1] * stds[1] + means[1], 2),
                "monthly_sales": round(c[2] * stds[2] + means[2], 2),
            })

        ranked_clusters = sorted(range(k), key=lambda cid: denorm_centroids[cid]["monthly_sales"], reverse=True)
        label_map: Dict[int, str] = {}
        for rank, cid in enumerate(ranked_clusters):
            if rank == 0:
                label_map[cid] = "star_performer"
            elif rank == k - 1:
                label_map[cid] = "slow_or_dead_stock"
            else:
                label_map[cid] = "steady_mover"

        result_assignments = [
            SkuClusterAssignment(sku=items[i].sku, cluster_id=assignments[i], segment_label=label_map[assignments[i]])
            for i in range(len(items))
        ]
        data = SkuClusterData(k=k, iterations=iterations, assignments=result_assignments, centroids=denorm_centroids)
        return StandardResponse.success(data=data, message="SKU K-Means clustering completed.")

    def _standardize(self, vectors: List[List[float]]) -> Tuple[List[List[float]], List[float], List[float]]:
        dims = len(vectors[0])
        n = len(vectors)
        means = [sum(v[d] for v in vectors) / n for d in range(dims)]
        stds = [math.sqrt(sum((v[d] - means[d]) ** 2 for v in vectors) / n) or 1.0 for d in range(dims)]
        norm = [[(v[d] - means[d]) / stds[d] for d in range(dims)] for v in vectors]
        return norm, means, stds

    def _init_centroids_farthest(self, vectors: List[List[float]], k: int) -> List[List[float]]:
        centroids = [list(vectors[0])]
        while len(centroids) < k:
            best_vec = max(
                vectors,
                key=lambda v: min(self._sq_dist(v, c) for c in centroids),
            )
            centroids.append(list(best_vec))
        return centroids

    def _sq_dist(self, a: List[float], b: List[float]) -> float:
        return sum((x - y) ** 2 for x, y in zip(a, b))
