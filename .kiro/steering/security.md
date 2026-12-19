---
inclusion: always
---

# Security rules — apply to every Kiro session in this repo

## Rule 1 — Never write a real secret into any file

No API keys, tokens, passwords, AWS access keys, Cognito pool/client secrets, or any credential
may appear in any source file, test, documentation, comment, example, batch script, or git history.

**Applies to:** `*.py`, `*.js`, `*.jsx`, `*.ts`, `*.tsx`, `*.json`, `*.md`, `*.txt`, `*.bat`, `*.sh`, `*.yml`, `*.yaml`, and every other file type.

Use only:
- Python: `os.environ.get("KEY_NAME")` — never a default value that looks like a real key
- JavaScript/Node: `process.env.KEY_NAME`
- Vite/frontend: `import.meta.env.VITE_KEY_NAME` — only for non-secret config (public API URLs, region, pool IDs)
- Placeholder values in `*.example` files: `YOUR_KEY_HERE`, ``, or `paste_here`

**Currently used secret env vars in this repo:**
- `GEOAPIFY_API_KEY` — set in Lambda env vars; never in code
- `ORS_API_KEY` — set in Lambda env vars; never in code

## Rule 2 — Do not ask the user for any key

If a secret value is needed to complete a task, write the env-var placeholder and explain where the user sets the real value (Lambda console / local PowerShell `$env:...`). Never prompt the user to paste a key into the chat.

## Rule 3 — .env files are never committed

`frontend/.env` and `backend/.env` are for local use only and are listed in `.gitignore`.
Only `*.env.example` files (with placeholder values) are committed.

If `frontend/.env` appears in `git status --short` as tracked, run `git rm --cached frontend/.env` before committing.

## Additional rules

- `Access-Control-Allow-Origin` must never be `*` in production. Use the `ALLOWED_ORIGIN` env var.
- Error responses must never contain a full URL (Geoapify/ORS URLs contain the API key). Catch `requests.RequestException`, raise a sanitised `ExternalServiceError`, and log the traceback server-side only.
- Never use `dangerouslySetInnerHTML` with user data. Never build HTML strings for Leaflet popups from unescaped user data.
- Tokens (Cognito JWT) are stored only via the Auth library. Never put tokens in URLs, localStorage directly, or console logs.
- Never show donor phone/address to NGOs or NGO phone/address to donors. Data-minimisation rules are enforced by the backend (`/donations/mine` returns NGO name + district only; `/requests` never returns donor data).
