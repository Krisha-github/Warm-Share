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
