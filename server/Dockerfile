# 随心拼豆后端镜像 · 抖音云托管（Douyin Cloud）规范：
# 1) 启动脚本必须位于 /opt/application/run.sh 且有可执行权限
# 2) 服务默认监听 8000 端口
FROM python:3.11-slim

WORKDIR /opt/application

ENV PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    PORT=8000 \
    DATABASE_URL=sqlite:////opt/application/data/app.db \
    UPLOAD_DIR=/opt/application/data/uploads

COPY requirements.txt ./

# 国内构建默认走镜像源，避免访问 pypi.org 超时；可用 --build-arg PIP_INDEX_URL=... 覆盖
ARG PIP_INDEX_URL=https://pypi.tuna.tsinghua.edu.cn/simple
ENV PIP_INDEX_URL=${PIP_INDEX_URL} \
    PIP_TIMEOUT=120

RUN pip install --no-cache-dir --retries 5 --timeout 120 -r requirements.txt

COPY app ./app
COPY run.sh ./run.sh

# 容器可写目录：SQLite 数据库与参考图；同时处理可能的 CRLF 换行
RUN mkdir -p /opt/application/data/uploads \
    && sed -i 's/\r$//' /opt/application/run.sh \
    && chmod a+x /opt/application/run.sh

EXPOSE 8000

CMD ["/opt/application/run.sh"]
