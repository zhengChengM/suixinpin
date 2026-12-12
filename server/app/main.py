from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles

from .config import API_KEY, CORS_ORIGINS, UPLOAD_DIR
from .db import Base, engine
from .routers import auth, projects, uploads


@asynccontextmanager
async def lifespan(app: FastAPI):
    # 启动时自动建表，方便本地开发；生产环境建议改用 Alembic 迁移
    Base.metadata.create_all(bind=engine)
    yield


app = FastAPI(title="随心拼豆 API", version="0.1.0", lifespan=lifespan)


@app.middleware("http")
async def api_key_guard(request: Request, call_next):
    # 未配置 API_KEY 时不校验；健康检查与预检请求放行
    path = request.url.path
    if (
        API_KEY
        and request.method != "OPTIONS"
        and path.startswith("/api/")
        and path != "/api/health"
        and request.headers.get("x-api-key") != API_KEY
    ):
        return JSONResponse({"detail": "unauthorized"}, status_code=401)
    return await call_next(request)


app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.mount("/uploads", StaticFiles(directory=UPLOAD_DIR), name="uploads")
app.include_router(auth.router)
app.include_router(projects.router)
app.include_router(uploads.router)


@app.get("/api/health")
def health():
    return {"status": "ok"}


# 部署探针：用于确认线上镜像是否已包含最新代码
BUILD_TAG = "2026-12-12-auth"


@app.get("/api/version")
def version():
    return {"build": BUILD_TAG}
