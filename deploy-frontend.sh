#!/usr/bin/env bash
# Build and deploy the frontend to Cloudflare. Usage: ./deploy-frontend.sh <prod|sta>
# Exports only the VITE_* variables from .env.<env> to the build, because the bundle is public.
set -euo pipefail

ENVIRONMENT="${1:?usage: ./deploy-frontend.sh <prod|sta>}"
case "$ENVIRONMENT" in
  prod) WRANGLER_ARGS=() ;;
  sta) WRANGLER_ARGS=(--env sta) ;;
  *) echo "environment must be 'prod' or 'sta'" >&2; exit 1 ;;
esac

ENV_FILE=".env.$ENVIRONMENT"
[ -f "$ENV_FILE" ] || { echo "$ENV_FILE not found" >&2; exit 1; }

# Shell variables take precedence over the root .env that Vite also reads.
while IFS= read -r line; do
  export "$line"
done < <(grep -E '^VITE_[A-Za-z0-9_]+=' "$ENV_FILE")
[ -n "${VITE_BACKEND_URL:-}" ] || { echo "VITE_BACKEND_URL missing in $ENV_FILE" >&2; exit 1; }

cd frontend
bun run build
bunx wrangler deploy ${WRANGLER_ARGS[@]+"${WRANGLER_ARGS[@]}"}
