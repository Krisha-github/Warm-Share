def get_user_claims(event: dict) -> dict:
    """Extracts verified Cognito JWT claims injected by API Gateway authorizer."""
    ctx = event.get("requestContext", {})
    authorizer = ctx.get("authorizer", {})

    # Supports both HTTP API (JWT authorizer) and REST API (Cognito authorizer)
    claims = authorizer.get("jwt", {}).get("claims") or authorizer.get("claims") or {}
    return {
        "user_id": claims.get("sub", ""),
        "email": claims.get("email", ""),
        "role": claims.get("custom:role") or claims.get("role", ""),
        "org_id": claims.get("custom:org_id") or claims.get("org_id"),
    }


def require_role(event: dict, allowed_roles: tuple[str, ...]) -> tuple[bool, dict]:
    claims = get_user_claims(event)
    if not claims["role"] or claims["role"] not in allowed_roles:
        return False, claims
    return True, claims
