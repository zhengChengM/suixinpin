import os
from pathlib import Path
from urllib.parse import quote_plus

from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")

# 容器内的可写数据目录（SQLite 与参考图都放这里）
DATA_DIR = Path(os.getenv("DATA_DIR", str(BASE_DIR / "data")))
DATA_DIR.mkdir(parents=True, exist_ok=True)


def _build_database_url() -> str:
    # 1) 显式连接串优先（抖音云控制台的环境变量会覆盖镜像内 ENV，因此空值视为未配置）
    url = (os.getenv("DATABASE_URL") or "").strip()
    if url:
        return url

    # 2) 抖音云 MySQL 组件会自动注入 MYSQL_ADDRESS / MYSQL_USERNAME / MYSQL_PASSWORD
    address = (os.getenv("MYSQL_ADDRESS") or "").strip()
    user = (os.getenv("MYSQL_USERNAME") or "").strip()
    if address and user:
        host, _, port = address.partition(":")
        db_name = os.getenv("MYSQL_DATABASE", "suixin_pindou")
        return (
            f"mysql+pymysql://{quote_plus(user)}:{quote_plus(os.getenv('MYSQL_PASSWORD', ''))}"
            f"@{host}:{port or '3306'}/{db_name}?charset=utf8mb4"
        )

    # 3) 兜底：本地 SQLite，保证零配置也能启动
    return "sqlite:///" + (DATA_DIR / "app.db").as_posix()


DATABASE_URL = _build_database_url()

UPLOAD_DIR = Path(os.getenv("UPLOAD_DIR") or (DATA_DIR / "uploads"))
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

CORS_ORIGINS = [item.strip() for item in os.getenv("CORS_ORIGINS", "*").split(",") if item.strip()]

# 留空表示不校验；配置后客户端需在 X-API-Key 头中携带相同值
API_KEY = (os.getenv("API_KEY") or "").strip()

# 抖音小程序登录：AppID 与 AppSecret（开放平台-开发设置）
DOUYIN_APPID = (os.getenv("DOUYIN_APPID") or "ttad2bdb96335aba4301").strip()
DOUYIN_APP_SECRET = (os.getenv("DOUYIN_APP_SECRET") or "").strip()

# 登录 token 签名密钥与有效期
TOKEN_SECRET = (os.getenv("TOKEN_SECRET") or API_KEY or "dev-token-secret-change-me").strip()
TOKEN_TTL_DAYS = int(os.getenv("TOKEN_TTL_DAYS", "30"))
