FROM python:3.12-slim

WORKDIR /app

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    ZFILM_DATA_DIR=/app/data

RUN apt-get update && apt-get install -y --no-install-recommends \
    libgl1 libglib2.0-0 curl \
    && rm -rf /var/lib/apt/lists/*

COPY requirements.txt /app/requirements.txt
RUN pip install --no-cache-dir -r /app/requirements.txt

COPY . /app

RUN mkdir -p /app/data

EXPOSE 8000 18000

CMD ["bash", "-c", "python scripts/bootstrap_dev.py --init-only && python -u zfilm_opus_backend.py --host 127.0.0.1 --port 8000 & sleep 2 && exec python -u zfilm_live_audit_gateway.py --host 0.0.0.0 --port 18000 --upstream http://127.0.0.1:8000"]
