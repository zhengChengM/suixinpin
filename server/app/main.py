from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from .config import CORS_ORIGINS, UPLOAD_DIR
from .db import Base, engine
from .routers import projects, uploads


@asynccontextmanager
async def lifespan(app: FastAPI):
    # 启动时自动建表，方便本地开发；生产环境建议改用 Alembic 迁移
    Base.metadata.create_all(bind=engine)
    yield


app = FastAPI(title="随心拼豆 API", version="0.1.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.mount("/uploads", StaticFiles(directory=UPLOAD_DIR), name="uploads")
app.include_router(projects.router)
app.include_router(uploads.router)


@app.get("/api/health")
def health():
    return {"status": "ok"}
