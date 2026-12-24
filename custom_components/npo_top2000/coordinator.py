"""Fetch chart and live playback, resolve positions and seasons."""
from __future__ import annotations
import asyncio
import logging
import re
import unicodedata
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo
from aiohttp import ClientError
from homeassistant.helpers.aiohttp_client import async_get_clientsession
from homeassistant.helpers.update_coordinator import DataUpdateCoordinator
from homeassistant.helpers.storage import Store
from .const import DOMAIN, CHART_URL, LIVE_URL

_LOGGER = logging.getLogger(__name__)
TZ = ZoneInfo("Europe/Amsterdam")

def norm(value):
    text = unicodedata.normalize("NFKD", str(value or "")).casefold()
    return re.sub(r"[^a-z0-9]", "", "".join(c for c in text if not unicodedata.combining(c)))

def parse_time(value):
    if not value:
        return None
    try:
        dt = datetime.fromisoformat(str(value).replace("Z", "+00:00"))
        return dt.replace(tzinfo=TZ) if dt.tzinfo is None else dt.astimezone(TZ)
    except (ValueError, TypeError):
        return None

def track(item):
    if not item:
        return None
    pos = item.get("position") or {}
    song = item.get("track") or {}
    return {"title": song.get("title") or "", "artist": song.get("artist") or "",
            "cover_url": song.get("coverUrl") or "", "position": pos.get("current"),
            "previous_position": pos.get("previous"), "broadcast_time": item.get("broadcastTime")}

def resolve(chart, live, now):
    """Live matching first; scheduled fallback is explicitly marked approximate."""
    if not chart:
        return {"previous": None, "current": None, "next": None, "source": "waiting"}
    ordered = sorted(chart, key=lambda x: int((x.get("position") or {}).get("current") or 0), reverse=True)
    index = None
    source = "schedule"
    plays = (((live or {}).get("data") or {}).get("radioTrackPlays") or {}).get("data") or []
    for play in plays:
        start = parse_time(play.get("from"))
        end = parse_time(play.get("until"))
        # API can lag; only trust a recent track, and never future playback.
        if not start or start > now + timedelta(seconds=20) or now - start > timedelta(minutes=15):
            continue
        if end and end < now - timedelta(seconds=90):
            continue
        # Match op unieke track-ID
        track_id = (play.get("radioTracks") or {}).get("id")

        candidates = [
            i for i, item in enumerate(ordered)
            if track_id and (item.get("track") or {}).get("id") == track_id
        ]
        if candidates:
            index = min(candidates, key=lambda i: abs((parse_time(ordered[i].get("broadcastTime")) or now) - start))
            source = "live"
            break
    if index is None:
        # Chart timestamps are scheduled start times; not guaranteed actual playback.
        eligible = [(i, parse_time(item.get("broadcastTime"))) for i, item in enumerate(ordered)]
        eligible = [i for i, start in eligible if start and start <= now]
        if eligible:
            index = eligible[-1]
    if index is None:
        return {"previous": None, "current": None, "next": track(ordered[0]), "source": source}
    return {"previous": track(ordered[index-1]) if index > 0 else None,
            "current": track(ordered[index]),
            "next": track(ordered[index+1]) if index + 1 < len(ordered) else None,
            "source": source}

class Top2000Coordinator(DataUpdateCoordinator):
    def __init__(self, hass, entry):
        super().__init__(hass, _LOGGER, name="NPO Top 2000", update_interval=timedelta(seconds=20))
        self.entry = entry
        self.chart = []
        self.chart_year = None
        self.last_chart_attempt = None
        self.live = None
        self.store = Store(hass, 1, "npo_top2000_chart")
        self.cache_loaded = False

    async def _get_json(self, url):
        async with async_get_clientsession(self.hass).get(url, timeout=15) as response:
            response.raise_for_status()
            return await response.json(content_type=None)

    async def _async_update_data(self):
        now = datetime.now(TZ)
        year = now.year
        start = datetime(year, 12, 25, tzinfo=TZ)
        end = datetime(year + 1, 1, 1, tzinfo=TZ)
        countdown_start = start - timedelta(days=5)
        if now < countdown_start:
            phase = "offseason"
        elif now < start:
            phase = "countdown"
        elif now < end:
            phase = "live"
        else:
            phase = "offseason"
        next_start = start if now < start else datetime(year + 1, 12, 25, tzinfo=TZ)
        result = {"phase": phase, "next_start": next_start.isoformat(), "year": year,
                  "previous": None, "current": None, "next": None, "source": "waiting"}
        # Read the persisted chart once, including across Home Assistant restarts.
        if not self.cache_loaded:
            self.cache_loaded = True
            cached = await self.store.async_load()
            if isinstance(cached, dict) and cached.get("year") == year and isinstance(cached.get("positions"), list):
                self.chart = cached["positions"]
                self.chart_year = year
        if self.chart_year != year:
            self.chart = []
            self.chart_year = year
            self.last_chart_attempt = None
        # Fetch from December 20 onward, once per year on success.
        # Retry every two hours if unavailable.
        if phase in ("countdown", "live") and not self.chart and (
            self.last_chart_attempt is None or now - self.last_chart_attempt >= timedelta(hours=2)
        ):
            self.last_chart_attempt = now
            settings = {**self.entry.data, **self.entry.options}
            url = settings.get("chart_url", CHART_URL).replace("{year}", str(year))
            try:
                payload = await self._get_json(url)
                positions = payload.get("positions")
                if not isinstance(positions, list) or not positions:
                    raise ValueError("No chart positions")
                self.chart = positions
                await self.store.async_save({"year": year, "positions": positions})
            except (ClientError, asyncio.TimeoutError, ValueError, TypeError) as err:
                _LOGGER.warning("Top 2000 chart fetch failed: %s", err)
        result["chart_ready"] = bool(self.chart)
        result["chart_error"] = phase in ("countdown", "live") and not self.chart
        if phase != "live":
            return result
        settings = {**self.entry.data, **self.entry.options}
        try:
            self.live = await self._get_json(settings.get("live_url", LIVE_URL))
        except (ClientError, asyncio.TimeoutError, ValueError, TypeError) as err:
            _LOGGER.debug("Top 2000 miniplayer unavailable: %s", err)
            self.live = None
        result.update(resolve(self.chart, self.live, now))
        return result
