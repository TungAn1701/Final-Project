FROM python:3.12-slim

WORKDIR /app

# Install libgomp1 required by XGBoost and curl for healthcheck
RUN apt-get update \
    && apt-get install -y --no-install-recommends libgomp1 curl \
    && rm -rf /var/lib/apt/lists/*

COPY requirements.txt /app/requirements.txt
RUN pip install --no-cache-dir -r /app/requirements.txt

COPY sensor_config_1311_right.json /app/sensor_config_1311_right.json
COPY models /app/models
COPY app /app/app

EXPOSE 8084

HEALTHCHECK --interval=10s --timeout=5s --start-period=15s --retries=5 \
    CMD curl -f http://localhost:8084/health || exit 1

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8084"]
