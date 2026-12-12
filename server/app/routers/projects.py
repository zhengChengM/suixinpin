from typing import List

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..db import get_db
from ..models import Project, User
from ..schemas import ProjectCreate, ProjectDetail, ProjectSummary, ProjectUpdate
from ..security import current_user

router = APIRouter(prefix="/api/projects", tags=["projects"])


def to_detail(project: Project) -> ProjectDetail:
    raw = project.canvas_data or {}
    beads = raw.get("beads", []) if isinstance(raw, dict) else []
    return ProjectDetail(
        id=project.id,
        title=project.title,
        bead_count=project.bead_count,
        reference_image=project.reference_image,
        updated_at=project.updated_at,
        beads=[tuple(item) for item in beads],
    )


def get_project_or_404(project_id: int, db: Session, user: User) -> Project:
    project = db.scalar(
        select(Project).where(Project.id == project_id, Project.user_id == user.id)
    )
    if project is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="作品不存在")
    return project


@router.get("", response_model=List[ProjectSummary])
def list_projects(db: Session = Depends(get_db), user: User = Depends(current_user)):
    return db.scalars(
        select(Project)
        .where(Project.user_id == user.id)
        .order_by(Project.updated_at.desc())
    ).all()


@router.post("", response_model=ProjectDetail, status_code=status.HTTP_201_CREATED)
def create_project(
    payload: ProjectCreate,
    db: Session = Depends(get_db),
    user: User = Depends(current_user),
):
    project = Project(
        user_id=user.id,
        title=payload.title,
        reference_image=payload.reference_image,
        bead_count=len(payload.beads),
        canvas_data={"beads": [list(item) for item in payload.beads]},
    )
    db.add(project)
    db.commit()
    db.refresh(project)
    return to_detail(project)


@router.get("/{project_id}", response_model=ProjectDetail)
def get_project(
    project_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(current_user),
):
    return to_detail(get_project_or_404(project_id, db, user))


@router.patch("/{project_id}", response_model=ProjectDetail)
def update_project(
    project_id: int,
    payload: ProjectUpdate,
    db: Session = Depends(get_db),
    user: User = Depends(current_user),
):
    project = get_project_or_404(project_id, db, user)
    if payload.title is not None:
        project.title = payload.title
    if payload.reference_image is not None:
        project.reference_image = payload.reference_image
    if payload.beads is not None:
        project.bead_count = len(payload.beads)
        project.canvas_data = {"beads": [list(item) for item in payload.beads]}
    db.commit()
    db.refresh(project)
    return to_detail(project)


@router.delete("/{project_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_project(
    project_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(current_user),
):
    project = get_project_or_404(project_id, db, user)
    db.delete(project)
    db.commit()
