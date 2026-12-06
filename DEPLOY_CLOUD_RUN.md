# Deploying Gun-Smith Studio to Google Cloud Run (Zero Python on Your Laptop)

Once deployed, Google Cloud Run serves **both** the 3D Gun-Smith Studio web app (`https://your-service.run.app`) and the Python CAD/CV backend (`/api/cad/compile`, `/api/trace`, `/api/validate/global`), scaling to zero when idle so you only pay if you exceed the free tier.

## Prerequisites
1. Unzip your latest `gun_smith_studio_modular_v84_vl63_closeup.zip` into a folder (e.g., `gun-smith-studio/`).
2. Drop `Dockerfile`, `requirements-cloudrun.txt`, and `.dockerignore` from this bundle into that same `gun-smith-studio/` root folder.
3. Install the [Google Cloud CLI (`gcloud`)](https://cloud.google.com/sdk/docs/install) — or upload the folder into **Google Cloud Shell** in your browser (zero local installs required!).

## One-Command Deploy
Run inside your `gun-smith-studio/` folder (or Cloud Shell):

```bash
gcloud auth login
gcloud config set project YOUR_GCP_PROJECT_ID

gcloud run deploy gun-smith-studio \
  --source . \
  --region us-west1 \
  --allow-unauthenticated \
  --memory 2Gi \
  --cpu 2 \
  --timeout 300 \
  --min-instances 0 \
  --max-instances 2
```

> **Note:** `2Gi` RAM and `2 vCPU` are recommended so `build123d` (OpenCASCADE `.STEP` compilation) and `rembg` (BiRefNet segmentation) run smoothly without OOM errors. If you want private access only, omit `--allow-unauthenticated`.

## Verify Your Live Cloud Server
1. Copy the Service URL printed by `gcloud` (for example `https://gun-smith-studio-xxxxx-uw.a.run.app`).
2. Open `https://YOUR_SERVICE_URL/api/health` in your browser—confirm `build123d: true`, `opencv: true`, and `rembg_birefnet: true`.
3. Open `https://YOUR_SERVICE_URL/` on your laptop, tablet, or phone to launch Gun-Smith Studio directly from the cloud!
4. Paste your Apps Script Web App URL (`gun_smith_studio_apps_script_v53.gs`) into Gun-Smith Studio's **Settings** drawer so Drive/Sheets syncing stays connected.

## Optional: Scheduled Cloud Validation Trigger
To run `global_validator.py` automatically without keeping your laptop on, create a Cloud Scheduler job (daily) that sends a `POST` request to:
`https://YOUR_SERVICE_URL/api/validate/global` with JSON body `{"min_sidewall": 0.20, "async": false}`.
