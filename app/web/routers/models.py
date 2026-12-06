"""Local model configuration; credential values never leave the server."""

from urllib.parse import urlsplit

from fastapi import APIRouter, Request
from pydantic import BaseModel, Field

from app.services.model_profiles import (
    ModelProfileError,
    add_model_profile,
    delete_model_profile,
    list_model_profiles,
    probe_model_endpoint,
    replace_model_key,
    select_model_profile,
    update_model_profile,
)
from app.web.routers.common import ApiError, ok
from app.web.sidecar import (
    SIDECAR_TOKEN_HEADER,
    active_sidecar_token,
    allowed_desktop_origins,
    is_valid_sidecar_token,
)


router = APIRouter()


class ModelProfileCreate(BaseModel):
    label: str = Field(min_length=1, max_length=80)
    provider: str
    model: str = Field(min_length=1, max_length=160)
    api_key: str = ""
    endpoint_url: str | None = Field(default=None, max_length=500)


class ModelKeyUpdate(BaseModel):
    api_key: str


class ModelProfileUpdate(BaseModel):
    label: str = Field(min_length=1, max_length=80)
    provider: str
    model: str = Field(min_length=1, max_length=160)
    endpoint_url: str | None = Field(default=None, max_length=500)
    api_key: str | None = None


class ModelProbeRequest(BaseModel):
    action: str = Field(pattern="^(models|test)$")
    provider: str
    model: str | None = Field(default=None, max_length=160)
    endpoint_url: str | None = Field(default=None, max_length=500)
    api_key: str | None = None
    profile_id: str | None = None


def _same_origin(request: Request) -> None:
    origin = request.headers.get("origin")
    if active_sidecar_token():
        if not is_valid_sidecar_token(request.headers.get(SIDECAR_TOKEN_HEADER)):
            raise ApiError("桌面 Sidecar 认证令牌无效", 403)
        if origin and origin not in allowed_desktop_origins():
            source = urlsplit(origin)
            target = urlsplit(str(request.base_url))
            if source.scheme != target.scheme or source.netloc != target.netloc:
                raise ApiError("只允许受信任的桌面端或当前页面修改模型密钥", 403)
        return
    if origin:
        source = urlsplit(origin)
        target = urlsplit(str(request.base_url))
        if source.scheme != target.scheme or source.netloc != target.netloc:
            raise ApiError("只允许当前页面修改模型密钥", 403)


def _profile_action(action, *args):
    try:
        return action(*args)
    except ModelProfileError as exc:
        raise ApiError(str(exc), 400) from None


@router.get("/models")
def models_list():
    return ok(list_model_profiles())


@router.post("/models")
def models_create(request: Request, payload: ModelProfileCreate):
    _same_origin(request)
    if len(payload.api_key) > 4096:
        raise ApiError("密钥过长")
    return ok(_profile_action(add_model_profile, payload.label, payload.provider, payload.model, payload.api_key, payload.endpoint_url))


@router.put("/models/{profile_id}")
def models_update(request: Request, profile_id: str, payload: ModelProfileUpdate):
    _same_origin(request)
    if payload.api_key is not None and len(payload.api_key) > 4096:
        raise ApiError("密钥过长")
    return ok(_profile_action(
        update_model_profile,
        profile_id,
        payload.label,
        payload.provider,
        payload.model,
        payload.endpoint_url,
        payload.api_key,
    ))


@router.put("/models/{profile_id}/key")
def models_replace_key(request: Request, profile_id: str, payload: ModelKeyUpdate):
    _same_origin(request)
    if len(payload.api_key) > 4096:
        raise ApiError("密钥过长")
    _profile_action(replace_model_key, profile_id, payload.api_key)
    return ok({"id": profile_id, "configured": True})


@router.post("/models/{profile_id}/select")
def models_select(request: Request, profile_id: str):
    _same_origin(request)
    _profile_action(select_model_profile, profile_id)
    return ok({"active_id": profile_id})


@router.delete("/models/{profile_id}")
def models_delete(request: Request, profile_id: str):
    _same_origin(request)
    active_id = _profile_action(delete_model_profile, profile_id)
    return ok({"id": profile_id, "deleted": True, "active_id": active_id})


@router.post("/models/probe")
def models_probe(request: Request, payload: ModelProbeRequest):
    _same_origin(request)
    if payload.api_key and len(payload.api_key) > 4096:
        raise ApiError("密钥过长")
    try:
        result = probe_model_endpoint(
            action=payload.action,
            provider=payload.provider,
            model=payload.model,
            api_key=payload.api_key,
            endpoint_url=payload.endpoint_url,
            profile_id=payload.profile_id,
        )
    except ModelProfileError as exc:
        raise ApiError(str(exc), 400) from None
    return ok(result)
