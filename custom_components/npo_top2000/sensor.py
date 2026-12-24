"""Status and track sensors."""
from homeassistant.components.sensor import SensorEntity
from homeassistant.helpers.update_coordinator import CoordinatorEntity
from .const import DOMAIN

async def async_setup_entry(hass, entry, async_add_entities):
    coordinator = hass.data[DOMAIN][entry.entry_id]
    async_add_entities([Top2000Sensor(coordinator, entry, kind) for kind in ("status", "previous", "current", "next")])

class Top2000Sensor(CoordinatorEntity, SensorEntity):
    _attr_has_entity_name = True
    def __init__(self, coordinator, entry, kind):
        super().__init__(coordinator)
        self.kind = kind
        self._attr_unique_id = f"{entry.entry_id}_{kind}"
        self._attr_name = {"status":"Status", "previous":"Vorige nummer", "current":"Huidig nummer", "next":"Volgende nummer"}[kind]
        self._attr_icon = "mdi:music" if kind != "status" else "mdi:radio"
        self._attr_device_info = {"identifiers": {(DOMAIN, "npo_top2000")}, "name": "NPO Top 2000", "manufacturer": "NPO Radio 2"}
    @property
    def native_value(self):
        data = self.coordinator.data or {}
        if self.kind == "status":
            return data.get("phase", "waiting")
        item = data.get(self.kind)
        return item.get("title") if item else None
    @property
    def extra_state_attributes(self):
        data = self.coordinator.data or {}
        if self.kind == "status":
            return {"next_start": data.get("next_start"), "year": data.get("year"), "source": data.get("source"), "chart_ready": data.get("chart_ready", False), "chart_error": data.get("chart_error", False)}
        return data.get(self.kind) or {}
