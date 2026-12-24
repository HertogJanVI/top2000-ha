# NPO Top 2000 voor Home Assistant

Custom integratie inclusief Lovelace-kaart, zonder button-card of andere afhankelijkheden.

## Installatie
1. Pak het ZIP-bestand uit.
2. Kopieer `custom_components/npo_top2000` naar `/config/custom_components/npo_top2000` in Home Assistant.
3. Herstart Home Assistant.
4. Ga naar **Instellingen > Apparaten en diensten > Integratie toevoegen > NPO Top 2000**.
5. Laat beide API-adressen op de standaardwaarden staan, of wijzig ze.
6. Open een dashboard in bewerkmodus, kies **Kaart toevoegen**, zoek **NPO Top 2000** en selecteer de kaart. De kaart heeft een visuele editor en voorbeeldweergave.

Als de kaart niet in de lijst verschijnt: herlaad de browser geforceerd. Controleer onder **Instellingen > Dashboards > Bronnen** of `/npo_top2000/top2000-card.js?v=0.1.0` als JavaScript-module geregistreerd is. Voor YAML dashboards kan handmatige bronregistratie nodig zijn.

## Entiteiten
De integratie maakt vier sensoren: Status, Vorige nummer, Huidig nummer en Volgende nummer. De standaardnamen van de entiteiten zijn doorgaans:
- `sensor.npo_top_2000_status`
- `sensor.npo_top_2000_vorige_nummer`
- `sensor.npo_top_2000_huidig_nummer`
- `sensor.npo_top_2000_volgende_nummer`

Controleer de echte entity-ID's onder Apparaten en diensten. Als ze afwijken, kies ze in de visuele kaarteditor.

## Gedrag
- 1 januari t/m 19 december: melding dat de Top 2000 op 25 december terugkeert.
- 20 december t/m 24 december: live aftelling naar 25 december 00:00 Nederlandse tijd.
- 25 december 00:00 t/m 31 december 23:59:59: trackweergave.
- De actuele miniplayer wordt elke 20 seconden opgevraagd tijdens het evenement.
- De hitlijst wordt vanaf 20 december eenmaal per jaar opgehaald en persistent opgeslagen. Bij mislukken wordt iedere 2 uur opnieuw geprobeerd. De kaart toont dan een foutmelding in plaats van de aftelling.
- De integratie zoekt het actuele nummer eerst op artiest/titel in de miniplayer en valt anders terug op geplande uitzendtijden. Bij een fallback vermeldt de kaart dat het een benadering is.
- De API-URL voor de hitlijst bevat `{year}`, dat automatisch door het huidige jaar wordt vervangen. De adressen zijn later aanpasbaar via **Configureren**.

## Grenzen
- De miniplayer kan achterlopen of een andere versie van een tracknaam gebruiken. Dan is de geplande tijd de fallback, niet een gegarandeerd actuele track.
- De jaarlijst blijft via Home Assistant storage beschikbaar na een herstart.
- Een installatie via HACS vereist publicatie van de map in een GitHub-repository. Dit ZIP-bestand is direct handmatig installeerbaar, maar is nog geen gepubliceerde HACS-repository.
- Niet getest op een draaiende Home Assistant-instantie. Wel is de code syntactisch gecontroleerd.

## GitHub / HACS updates
Publiceer de inhoud van deze ZIP in de **root** van een GitHub-repository, bijvoorbeeld `npo-top2000-ha`. Voeg die repository in HACS toe als **Custom repository**, type **Integration**. Maak een GitHub-release met tag `v0.1.0`. Voor volgende updates verhoog je de versie in `manifest.json` (bijvoorbeeld `0.1.1`) en maak je een nieuwe release/tag `v0.1.1`. HACS kan dan de update aanbieden. De ingebouwde kaart wordt met de integratie mee bijgewerkt.

## Card preview
Open dashboard editing > edit NPO Top 2000 card > Preview mode. Choose Live layout, Countdown or Off-season. Live layout uses sample tracks and never changes the actual sensors. Switch back to Automatic before saving the final dashboard.
