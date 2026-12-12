# 随心拼豆后端镜像 · 抖音云托管（Douyin Cloud）规范：
# 1) 构建上下文为仓库根目录（平台默认行为），因此 COPY 均带 server/ 前缀
# 2) 启动脚本必须位于 /opt/application/run.sh 且可执行，服务监听 8000
# 3) 基础镜像使用平台内网仓库，避免构建时访问 Docker Hub 失败
ARG BASE_IMAGE=public-cn-beijing.cr.volces.com/public/base:python-3.10.6
FROM ${BASE_IMAGE}

WORKDIR /opt/application

ENV PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    PORT=8000 \
    DATABASE_URL=sqlite:////opt/application/data/app.db \
    UPLOAD_DIR=/opt/application/data/uploads

COPY server/requirements.txt ./

# 国内构建默认走镜像源（与平台模板一致），可用 --build-arg PIP_INDEX_URL=... 覆盖
ARG PIP_INDEX_URL=https://pypi.mirrors.ustc.edu.cn/simple
ENV PIP_INDEX_URL=${PIP_INDEX_URL} \
    PIP_TIMEOUT=120

RUN python3 -m pip install --no-cache-dir --retries 5 --timeout 120 -r requirements.txt

COPY server/app ./app
COPY server/run.sh ./run.sh

# 容器可写目录：SQLite 数据库与参考图；同时处理可能的 CRLF 换行
RUN mkdir -p /opt/application/data/uploads \
    && sed -i 's/\r$//' /opt/application/run.sh \
    && chmod a+x /opt/application/run.sh

EXPOSE 8000

ENTRYPOINT ["/bin/sh", "/opt/application/run.sh"]
