"""Weather adapter tests use only mock transports and never reach the network."""

import unittest
from unittest.mock import AsyncMock, patch

import httpx
from fastapi import FastAPI, Request
from fastapi.testclient import TestClient
from fastapi.responses import JSONResponse

from app.config import config
from app.services import weather_provider
from app.services.weather_provider import WeatherUnavailable
from app.web.routers.weather import router as weather_router
from app.web.routers.common import ApiError


def _json_response(request: httpx.Request, payload: dict, status: int = 200) -> httpx.Response:
    return httpx.Response(status, json=payload, request=request)


class WeatherProviderTestCase(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        self.mode = config.OPEN_METEO_MODE
        self.api_key = config.OPEN_METEO_API_KEY
        config.OPEN_METEO_MODE = "non_commercial"
        config.OPEN_METEO_API_KEY = ""
        weather_provider.clear_weather_cache()
        self.addCleanup(setattr, config, "OPEN_METEO_MODE", self.mode)
        self.addCleanup(setattr, config, "OPEN_METEO_API_KEY", self.api_key)
        self.addCleanup(weather_provider.clear_weather_cache)

    async def test_disabled_and_commercial_without_key_fail_before_request(self):
        config.OPEN_METEO_MODE = "disabled"
        with self.assertRaisesRegex(WeatherUnavailable, "尚未启用"):
            await weather_provider.search_locations("上海")

        config.OPEN_METEO_MODE = "commercial"
        with self.assertRaisesRegex(WeatherUnavailable, "缺少服务端"):
            await weather_provider.current_weather(31.2, 121.5)

    async def test_geocoding_is_bounded_mapped_cached_and_attributed(self):
        calls = []

        def handler(request: httpx.Request):
            calls.append(request)
            results = [
                {"id": index, "name": f"城市{index}", "latitude": 31.2, "longitude": 121.5,
                 "admin1": "上海", "country": "中国", "country_code": "CN", "timezone": "Asia/Shanghai"}
                for index in range(8)
            ]
            return _json_response(request, {"results": results})

        transport = httpx.MockTransport(handler)
        first = await weather_provider.search_locations(" 上海 ", transport=transport)
        second = await weather_provider.search_locations("上海", transport=transport)

        self.assertEqual(len(calls), 1)
        self.assertEqual(len(first["results"]), 6)
        self.assertEqual(first, second)
        self.assertEqual(first["results"][0]["timezone"], "Asia/Shanghai")
        self.assertIn("GeoNames", first["location_attribution"])

    async def test_commercial_provider_uses_customer_endpoints_and_server_key(self):
        config.OPEN_METEO_MODE = "commercial"
        config.OPEN_METEO_API_KEY = "server-test-key"
        requests = []

        def handler(request: httpx.Request):
            requests.append(request)
            if "geocoding" in request.url.host:
                return _json_response(request, {"results": []})
            return _json_response(request, {"current": {"time": "2026-09-25T10:00", "weather_code": 0}})

        transport = httpx.MockTransport(handler)
        await weather_provider.search_locations("上海", transport=transport)
        await weather_provider.current_weather(31.2, 121.5, transport=transport)

        self.assertTrue(all(request.url.host.startswith("customer-") for request in requests))
        self.assertTrue(all(request.url.params.get("apikey") == "server-test-key" for request in requests))

    async def test_current_weather_normalizes_known_and_unknown_wmo_codes(self):
        for code, condition in ((0, "clear"), (3, "cloudy"), (45, "fog"), (63, "rain"), (71, "snow"), (42, "neutral")):
            with self.subTest(code=code):
                weather_provider.clear_weather_cache()
                transport = httpx.MockTransport(lambda request, code=code: _json_response(request, {
                    "timezone": "Asia/Shanghai",
                    "current": {
                        "time": "2026-09-25T10:00",
                        "temperature_2m": 21.5,
                        "relative_humidity_2m": 48,
                        "wind_speed_10m": 8.2,
                        "is_day": 0 if code == 0 else 1,
                        "weather_code": code,
                    },
                }))
                result = await weather_provider.current_weather(31.2, 121.5, "Asia/Shanghai", transport=transport)
                self.assertEqual(result["condition"], condition)
                self.assertEqual(result["temperature_c"], 21.5)
                self.assertEqual(result["relative_humidity_percent"], 48)
                self.assertEqual(result["is_day"], code != 0)
                self.assertFalse(result["stale"])
                self.assertIn("Open-Meteo", result["attribution"])

    async def test_current_cache_reuses_result_without_second_request(self):
        calls = []

        def handler(request: httpx.Request):
            calls.append(request)
            return _json_response(request, {"current": {"time": "2026-09-25T10:00", "weather_code": 2}})

        transport = httpx.MockTransport(handler)
        first = await weather_provider.current_weather(31.201, 121.501, transport=transport)
        second = await weather_provider.current_weather(31.203, 121.503, transport=transport)

        self.assertEqual(len(calls), 1)
        self.assertEqual(first["condition"], "cloudy")
        self.assertEqual(second["cache_state"], "fresh")

    async def test_current_weather_cache_is_separated_by_timezone(self):
        calls = []

        def handler(request: httpx.Request):
            timezone_name = request.url.params.get("timezone")
            calls.append(timezone_name)
            return _json_response(request, {
                "timezone": timezone_name,
                "current": {"time": "2026-09-25T10:00", "weather_code": 2, "is_day": 1},
            })

        transport = httpx.MockTransport(handler)
        shanghai = await weather_provider.current_weather(31.2, 121.5, "Asia/Shanghai", transport=transport)
        new_york = await weather_provider.current_weather(31.2, 121.5, "America/New_York", transport=transport)
        cached_shanghai = await weather_provider.current_weather(31.2, 121.5, "Asia/Shanghai", transport=transport)

        self.assertEqual(calls, ["Asia/Shanghai", "America/New_York"])
        self.assertEqual(shanghai["timezone"], "Asia/Shanghai")
        self.assertEqual(new_york["timezone"], "America/New_York")
        self.assertEqual(cached_shanghai["cache_state"], "fresh")
        self.assertEqual(cached_shanghai["timezone"], "Asia/Shanghai")

    async def test_provider_local_time_survives_midnight_and_dst_rollover(self):
        responses = [
            ("Asia/Shanghai", "2026-09-25T23:55", 0),
            ("Asia/Shanghai", "2026-09-26T00:05", 0),
            ("America/New_York", "2026-03-08T01:59", 0),
            ("America/New_York", "2026-03-08T03:01", 0),
        ]
        calls = []

        def handler(request: httpx.Request):
            timezone_name, current_time, is_day = responses[len(calls)]
            calls.append((request.url.params.get("timezone"), current_time))
            return _json_response(request, {
                "timezone": timezone_name,
                "current": {"time": current_time, "weather_code": 0, "is_day": is_day},
            })

        transport = httpx.MockTransport(handler)
        results = []
        for timezone_name, _, _ in responses:
            results.append(await weather_provider.current_weather(
                31.2, 121.5, timezone_name, transport=transport, force_refresh=True,
            ))

        self.assertEqual(calls, [(timezone_name, updated_at) for timezone_name, updated_at, _ in responses])
        self.assertEqual([item["updated_at"] for item in results], [updated_at for _, updated_at, _ in responses])
        self.assertEqual([item["timezone"] for item in results], [timezone_name for timezone_name, _, _ in responses])
        self.assertEqual([item["is_day"] for item in results], [is_day == 1 for _, _, is_day in responses])

    async def test_expired_cache_is_returned_as_stale_when_refresh_fails(self):
        now = [1000.0]
        good = httpx.MockTransport(lambda request: _json_response(
            request, {"current": {"time": "2026-09-25T10:00", "weather_code": 1, "temperature_2m": 20}}
        ))
        failing = httpx.MockTransport(lambda request: _json_response(request, {"error": True}, status=503))
        with patch("app.services.weather_provider.time.monotonic", side_effect=lambda: now[0]):
            await weather_provider.current_weather(31.2, 121.5, transport=good)
            now[0] += weather_provider.CURRENT_CACHE_SECONDS + 1
            result = await weather_provider.current_weather(31.2, 121.5, transport=failing, force_refresh=True)

        self.assertTrue(result["stale"])
        self.assertEqual(result["cache_state"], "stale")
        self.assertIn("缓存的旧天气", result["notice"])

    async def test_cache_older_than_two_hours_is_not_returned(self):
        now = [1000.0]
        good = httpx.MockTransport(lambda request: _json_response(
            request, {"current": {"time": "2026-09-25T10:00", "weather_code": 1, "temperature_2m": 20}}
        ))
        failing = httpx.MockTransport(lambda request: _json_response(request, {"error": True}, status=503))
        with patch("app.services.weather_provider.time.monotonic", side_effect=lambda: now[0]):
            await weather_provider.current_weather(31.2, 121.5, transport=good)
            now[0] += weather_provider.STALE_CACHE_SECONDS + 1
            with self.assertRaisesRegex(WeatherUnavailable, "暂时不可用"):
                await weather_provider.current_weather(31.2, 121.5, transport=failing)

    async def test_invalid_coordinates_redirect_and_timeout_fail_safely(self):
        with self.assertRaisesRegex(WeatherUnavailable, "坐标无效"):
            await weather_provider.current_weather(91, 0)

        redirect = httpx.MockTransport(lambda request: httpx.Response(302, headers={"location": "https://example.org"}, request=request))
        with self.assertRaises(WeatherUnavailable):
            await weather_provider.search_locations("上海", transport=redirect)

        timeout = httpx.MockTransport(lambda request: (_ for _ in ()).throw(httpx.ConnectTimeout("timeout", request=request)))
        with self.assertRaisesRegex(WeatherUnavailable, "暂时不可用"):
            await weather_provider.search_locations("杭州", transport=timeout)

    async def test_provider_failures_use_exponential_backoff_without_repeating_calls(self):
        now = [100.0]
        calls = []

        def handler(request: httpx.Request):
            calls.append(request)
            return _json_response(request, {"error": True}, status=503)

        transport = httpx.MockTransport(handler)
        key = ("locations", "non_commercial", "广州")
        with patch("app.services.weather_provider.time.monotonic", side_effect=lambda: now[0]):
            with self.assertRaises(WeatherUnavailable):
                await weather_provider.search_locations("广州", transport=transport)
            self.assertEqual(weather_provider._retry_remaining(key), weather_provider.RETRY_BASE_SECONDS)

            with self.assertRaisesRegex(WeatherUnavailable, "稍后重试"):
                await weather_provider.search_locations("广州", transport=transport)
            self.assertEqual(len(calls), 1)

            now[0] += weather_provider.RETRY_BASE_SECONDS + 1
            with self.assertRaises(WeatherUnavailable):
                await weather_provider.search_locations("广州", transport=transport)
            self.assertEqual(weather_provider._retry_remaining(key), weather_provider.RETRY_BASE_SECONDS * 2)
            self.assertEqual(len(calls), 2)


class WeatherRouterTestCase(unittest.TestCase):
    def setUp(self):
        self.mode = config.OPEN_METEO_MODE
        config.OPEN_METEO_MODE = "disabled"
        self.app = FastAPI()

        @self.app.exception_handler(ApiError)
        async def handle_api_error(_request: Request, exc: ApiError):
            return JSONResponse(status_code=exc.status, content={"ok": False, "data": None, "error": exc.message})

        self.app.include_router(weather_router, prefix="/api/v1")
        self.client = TestClient(self.app)

    def tearDown(self):
        self.client.close()
        config.OPEN_METEO_MODE = self.mode

    def test_weather_api_uses_standard_envelope_and_disabled_status(self):
        response = self.client.post("/api/v1/environment/weather", json={"latitude": 31.2, "longitude": 121.5})
        self.assertEqual(response.status_code, 503)
        self.assertFalse(response.json()["ok"])
        self.assertIn("尚未启用", response.json()["error"])

    def test_coordinate_bounds_are_rejected_before_provider_call(self):
        response = self.client.post("/api/v1/environment/weather", json={"latitude": 91, "longitude": 0})
        self.assertEqual(response.status_code, 422)

    def test_selected_city_timezone_is_forwarded_to_weather_provider(self):
        with patch("app.web.routers.weather.current_weather", new_callable=AsyncMock) as current_weather:
            current_weather.return_value = {"timezone": "America/New_York", "updated_at": "2026-03-08T03:01"}
            response = self.client.post("/api/v1/environment/weather", json={
                "latitude": 40.7,
                "longitude": -74.0,
                "timezone": "America/New_York",
            })

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["data"]["timezone"], "America/New_York")
        current_weather.assert_awaited_once_with(40.7, -74.0, "America/New_York")


if __name__ == "__main__":
    unittest.main()
