#!/bin/sh
# 抖音云托管启动脚本（平台会读取 /opt/application/run.sh 并执行）
set -e

# 抖音云默认期望 8000 端口；平台注入 PORT 时以平台为准
PORT="${PORT:-8000}"
WORKERS="${WEB_CONCURRENCY:-1}"

exec uvicorn app.main:app \
  --host 0.0.0.0 \
  --port "$PORT" \
  --workers "$WORKERS" \
  --proxy-headers \
  --forwarded-allow-ips '*'
