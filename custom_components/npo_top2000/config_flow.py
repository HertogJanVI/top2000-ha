"""UI setup and editable endpoints."""
import voluptuous as vol
from homeassistant import config_entries
from .const import DOMAIN, CHART_URL, LIVE_URL

class Top2000ConfigFlow(config_entries.ConfigFlow, domain=DOMAIN):
    VERSION = 1

    async def async_step_user(self, user_input=None):
        if user_input is not None:
            await self.async_set_unique_id(DOMAIN)
            self._abort_if_unique_id_configured()
            return self.async_create_entry(title="NPO Top 2000", data=user_input)
        return self.async_show_form(step_id="user", data_schema=vol.Schema({
            vol.Required("chart_url", default=CHART_URL): str,
            vol.Required("live_url", default=LIVE_URL): str,
        }))

    @staticmethod
    def async_get_options_flow(config_entry):
        return Top2000OptionsFlow()

class Top2000OptionsFlow(config_entries.OptionsFlow):
    async def async_step_init(self, user_input=None):
        if user_input is not None:
            return self.async_create_entry(title="", data=user_input)
        values = {**self.config_entry.data, **self.config_entry.options}
        return self.async_show_form(step_id="init", data_schema=vol.Schema({
            vol.Required("chart_url", default=values.get("chart_url", CHART_URL)): str,
            vol.Required("live_url", default=values.get("live_url", LIVE_URL)): str,
        }))
