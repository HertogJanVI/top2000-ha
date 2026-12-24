"""NPO Top 2000 integration and bundled dashboard card."""
from pathlib import Path
import logging
from homeassistant.components.http import StaticPathConfig
from homeassistant.components.frontend import add_extra_js_url
from .const import DOMAIN, CARD_PATH
from .coordinator import Top2000Coordinator

_LOGGER = logging.getLogger(__name__)

async def async_setup(hass, config):
    hass.data.setdefault(DOMAIN, {})
    return True

async def _register_card(hass):
    state = hass.data[DOMAIN]
    if state.get("card_registered"):
        return
    await hass.http.async_register_static_paths([StaticPathConfig("/npo_top2000", str(Path(__file__).parent / "frontend"), False)])
    url = f"{CARD_PATH}?v=0.1.3"
    lovelace = hass.data.get("lovelace")
    resources = getattr(lovelace, "resources", None)
    registered = False
    if resources is not None and hasattr(resources, "async_create_item"):
        try:
            if not getattr(resources, "loaded", True):
                await resources.async_load()
            items = list(resources.async_items())
            existing = next((x for x in items if CARD_PATH in x.get("url", "")), None)
            if existing:
                if existing.get("url") != url:
                    await resources.async_update_item(existing["id"], {"url": url, "res_type": "module"})
            else:
                await resources.async_create_item({"url": url, "res_type": "module"})
            registered = True
        except Exception:
            _LOGGER.warning("Could not register card as Lovelace resource", exc_info=True)
    if not registered:
        add_extra_js_url(hass, url)
    state["card_registered"] = True

async def async_setup_entry(hass, entry):
    await _register_card(hass)
    coordinator = Top2000Coordinator(hass, entry)
    await coordinator.async_refresh()
    hass.data[DOMAIN][entry.entry_id] = coordinator
    entry.async_on_unload(entry.add_update_listener(_options_updated))
    await hass.config_entries.async_forward_entry_setups(entry, ["sensor"])
    return True

async def _options_updated(hass, entry):
    await hass.config_entries.async_reload(entry.entry_id)

async def async_unload_entry(hass, entry):
    ok = await hass.config_entries.async_unload_platforms(entry, ["sensor"])
    if ok:
        hass.data[DOMAIN].pop(entry.entry_id, None)
    return ok
