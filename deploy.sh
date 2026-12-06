#!/usr/bin/env bash
# Build the backend locally and deploy the bundle to a server over SSH (pm2 + Bun).
# Usage: ./deploy.sh <prod|sta> user@host [remote_dir]
# Both environments can live on one server: each gets its own directory, .env and pm2 app.
set -euo pipefail

USAGE="usage: ./deploy.sh <prod|sta> user@host [remote_dir]"
ENVIRONMENT="${1:?$USAGE}"
HOST="${2:?$USAGE}"

case "$ENVIRONMENT" in
  prod) DEFAULT_DIR="fizo" ;;
  sta) DEFAULT_DIR="fizo-sta" ;;
  *) echo "environment must be 'prod' or 'sta'" >&2; exit 1 ;;
esac
DIR="${3:-$DEFAULT_DIR}"

ENV_FILE=".env.$ENVIRONMENT"
[ -f "$ENV_FILE" ] || echo "warning: $ENV_FILE not found, keeping the .env already on the server" >&2

# One minified file with every dependency inlined: the server needs no node_modules or install.
bun install --frozen-lockfile
bun run --filter backend build

ssh "$HOST" "mkdir -p $DIR"
if [ -f "$ENV_FILE" ]; then
  ssh "$HOST" "umask 077; cat > $DIR/.env.new && mv $DIR/.env.new $DIR/.env" < "$ENV_FILE"
fi
rsync -az backend/dist/server.js backend/dist/server.js.map ecosystem.config.cjs "$HOST:$DIR/"

# FIZO_ENV selects the pm2 app name in ecosystem.config.cjs
ssh "$HOST" "cd $DIR && FIZO_ENV=$ENVIRONMENT pm2 startOrReload ecosystem.config.cjs --update-env && pm2 save"
