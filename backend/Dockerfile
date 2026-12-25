FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

WORKDIR /app

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY . .

RUN groupadd --gid 10001 app && useradd --uid 10001 --gid 10001 --no-create-home app && chown -R 10001:10001 /app
USER 10001

EXPOSE 8000
