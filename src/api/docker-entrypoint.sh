#!/bin/sh
set -e

# Bind Kestrel to the platform-provided port. Resolution order:
# 1. explicit ASPNETCORE_URLS (always wins)
# 2. $PORT          — Render (default 10000), Container Apps, AKS conventions
# 3. $WEBSITES_PORT — Azure App Service for Containers (default 8080)
# 4. 8080           — matches App Service's default health probe
export ASPNETCORE_URLS="${ASPNETCORE_URLS:-http://+:${PORT:-${WEBSITES_PORT:-8080}}}"

exec "$@"