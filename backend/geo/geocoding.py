import logging
import requests
from config import require_env, ExternalServiceError

logger = logging.getLogger(__name__)

GEOAPIFY_URL = "https://api.geoapify.com/v1/geocode/search"


def geocode_address(address: dict) -> dict | None:
    api_key = require_env("GEOAPIFY_API_KEY")
    parts = [
        address.get("street", ""),
        address.get("locality", ""),
        address.get("city", ""),
        address.get("district", ""),
        address.get("state", ""),
        address.get("pincode", ""),
        address.get("country", "India"),
    ]
    query = ", ".join(p.strip() for p in parts if p and p.strip())

    try:
        resp = requests.get(
            GEOAPIFY_URL,
            params={"text": query, "apiKey": api_key, "limit": 1, "format": "json"},
            timeout=10,
        )
        resp.raise_for_status()
    except requests.RequestException as exc:
        # Log the full exception server-side (contains URL+key) but never
        # propagate it to the client.
        logger.exception("Geocoding service error for query %r", query)
        raise ExternalServiceError("Geocoding service unavailable") from exc

    results = resp.json().get("results", [])
    if not results:
        return None

    top = results[0]
    return {
        "formatted_address": top.get("formatted", query),
        "latitude": float(top["lat"]),
        "longitude": float(top["lon"]),
        "confidence": float(top.get("rank", {}).get("confidence", 0.0)),
    }
