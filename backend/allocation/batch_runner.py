"""
Allocation batch runner.

Changes vs. original:
- B8: weather fetched in parallel via ThreadPoolExecutor; reuses a cached
  WeatherRecord if it is less than 3 hours old.
- B8: ORS failures fall back gracefully (handled inside routing.py).
- B9: requests keyed by (ngo_id, resource) so two open requests for the
  same resource don't overwrite each other in the demand map.
"""
import logging
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime, timezone, timedelta

from allocation.demand import build_ngo_demand
from allocation.priority import compute_resource_priorities
from allocation.candidate_edges import get_candidate_warehouses, resolve_edge_distances
from allocation.min_cost_flow import solve_resource_allocation
from weather.open_meteo import fetch_48h_weather

logger = logging.getLogger(__name__)

RESOURCES = ("blankets", "warm_clothes", "tarpaulin_sheets")
WEATHER_CACHE_MAX_AGE_HOURS = 3


def _weather_is_fresh(weather_record: dict) -> bool:
    """Return True if the stored record is less than WEATHER_CACHE_MAX_AGE_HOURS old."""
    fetched_at = weather_record.get("fetched_at", "")
    if not fetched_at:
        return False
    try:
        age = datetime.now(timezone.utc) - datetime.fromisoformat(fetched_at)
        return age < timedelta(hours=WEATHER_CACHE_MAX_AGE_HOURS)
    except ValueError:
        return False


def _fetch_weather_for_ngo(ngo: dict, weather_repo) -> tuple[str, dict]:
    """Fetch (or return cached) weather for one NGO.  Returns (ngo_id, scores)."""
    ngo_id = ngo["ngo_id"]

    # Try cache first (B8)
    if weather_repo:
        try:
            cached = weather_repo.get_weather_for_ngo(ngo_id)
            if cached and _weather_is_fresh(cached):
                logger.debug("Weather cache hit for %s", ngo_id)
                return ngo_id, cached["scores"]
        except Exception:
            pass  # cache miss is not fatal

    w_data = fetch_48h_weather(ngo["latitude"], ngo["longitude"])
    if weather_repo:
        try:
            weather_repo.save_weather(ngo_id, w_data)
        except Exception as exc:
            logger.warning("Failed to save weather for %s: %s", ngo_id, exc)

    return ngo_id, w_data["scores"]


def run_allocation_batch(
    warehouses: list[dict],
    ngos: list[dict],
    requests: list[dict],
    distance_cache,
    weather_repo=None,
    initial_k: int = 3,
    max_expansions: int = 3,
    penalty_b: int | None = None,
    batch_id: str | None = None,
) -> dict:
    if not batch_id:
        batch_id = f"BATCH-{datetime.now(timezone.utc).strftime('%Y-%m-%d-%H%M%S')}"

    ngo_map = {n["ngo_id"]: n for n in ngos if n.get("active", True)}
    active_ngo_ids = {r["ngo_id"] for r in requests if r.get("status", "OPEN") == "OPEN"}

    # B8: fetch weather in parallel
    weather_scores: dict[str, dict[str, float]] = {}
    active_ngos_to_fetch = [
        ngo_map[nid] for nid in active_ngo_ids if nid in ngo_map
    ]
    with ThreadPoolExecutor(max_workers=min(8, len(active_ngos_to_fetch) or 1)) as pool:
        futures = {
            pool.submit(_fetch_weather_for_ngo, ngo, weather_repo): ngo["ngo_id"]
            for ngo in active_ngos_to_fetch
        }
        for future in as_completed(futures):
            ngo_id = futures[future]
            try:
                _, scores = future.result()
                weather_scores[ngo_id] = scores
            except Exception as exc:
                logger.warning("Weather fetch failed for %s: %s — using zero scores", ngo_id, exc)
                weather_scores[ngo_id] = {r: 0.0 for r in RESOURCES}

    all_allocations: list[dict] = []
    all_unmet: list[dict] = []
    penalty_b_by_resource: dict[str, int] = {}

    for resource in RESOURCES:
        res_requests = [
            r for r in requests
            if r["resource"] == resource and r.get("status", "OPEN") == "OPEN"
        ]
        if not res_requests:
            continue

        warehouse_supply = {}
        for wh in warehouses:
            if not wh.get("active", True):
                continue
            inv = wh.get("inventory", {}).get(resource, {})
            avail = inv.get("physical_stock", 0) - inv.get("reserved", 0)
            if avail > 0:
                warehouse_supply[wh["warehouse_id"]] = int(avail)

        ngo_demand = build_ngo_demand(res_requests)
        ngo_priorities = compute_resource_priorities(res_requests, weather_scores, resource)

        k = initial_k
        edge_distances: dict[tuple[str, str], int] = {}
        estimated_edges: set[tuple[str, str]] = set()
        result: dict = {"allocations": [], "unmet_demand": [], "penalty_b_used": 0}

        for _ in range(max_expansions + 1):
            pairs = []
            for nid in ngo_demand:
                ngo = ngo_map.get(nid)
                if not ngo:
                    continue
                for wh in get_candidate_warehouses(ngo, warehouses, resource, k=k, max_candidates=5 + k):
                    pairs.append((wh, ngo))

            new_dists = resolve_edge_distances(pairs, distance_cache, estimated_edges)
            edge_distances.update(new_dists)

            result = solve_resource_allocation(
                resource=resource,
                warehouse_supply=warehouse_supply,
                ngo_demand=ngo_demand,
                ngo_priorities=ngo_priorities,
                edge_distances_meters=edge_distances,
                penalty_b=penalty_b,
                estimated_edge_pairs=estimated_edges,
            )

            if not result["unmet_demand"]:
                break
            k += 2

        penalty_b_by_resource[resource] = result["penalty_b_used"]
        all_allocations.extend(result["allocations"])
        all_unmet.extend(result["unmet_demand"])

    return {
        "batch_id": batch_id,
        "status": "PENDING_ADMIN_APPROVAL",
        "penalty_b_by_resource": penalty_b_by_resource,
        "allocations": all_allocations,
        "unmet_demand": all_unmet,
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
