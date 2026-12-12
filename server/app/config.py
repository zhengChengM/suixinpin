import os
from pathlib import Path
from urllib.parse import quote_plus

from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")


def _build_database_url() -> str:
    # 1) 显式配置优先
    url = os.getenv("DATABASE_URL")
    if url:
        return url

    # 2) 抖音云 MySQL 组件会自动注入 MYSQL_ADDRESS / MYSQL_USERNAME / MYSQL_PASSWORD
    address = os.getenv("MYSQL_ADDRESS")
    user = os.getenv("MYSQL_USERNAME")
    if address and user:
        host, _, port = address.partition(":")
        db_name = os.getenv("MYSQL_DATABASE", "suixin_pindou")
        return (
            f"mysql+pymysql://{quote_plus(user)}:{quote_plus(os.getenv('MYSQL_PASSWORD', ''))}"
            f"@{host}:{port or '3306'}/{db_name}?charset=utf8mb4"
        )

    # 3) 本地开发默认值
    return "mysql+pymysql://root:123456@127.0.0.1:3306/suixin_pindou?charset=utf8mb4"


DATABASE_URL = _build_database_url()

UPLOAD_DIR = Path(os.getenv("UPLOAD_DIR", str(BASE_DIR / "uploads")))
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

CORS_ORIGINS = [item.strip() for item in os.getenv("CORS_ORIGINS", "*").split(",") if item.strip()]
