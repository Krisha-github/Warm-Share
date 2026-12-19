#!/usr/bin/env bash
# Build a Lambda-compatible zip for Python 3.12 on manylinux.
# Run from the repo root: bash scripts/build_lambda.sh
set -euo pipefail

BACKEND_DIR="$(cd "$(dirname "$0")/../backend" && pwd)"
BUILD_DIR="$BACKEND_DIR/../build"

echo "==> Cleaning build dir"
rm -rf "$BUILD_DIR"
mkdir -p "$BUILD_DIR"

echo "==> Installing dependencies (manylinux wheels, no boto3)"
pip install \
  --target "$BUILD_DIR" \
  --platform manylinux2014_x86_64 \
  --only-binary=:all: \
  --python-version 3.12 \
  --implementation cp \
  --no-deps \
  -r "$BACKEND_DIR/requirements.txt" \
  --exclude boto3 --exclude botocore 2>/dev/null || \
pip install \
  --target "$BUILD_DIR" \
  --platform manylinux2014_x86_64 \
  --only-binary=:all: \
  --python-version 3.12 \
  --implementation cp \
  -r "$BACKEND_DIR/requirements.txt"

echo "==> Copying source"
cp -r "$BACKEND_DIR"/*.py "$BUILD_DIR/"
for pkg in allocation auth db deliveries donations geo ngos weather; do
  cp -r "$BACKEND_DIR/$pkg" "$BUILD_DIR/"
done

echo "==> Zipping"
cd "$BUILD_DIR"
zip -r ../build/warm-share-backend.zip . -x "*.pyc" -x "*/__pycache__/*"

echo "==> Done: build/warm-share-backend.zip"
