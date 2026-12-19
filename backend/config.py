import os

AWS_REGION = os.environ.get("AWS_REGION", "ap-south-1")
GEOAPIFY_API_KEY = os.environ.get("GEOAPIFY_API_KEY", "")
ORS_API_KEY = os.environ.get("ORS_API_KEY", "")

PENALTY_B = int(os.environ.get("PENALTY_B", "100000"))
H3_RESOLUTION = int(os.environ.get("H3_RESOLUTION", "7"))
INITIAL_K = int(os.environ.get("INITIAL_K", "3"))
MAX_EXPANSIONS = int(os.environ.get("MAX_EXPANSIONS", "3"))
DISTANCE_CACHE_TTL_SECONDS = 30 * 24 * 60 * 60

RESOURCES = ("blankets", "warm_clothes", "tarpaulin_sheets")
ROLES = ("Donor", "NGO", "Admin", "WarehouseOperator")

# Allowed origin for CORS — must be set in Lambda env vars for production
ALLOWED_ORIGIN = os.environ.get("ALLOWED_ORIGIN", "http://localhost:5173")


def require_env(name: str) -> str:
    """Return the value of env var *name*, raising clearly if it is empty.

    Call this inside the function that actually uses the key, not at import
    time, so tests that never reach geocoding/routing can run without keys.
    """
    value = os.environ.get(name, "")
    if not value:
        raise EnvironmentError(
            f"Required environment variable '{name}' is not set. "
            f"Set it in Lambda → Configuration → Environment variables "
            f"(or locally with $env:{name}='…' in PowerShell)."
        )
    return value


class ExternalServiceError(RuntimeError):
    """Raised when an external HTTP call fails.

    The original exception (which may contain a URL with an API key) is
    captured only as a log message server-side; this class never exposes it
    to the client.
    """
