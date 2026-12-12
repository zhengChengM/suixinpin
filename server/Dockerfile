# 同一份构建配置的第二个入口：控制台若把 Dockerfile 路径填成 server/Dockerfile 也能构建。
# 注意：抖音云的构建上下文是仓库根目录（ContextPath=.），因此 COPY 均带 server/ 前缀。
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

RUN mkdir -p /opt/application/data/uploads \
    && sed -i 's/\r$//' /opt/application/run.sh \
    && chmod a+x /opt/application/run.sh

EXPOSE 8000

ENTRYPOINT ["/bin/sh", "/opt/application/run.sh"]
