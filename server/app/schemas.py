from datetime import datetime
from typing import List, Optional, Tuple

from pydantic import BaseModel, ConfigDict, Field

Bead = Tuple[int, int, str]


class ProjectCreate(BaseModel):
    title: str = Field(default="未命名作品", max_length=80)
    reference_image: str = ""
    beads: List[Bead] = Field(default_factory=list)


class ProjectUpdate(BaseModel):
    title: Optional[str] = Field(default=None, max_length=80)
    reference_image: Optional[str] = None
    beads: Optional[List[Bead]] = None


class ProjectSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    title: str
    bead_count: int
    reference_image: str
    updated_at: datetime


class ProjectDetail(ProjectSummary):
    beads: List[Bead] = Field(default_factory=list)
