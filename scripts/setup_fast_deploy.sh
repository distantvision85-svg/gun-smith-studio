#!/usr/bin/env bash
set -euo pipefail

PROJECT="gun-smith-studio"
REGION="us-west1"
REPO="gss-repo"
IMAGE="${REGION}-docker.pkg.dev/${PROJECT}/${REPO}/gss-base:latest"

echo "==> 1/3 Creating Artifact Registry repo (${REPO}) if needed..."
gcloud artifacts repositories describe "${REPO}" --location="${REGION}" --project="${PROJECT}" >/dev/null 2>&1 || \
  gcloud artifacts repositories create "${REPO}" --repository-format=docker --location="${REGION}" --project="${PROJECT}" --description="Gun-Smith Studio base images"

echo "==> 2/3 Building pre-baked CAD/CV base image (${IMAGE}) via Cloud Build..."
gcloud builds submit --project="${PROJECT}" --region="${REGION}" \
  --config /dev/stdin . <<CLOUDBUILDEOF
steps:
  - name: 'gcr.io/cloud-builders/docker'
    args: ['build', '-f', 'Dockerfile.base', '-t', '${IMAGE}', '.']
images:
  - '${IMAGE}'
timeout: 1200s
CLOUDBUILDEOF

echo "==> 3/3 Switching Dockerfile -> Dockerfile.fast (~20s deploys)..."
cp Dockerfile Dockerfile.full.bak
cp Dockerfile.fast Dockerfile
echo "DONE! Future 'gss-sync --deploy' runs will now build in ~20 seconds."
