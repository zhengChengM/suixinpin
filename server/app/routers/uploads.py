from pathlib import Path
from uuid import uuid4

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile

from ..config import UPLOAD_DIR
from ..models import User
from ..security import current_user

router = APIRouter(prefix="/api/uploads", tags=["uploads"])

ALLOWED_SUFFIX = {".png", ".jpg", ".jpeg", ".webp", ".gif"}
MAX_SIZE = 10 * 1024 * 1024


@router.post("")
async def upload_image(file: UploadFile = File(...), user: User = Depends(current_user)):
    suffix = Path(file.filename or "").suffix.lower()
    if suffix not in ALLOWED_SUFFIX:
        raise HTTPException(status_code=400, detail="仅支持 png/jpg/webp/gif 图片")

    content = await file.read()
    if len(content) > MAX_SIZE:
        raise HTTPException(status_code=400, detail="图片不能超过 10MB")

    name = f"{uuid4().hex}{suffix}"
    (UPLOAD_DIR / name).write_bytes(content)
    return {"url": f"/uploads/{name}"}
