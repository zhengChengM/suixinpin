from typing import Optional

import httpx
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..config import DOUYIN_APPID, DOUYIN_APP_SECRET, TOKEN_TTL_DAYS
from ..db import get_db
from ..models import User
from ..security import current_user, sign_token

router = APIRouter(prefix="/api/auth", tags=["auth"])

CODE2SESSION_URL = "https://developer.toutiao.com/api/apps/v2/jscode2session"


class CodeLogin(BaseModel):
    code: str = Field(min_length=4)
    # 未配置 AppSecret 时用它作为设备身份，保证云同步可用
    device_id: Optional[str] = None
    nickname: Optional[str] = None
    avatar: Optional[str] = None


class AnonymousLogin(BaseModel):
    device_id: str = Field(min_length=8, max_length=64)


class ProfileUpdate(BaseModel):
    nickname: Optional[str] = None
    avatar: Optional[str] = None


def user_info(user: User) -> dict:
    return {"id": user.id, "nickname": user.nickname, "avatar": user.avatar}


def get_or_create_user(db: Session, open_id: str) -> User:
    user = db.scalar(select(User).where(User.open_id == open_id))
    if user is None:
        user = User(open_id=open_id)
        db.add(user)
        db.commit()
        db.refresh(user)
    return user


async def exchange_code(code: str) -> Optional[str]:
    # 未配置密钥时返回 None，交由调用方按设备身份降级（配好密钥后自动走抖音账号身份）
    if not DOUYIN_APPID or not DOUYIN_APP_SECRET:
        return None
    try:
        async with httpx.AsyncClient(timeout=8) as client:
            resp = await client.post(
                CODE2SESSION_URL,
                json={"appid": DOUYIN_APPID, "secret": DOUYIN_APP_SECRET, "code": code},
            )
        data = resp.json()
    except Exception:
        raise HTTPException(status_code=502, detail="抖音登录服务不可用")
    if data.get("err_no") not in (0, None) or not (data.get("data") or {}).get("openid"):
        raise HTTPException(status_code=401, detail="登录失败：" + str(data.get("err_tips") or data.get("err_no")))
    return data["data"]["openid"]


@router.post("/login")
async def login(payload: CodeLogin, db: Session = Depends(get_db)):
    open_id = await exchange_code(payload.code)
    if not open_id:
        # 服务端未配置抖音密钥：用设备标识作为身份，云同步照常可用
        if not payload.device_id:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="服务端未配置 DOUYIN_APPID / DOUYIN_APP_SECRET",
            )
        open_id = "tt:" + payload.device_id
    user = get_or_create_user(db, open_id)
    if payload.nickname and not user.nickname:
        user.nickname = payload.nickname[:60]
    if payload.avatar and not user.avatar:
        user.avatar = payload.avatar[:255]
    db.commit()
    return {"token": sign_token(user.id), "expires_in": TOKEN_TTL_DAYS * 86400, "user": user_info(user)}


@router.post("/anonymous")
def anonymous_login(payload: AnonymousLogin, db: Session = Depends(get_db)):
    # H5 无抖音登录态，用本地设备 ID 作为匿名身份
    user = get_or_create_user(db, "h5:" + payload.device_id)
    return {"token": sign_token(user.id), "expires_in": TOKEN_TTL_DAYS * 86400, "user": user_info(user)}


@router.get("/me")
def me(user: User = Depends(current_user)):
    return user_info(user)


@router.patch("/me")
def update_me(
    payload: ProfileUpdate,
    user: User = Depends(current_user),
    db: Session = Depends(get_db),
):
    if payload.nickname is not None:
        user.nickname = payload.nickname[:60]
    if payload.avatar is not None:
        user.avatar = payload.avatar[:255]
    db.commit()
    return user_info(user)
