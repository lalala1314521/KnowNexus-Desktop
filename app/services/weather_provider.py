"""Opt-in Open-Meteo weather lookup with bounded in-process caching."""

from __future__ import annotations

import math
import threading
import time
from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Any

import httpx

from app.config import config

LOCATION_CACHE_SECONDS = 24 * 60 * 60
CURRENT_CACHE_SECONDS = 30 * 60
# Keep a failed/stale scene useful briefly, then return to the neutral fallback.
STALE_CACHE_SECONDS = 2 * 60 * 60
REQUEST_TIMEOUT_SECONDS = 3.5
RETRY_BASE_SECONDS = 30
RETRY_MAX_SECONDS = 15 * 60

FREE_GEOCODING_URL = "https://geocoding-api.open-meteo.com/v1/search"
COMMERCIAL_GEOCODING_URL = "https://customer-geocoding-api.open-meteo.com/v1/search"
FREE_FORECAST_URL = "https://api.open-meteo.com/v1/forecast"
COMMERCIAL_FORECAST_URL = "https://customer-api.open-meteo.com/v1/forecast"


class WeatherUnavailable(RuntimeError):
    """A stable, user-safe weather provider error."""


@dataclass(frozen=True)
class _CacheEntry:
    value: dict[str, Any]
    fresh_until: float
    stale_until: float


_cache: dict[tuple[Any, ...], _CacheEntry] = {}
_failure_count: dict[tuple[Any, ...], int] = {}
_retry_after: dict[tuple[Any, ...], float] = {}
_cache_lock = threading.RLock()


def clear_weather_cache() -> None:
    """Clear provider cache; exposed for isolated regression tests."""
    with _cache_lock:
        _cache.clear()
        _failure_count.clear()
        _retry_after.clear()


def _retry_remaining(key: tuple[Any, ...]) -> int:
    now = time.monotonic()
    with _cache_lock:
        return max(0, int(_retry_after.get(key, 0) - now + 0.999))


def _record_failure(key: tuple[Any, ...]) -> None:
    now = time.monotonic()
    with _cache_lock:
        attempts = min(_failure_count.get(key, 0) + 1, 10)
        _failure_count[key] = attempts
        delay = min(RETRY_BASE_SECONDS * (2 ** (attempts - 1)), RETRY_MAX_SECONDS)
        _retry_after[key] = now + delay
        while len(_retry_after) > 256:
            oldest = next(iter(_retry_after))
            _retry_after.pop(oldest, None)
            _failure_count.pop(oldest, None)


def _clear_failure(key: tuple[Any, ...]) -> None:
    with _cache_lock:
        _failure_count.pop(key, None)
        _retry_after.pop(key, None)


def _mode() -> str:
    value = str(config.OPEN_METEO_MODE or "non_commercial").strip().lower()
    if value not in {"disabled", "non_commercial", "commercial"}:
        raise WeatherUnavailable("天气服务配置无效，请检查服务端 OPEN_METEO_MODE。")
    if value == "disabled":
        raise WeatherUnavailable("天气服务尚未启用。")
    if value == "commercial" and not str(config.OPEN_METEO_API_KEY or "").strip():
        raise WeatherUnavailable("商业天气模式缺少服务端 OPEN_METEO_API_KEY。")
    return value


def _provider_urls(mode: str) -> tuple[str, str, dict[str, str]]:
    if mode == "commercial":
        return (
            COMMERCIAL_GEOCODING_URL,
            COMMERCIAL_FORECAST_URL,
            {"apikey": str(config.OPEN_METEO_API_KEY).strip()},
        )
    return FREE_GEOCODING_URL, FREE_FORECAST_URL, {}


def _cache_get(key: tuple[Any, ...], *, stale: bool = False) -> dict[str, Any] | None:
    now = time.monotonic()
    with _cache_lock:
        entry = _cache.get(key)
        if not entry:
            return None
        expires = entry.stale_until if stale else entry.fresh_until
        if now > expires:
            # A fresh-cache miss must leave the stale copy available while a
            # refresh is in flight. Remove it only after its stale window ends.
            if now > entry.stale_until:
                _cache.pop(key, None)
            return None
        return dict(entry.value)


def _cache_set(key: tuple[Any, ...], value: dict[str, Any], ttl: int, stale_ttl: int) -> None:
    now = time.monotonic()
    with _cache_lock:
        _cache[key] = _CacheEntry(value=dict(value), fresh_until=now + ttl, stale_until=now + stale_ttl)
        # Keep the cache bounded even if many user-selected cities are visited.
        if len(_cache) > 256:
            expired = [item for item, entry in _cache.items() if now > entry.stale_until]
            for item in expired:
                _cache.pop(item, None)
            while len(_cache) > 256:
                _cache.pop(next(iter(_cache)))


async def _fetch_json(
    url: str,
    params: dict[str, Any],
    *,
    transport: httpx.AsyncBaseTransport | None = None,
) -> dict[str, Any]:
    try:
        async with httpx.AsyncClient(
            timeout=httpx.Timeout(REQUEST_TIMEOUT_SECONDS),
            follow_redirects=False,
            transport=transport,
        ) as client:
            response = await client.get(url, params=params)
            response.raise_for_status()
            payload = response.json()
    except (httpx.HTTPError, ValueError) as exc:
        raise WeatherUnavailable("天气服务暂时不可用，请稍后重试。") from exc
    if not isinstance(payload, dict) or payload.get("error") is True:
        raise WeatherUnavailable("天气服务返回了无法识别的数据。")
    return payload


def _finite_number(value: Any) -> float | None:
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        return None
    number = float(value)
    return number if math.isfinite(number) else None


def _weather_text(code: int) -> tuple[str, str]:
    """Return a local scene category and WMO description."""
    if code == 0:
        return "clear", "晴朗"
    if code == 1:
        return "clear", "大致晴朗"
    if code == 2:
        return "cloudy", "局部多云"
    if code == 3:
        return "cloudy", "阴"
    if code == 45:
        return "fog", "雾"
    if code == 48:
        return "fog", "冻雾"
    if code in {51, 53, 55}:
        return "rain", "毛毛雨"
    if code in {56, 57}:
        return "rain", "冻毛毛雨"
    if code in {61, 63, 65}:
        return "rain", "雨"
    if code in {66, 67}:
        return "rain", "冻雨"
    if code in {71, 73, 75, 77}:
        return "snow", "降雪"
    if code in {80, 81, 82}:
        return "rain", "阵雨"
    if code in {85, 86}:
        return "snow", "阵雪"
    if code in {95, 96, 99}:
        return "rain", "雷暴"
    return "neutral", "天气状态未知"


def _validate_coordinates(latitude: float, longitude: float) -> tuple[float, float]:
    lat = _finite_number(latitude)
    lon = _finite_number(longitude)
    if lat is None or lon is None or not -90 <= lat <= 90 or not -180 <= lon <= 180:
        raise WeatherUnavailable("所选位置坐标无效。")
    return lat, lon


async def search_locations(query: str, *, transport: httpx.AsyncBaseTransport | None = None) -> dict[str, Any]:
    text = (query or "").strip()
    if len(text) < 2:
        raise WeatherUnavailable("请输入至少两个字符的城市名。")
    if len(text) > 80:
        raise WeatherUnavailable("城市名不能超过80个字符。")

    mode = _mode()
    key = ("locations", mode, text.casefold())
    cached = _cache_get(key)
    if cached is not None:
        return cached
    if _retry_remaining(key):
        raise WeatherUnavailable("城市服务刚刚连接失败，请稍后重试。")

    geocoding_url, _, auth = _provider_urls(mode)
    try:
        payload = await _fetch_json(
            geocoding_url,
            {"name": text, "count": 6, "language": "zh", "format": "json", **auth},
            transport=transport,
        )
    except WeatherUnavailable:
        _record_failure(key)
        raise
    raw_results = payload.get("results")
    results: list[dict[str, Any]] = []
    if isinstance(raw_results, list):
        for item in raw_results[:6]:
            if not isinstance(item, dict):
                continue
            lat = _finite_number(item.get("latitude"))
            lon = _finite_number(item.get("longitude"))
            name = str(item.get("name") or "").strip()
            if not name or lat is None or lon is None or not -90 <= lat <= 90 or not -180 <= lon <= 180:
                continue
            results.append({
                "id": str(item.get("id") or f"{lat:.4f},{lon:.4f}"),
                "name": name[:120],
                "admin1": str(item.get("admin1") or "")[:120],
                "country": str(item.get("country") or "")[:120],
                "country_code": str(item.get("country_code") or "")[:8],
                "latitude": lat,
                "longitude": lon,
                "timezone": str(item.get("timezone") or "auto"),
            })

    result = {
        "results": results,
        "provider": "Open-Meteo Geocoding",
        "location_attribution": "Location data based on GeoNames",
    }
    _cache_set(key, result, LOCATION_CACHE_SECONDS, LOCATION_CACHE_SECONDS)
    _clear_failure(key)
    return result


async def current_weather(
    latitude: float,
    longitude: float,
    timezone_name: str = "auto",
    *,
    transport: httpx.AsyncBaseTransport | None = None,
    force_refresh: bool = False,
) -> dict[str, Any]:
    lat, lon = _validate_coordinates(latitude, longitude)
    mode = _mode()
    timezone_value = (timezone_name or "auto").strip()
    if not timezone_value or len(timezone_value) > 80:
        timezone_value = "auto"
    key = ("current", mode, round(lat, 2), round(lon, 2), timezone_value)
    if not force_refresh:
        cached = _cache_get(key)
        if cached is not None:
            return {**cached, "cache_state": "fresh"}
    if _retry_remaining(key):
        stale = _cache_get(key, stale=True)
        if stale is not None:
            stale["stale"] = True
            stale["cache_state"] = "stale"
            stale["notice"] = "天气服务刚刚连接失败，暂缓重试并显示缓存天气。"
            return stale
        raise WeatherUnavailable("天气服务刚刚连接失败，请稍后重试。")

    _, forecast_url, auth = _provider_urls(mode)
    params = {
        "latitude": lat,
        "longitude": lon,
        "current": "temperature_2m,relative_humidity_2m,is_day,precipitation,weather_code,wind_speed_10m",
        "temperature_unit": "celsius",
        "wind_speed_unit": "kmh",
        "timezone": timezone_value,
        **auth,
    }
    try:
        payload = await _fetch_json(forecast_url, params, transport=transport)
        current = payload.get("current")
        if not isinstance(current, dict):
            raise WeatherUnavailable("天气服务没有返回当前天气。")
        raw_code = current.get("weather_code")
        code_number = _finite_number(raw_code)
        if code_number is None or not code_number.is_integer() or not 0 <= code_number <= 99:
            condition, description, code = "neutral", "天气状态未知", None
        else:
            code = int(code_number)
            condition, description = _weather_text(code)
        temperature = _finite_number(current.get("temperature_2m"))
        humidity = _finite_number(current.get("relative_humidity_2m"))
        wind = _finite_number(current.get("wind_speed_10m"))
        raw_is_day = _finite_number(current.get("is_day"))
        is_day = bool(int(raw_is_day)) if raw_is_day in {0.0, 1.0} else None
        updated_at = str(current.get("time") or "")[:80]
        if not updated_at:
            raise WeatherUnavailable("天气服务没有返回更新时间。")
        result = {
            "condition": condition,
            "description": description,
            "weather_code": code,
            "temperature_c": temperature,
            "relative_humidity_percent": humidity,
            "wind_speed_kmh": wind,
            "is_day": is_day,
            "timezone": str(payload.get("timezone") or timezone_value),
            "updated_at": updated_at,
            "fetched_at": datetime.now(timezone.utc).isoformat(),
            "stale": False,
            "cache_state": "fresh",
            "attribution": "Weather data by Open-Meteo.com (CC BY 4.0)",
        }
        _cache_set(key, result, CURRENT_CACHE_SECONDS, STALE_CACHE_SECONDS)
        _clear_failure(key)
        return result
    except WeatherUnavailable:
        _record_failure(key)
        stale = _cache_get(key, stale=True)
        if stale is not None:
            stale["stale"] = True
            stale["cache_state"] = "stale"
            stale["notice"] = "天气服务暂时不可用，显示缓存的旧天气。"
            return stale
        raise
