import logging
import requests
from geo.haversine import haversine_km
from config import require_env, ExternalServiceError

logger = logging.getLogger(__name__)

ORS_MATRIX_URL = "https://api.heigit.org/openrouteservice/v2/matrix/driving-car"

# If ORS fails or rate-limits, multiply straight-line distance by this factor
# and mark the result as estimated so callers can display a warning.
ROAD_FACTOR_FALLBACK = 1.3


def fetch_distance_matrix(
    origins: list[tuple[float, float]],
    destinations: list[tuple[float, float]],
) -> tuple[list[list[int | None]], list[list[int | None]]]:
    """Return (distances_metres, durations_seconds) matrices.

    Each element of *origins*/*destinations* is (latitude, longitude).
    On ORS failure falls back to haversine * ROAD_FACTOR_FALLBACK; durations
    are set to None in that case.
    """
    try:
        return _fetch_from_ors(origins, destinations)
    except ExternalServiceError:
        logger.warning("ORS unavailable — falling back to haversine estimates")
        return _haversine_fallback(origins, destinations)


def _fetch_from_ors(
    origins: list[tuple[float, float]],
    destinations: list[tuple[float, float]],
) -> tuple[list[list[int | None]], list[list[int | None]]]:
    api_key = require_env("ORS_API_KEY")
    # ORS expects [longitude, latitude]
    locations = [[lon, lat] for lat, lon in origins] + [[lon, lat] for lat, lon in destinations]
    source_indices = list(range(len(origins)))
    dest_indices = list(range(len(origins), len(origins) + len(destinations)))

    try:
        resp = requests.post(
            ORS_MATRIX_URL,
            headers={"Authorization": api_key, "Content-Type": "application/json"},
            json={
                "locations": locations,
                "sources": source_indices,
                "destinations": dest_indices,
                "metrics": ["distance", "duration"],
                "units": "m",
            },
            timeout=15,
        )
        resp.raise_for_status()
    except requests.RequestException as exc:
        logger.exception("ORS matrix call failed")
        raise ExternalServiceError("Routing service unavailable") from exc

    data = resp.json()
    dist_m = [
        [int(round(v)) if v is not None else None for v in row]
        for row in data.get("distances", [])
    ]
    dur_s = [
        [int(round(v)) if v is not None else None for v in row]
        for row in data.get("durations", [])
    ]
    return dist_m, dur_s


def _haversine_fallback(
    origins: list[tuple[float, float]],
    destinations: list[tuple[float, float]],
) -> tuple[list[list[int | None]], list[list[int | None]]]:
    dist_m = []
    for o_lat, o_lon in origins:
        row = []
        for d_lat, d_lon in destinations:
            km = haversine_km(o_lat, o_lon, d_lat, d_lon)
            row.append(int(km * 1000 * ROAD_FACTOR_FALLBACK))
        dist_m.append(row)
    # Durations unknown when falling back
    dur_s = [[None] * len(destinations) for _ in origins]
    return dist_m, dur_s
