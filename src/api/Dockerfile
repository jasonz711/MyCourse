# syntax=docker/dockerfile:1

# ---- Build stage ----
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src

# Restore first so the layer cache survives source-only changes.
COPY Api/Api.csproj Api/
RUN dotnet restore Api/Api.csproj

COPY . .
RUN dotnet publish Api/Api.csproj -c Release -o /app/publish --no-restore -p:UseAppHost=false

# ---- Runtime stage (portable: Render, Azure App Service, local docker) ----
FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS runtime
WORKDIR /app

COPY --from=build /app/publish ./
COPY docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh

# Run as a non-root user (platform recommendation; mcr images ship as root by default).
RUN chmod +x /usr/local/bin/docker-entrypoint.sh \
    && addgroup --system app \
    && adduser --system --no-create-home --ingroup app app \
    && chown -R app:app /app
USER app

# Port is resolved at container start by docker-entrypoint.sh:
# explicit ASPNETCORE_URLS > $PORT (Render) > $WEBSITES_PORT (Azure App Service) > 8080.
# No port is baked in, so the same image works on every platform unchanged.
ENV ASPNETCORE_ENVIRONMENT=Production
ENV DOTNET_EnableDiagnostics=0
EXPOSE 8080

ENTRYPOINT ["/usr/local/bin/docker-entrypoint.sh"]
CMD ["dotnet", "Api.dll"]