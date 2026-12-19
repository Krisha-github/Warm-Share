# Warm Share

Winter-relief coordination platform for Northeast India. Connects donors, NGOs, and warehouse operators to get blankets, warm clothes, and tarpaulin sheets to the people who need them fastest.

## Architecture

- **Frontend:** React 18 + Vite + react-leaflet, deployed on AWS Amplify
- **Backend:** Python 3.12 AWS Lambda + API Gateway + DynamoDB + Cognito

## Local development

### Frontend (mock mode — no backend needed)

```powershell
cd frontend
npm install
# copy .env.example → .env and set VITE_USE_MOCK=true
npm run dev
```

### Backend

```powershell
cd backend
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements.txt -r requirements-dev.txt
python -m pytest -q
```

Set the routing and geocoding API keys before running the allocation or geocoding code locally:

```powershell
$env:GEOAPIFY_API_KEY="paste_your_geoapify_key_here"
$env:ORS_API_KEY="paste_your_ors_key_here"
```

Keys are obtained from [Geoapify](https://www.geoapify.com/) and [OpenRouteService](https://openrouteservice.org/). Do **not** commit real keys — set them only in your local shell or in Lambda → Configuration → Environment variables.

## Enable GitHub Secret Scanning + Push Protection

Go to **repo Settings → Code security** and enable:
- Secret scanning
- Push protection (blocks commits that contain secrets)

This runs in addition to the Gitleaks workflow (`.github/workflows/secret-scan.yml`).

## Deploy

See [`docs/deploy.md`](docs/deploy.md) for the full AWS deployment checklist.

## API contract

See [`docs/api.md`](docs/api.md).
