from datetime import datetime

from sqlalchemy import DateTime, Integer, JSON, String, func
from sqlalchemy.orm import Mapped, mapped_column

from .db import Base


class Project(Base):
    __tablename__ = "projects"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    title: Mapped[str] = mapped_column(String(80), nullable=False, default="未命名作品")
    bead_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    # 点位数据：{"beads": [[x, y, "#rrggbb"], ...]}
    canvas_data: Mapped[dict] = mapped_column(JSON, nullable=True)
    reference_image: Mapped[str] = mapped_column(String(255), nullable=False, default="")
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, server_default=func.now(), onupdate=func.now()
    )
