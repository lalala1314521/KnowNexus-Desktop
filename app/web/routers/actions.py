"""AI 伴读的本地提案与用户确认入口。"""
from typing import Annotated

from fastapi import APIRouter, Body
from pydantic import Field

from app.services import action_history, organization
from app.services import action_proposals as actions
from app.web.routers.common import ApiError, ok

router = APIRouter(prefix="/ai/actions")


class Ticket(actions.StrictInput):
    thread_id: actions.Id
    token: str = Field(pattern=r"^[A-Za-z0-9_-]{43}$")


class Confirmation(Ticket):
    confirmed: bool


class Undo(actions.StrictInput):
    thread_id: actions.Id
    confirmed: bool


class OrganizationSelection(actions.StrictInput):
    ids: list[actions.Id] = Field(min_length=1, max_length=20)
    confirmed: bool


class OrganizationEntry(actions.StrictInput):
    id: actions.Id


class OrganizationUndo(OrganizationEntry):
    confirmed: bool


@router.post("/organization/scan")
def organization_scan(request: actions.StrictInput):
    try:
        return ok(organization.scan())
    except actions.ActionConflict as exc:
        raise ApiError(str(exc), 409) from exc


@router.post("/organization/apply")
def organization_apply(request: OrganizationSelection):
    try:
        return ok(organization.apply(request.ids, confirmed=request.confirmed))
    except actions.ActionConflict as exc:
        raise ApiError(str(exc), 409) from exc


@router.post("/organization/dismiss")
def organization_dismiss(request: OrganizationEntry):
    try:
        return ok(organization.dismiss(request.id))
    except actions.ActionConflict as exc:
        raise ApiError(str(exc), 409) from exc


# 固定的整理路由必须先于 /{operation_id}/undo 注册。
@router.post("/organization/undo")
def organization_undo(request: OrganizationUndo):
    try:
        return ok(organization.undo(request.id, confirmed=request.confirmed))
    except actions.ActionConflict as exc:
        raise ApiError(str(exc), 409) from exc


@router.get("/history")
def history(thread_id: actions.Id):
    return ok(action_history.history(thread_id))


@router.post("/{operation_id}/undo")
def undo(operation_id: str, request: Undo):
    try:
        return ok(action_history.undo(operation_id, request.thread_id, confirmed=request.confirmed))
    except actions.ActionConflict as exc:
        raise ApiError(str(exc), 409) from exc


@router.post("/preview")
def preview(intent: Annotated[actions.Action, Body(discriminator="action")]):
    try:
        return ok(actions.preview(intent))
    except actions.ActionConflict as exc:
        raise ApiError(str(exc), 409) from exc


@router.post("/{proposal_id}/cancel")
def cancel(proposal_id: str, ticket: Ticket):
    try:
        actions.cancel(proposal_id, ticket.thread_id, ticket.token)
        return ok({"cancelled": True})
    except actions.ActionConflict as exc:
        raise ApiError(str(exc), 409) from exc


@router.post("/{proposal_id}/confirm")
def confirm(proposal_id: str, ticket: Confirmation):
    try:
        return ok(actions.confirm(proposal_id, ticket.thread_id, ticket.token, confirmed=ticket.confirmed))
    except actions.ActionConflict as exc:
        raise ApiError(str(exc), 409) from exc
