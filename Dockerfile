FROM node:22-bookworm-slim AS frontend
WORKDIR /build
COPY frontend/ ./
RUN --mount=type=secret,id=proxy_ca \
    if [ -f /run/secrets/proxy_ca ]; then export NODE_EXTRA_CA_CERTS=/run/secrets/proxy_ca; fi \
    && npm ci --cache /tmp/langbridge-npm --no-audit --no-fund \
    && npm run build \
    && rm -rf /build/node_modules /tmp/langbridge-npm

FROM python:3.12-slim-bookworm
ENV PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1 \
    DATABASE_PATH=/app/data/langbridge.db FRONTEND_PATH=/app/web
WORKDIR /app
COPY backend/requirements.txt ./
RUN --mount=type=secret,id=proxy_ca \
    if [ -f /run/secrets/proxy_ca ]; then export PIP_CERT=/run/secrets/proxy_ca; fi \
    && python -m pip install --no-cache-dir -r requirements.txt \
    && groupadd --system --gid 10001 langbridge \
    && useradd --system --uid 10001 --gid 10001 langbridge \
    && install -d -o langbridge -g langbridge /app/data
COPY --chown=10001:10001 backend/app ./app
COPY --from=frontend --chown=10001:10001 /build/dist ./web
USER 10001:10001
EXPOSE 3000
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "3000", "--no-access-log"]
