"""Opt-in location and current-weather endpoints."""

from fastapi import APIRouter, Query

from app.services.weather_provider import WeatherUnavailable, current_weather, search_locations
from app.web.routers.common import ApiError, ok
from app.web.schemas import WeatherCurrentRequest

router = APIRouter()


@router.get("/environment/locations")
async def weather_locations(q: str = Query(..., min_length=2, max_length=80)):
    try:
        return ok(await search_locations(q))
    except WeatherUnavailable as exc:
        raise ApiError(str(exc), status=503) from exc


@router.post("/environment/weather")
async def current_environment_weather(payload: WeatherCurrentRequest):
    try:
        return ok(await current_weather(payload.latitude, payload.longitude, payload.timezone))
    except WeatherUnavailable as exc:
        raise ApiError(str(exc), status=503) from exc
