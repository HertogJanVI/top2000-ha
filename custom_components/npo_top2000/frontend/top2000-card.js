/* Bundled NPO Top 2000 Lovelace card, no external dependencies. */
const TAG = "npo-top2000-card";
const DEFAULTS = {
  status_entity: "sensor.npo_top_2000_status",
  previous_entity: "sensor.npo_top_2000_vorige_nummer",
  current_entity: "sensor.npo_top_2000_huidig_nummer",
  next_entity: "sensor.npo_top_2000_volgende_nummer",
  title: "NPO Radio 2 Top 2000",
  preview_mode: "auto",
  layout: "horizontal",
  show_title: true
};
const DEMO = {
  previous: {title:"Fix You",artist:"Coldplay",position:4,previous_position:5,cover_url:"https://npo-artistdb.b-cdn.net/images/1ff6ec5c-fe41-4917-9725-216baac1a578__Fix-You.jpg?aspect_ratio=501%3A500&width=500&height=500"},
  current: {title:"Hotel California",artist:"Eagles",position:3,previous_position:3,cover_url:""},
  next: {title:"Piano Man",artist:"Billy Joel",position:2,previous_position:1,cover_url:"https://npo-artistdb.b-cdn.net/images/127133aa-01dc-4340-a43b-0ec048c577dc__Piano-Man.jpg?aspect_ratio=501%3A500&width=500&height=500"}
};
const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;"}[c]));
class Top2000Card extends HTMLElement {
  static getStubConfig() { return {...DEFAULTS}; }
  static getConfigElement() { return document.createElement("npo-top2000-card-editor"); }
  setConfig(config) { this.config = {...DEFAULTS, ...config}; this._lastRenderSignature = null; this.render(); }
  set hass(value) { this._hass = value; this.render(); }
  connectedCallback() {
    if (!this._timer) this._timer = setInterval(() => this.render(), 1000);
    if (!this._observer && typeof ResizeObserver !== "undefined") {
      this._observer = new ResizeObserver(() => this.dispatchEvent(new Event("card-size-changed", {bubbles:true,composed:true})));
      this._observer.observe(this);
    }
    this.render();
  }
  disconnectedCallback() { clearInterval(this._timer); this._timer = null; this._observer?.disconnect(); this._observer = null; }
  getCardSize() { return Math.max(2, Math.ceil((this.getBoundingClientRect().height || 180) / 50)); }
  getGridOptions() { return {columns: 12, rows: "auto", min_columns: 4, min_rows: 2}; }
  item(id, label, featured, demoKey) {
    const entity = this._hass?.states[id];
    const a = demoKey ? DEMO[demoKey] : (entity?.attributes || {});
    if (!a.title) return `<section class="song ${featured ? "featured" : ""}"><div class="label">${label}</div><div class="empty">Nog geen nummer beschikbaar</div></section>`;
    const currentRank = Number(a.position);
    const oldRank = Number(a.previous_position);
    const validOld = Number.isFinite(oldRank) && oldRank > 0;
    const delta = validOld ? oldRank - currentRank : null;
    const movement = !validOld ? `<span class="new">NIEUW</span>` : delta > 0 ? `<span class="up" aria-label="Gestegen">▲</span>` : delta < 0 ? `<span class="down" aria-label="Gedaald">▼</span>` : `<span class="same" aria-label="Gelijk gebleven">━</span>`;
    const oldLabel = validOld && delta !== 0 ? `<span class="old">#${esc(a.previous_position)}</span>` : "";
    const cover = /^https:\/\//i.test(a.cover_url || "") ? `<img loading="lazy" src="${esc(a.cover_url)}" alt="Albumhoes">` : `<div class="no-cover">♫</div>`;
    return `<section class="song ${featured ? "featured" : ""}"><div class="label">${label}</div>${cover}<div class="rank">#${esc(a.position)} ${movement} ${oldLabel}</div><div class="details"><div class="title">${esc(a.title)}</div><div class="artist">${esc(a.artist)}</div></div></section>`;
  }
  render() {
    if (!this.config) return;
    if (!this.shadowRoot) this.attachShadow({mode:"open"});
    const status = this._hass?.states[this.config.status_entity];
    const preview = this.config.preview_mode || "auto";
    const phase = preview === "auto" ? (status?.state || "waiting") : preview;
    const start = new Date(status?.attributes?.next_start || "");
    const valid = Number.isFinite(start.getTime());
    const daysUntil = preview === "countdown" ? 2*86400000 + 4*3600000 + 25*60000 + 12*1000 : (valid ? Math.max(0, start.getTime() - Date.now()) : 0);
    const days = Math.floor(daysUntil / 86400000);
    const hours = Math.floor(daysUntil / 3600000) % 24;
    const minutes = Math.floor(daysUntil / 60000) % 60;
    const seconds = Math.floor(daysUntil / 1000) % 60;
    const two = n => String(n).padStart(2,"0");
    let body;
    if (preview === "auto" && (phase === "live" || phase === "countdown") && status?.attributes?.chart_error) {
      body = `<div class="message"><div class="note">!</div><p>De Top 2000-lijst kon nog niet worden opgehaald.</p><p class="sub">Nieuwe poging binnen maximaal 2 uur. Controleer de API-URL en Home Assistant-logboeken.</p></div>`;
    } else if (phase === "live") {
      body = `<div class="songs">${this.item(this.config.previous_entity,"ZOJUIST",false,preview === "live" ? "previous" : null)}${this.item(this.config.current_entity,"SPEELT NU",true,preview === "live" ? "current" : null)}${this.item(this.config.next_entity,"HIERNA",false,preview === "live" ? "next" : null)}</div><div class="foot">${preview === "live" ? "PREVIEW: sample tracks, not live data" : status?.attributes?.source === "schedule" ? "Volgens uitzendschema (benadering)" : status?.attributes?.source === "live" ? "Gebaseerd op actuele NPO-afspeelinformatie" : "Wachten op lijstgegevens"}</div>`;
    } else if (phase === "countdown" && (valid || preview === "countdown")) {
      body = `<div class="message"><div class="eyebrow">HET BEGINT BIJNA</div><div class="count">${days}<small>d</small> ${two(hours)}<small>u</small> ${two(minutes)}<small>m</small> ${two(seconds)}<small>s</small></div><p>25 december om 00:00 begint de Top 2000.</p></div>`;
    } else if (phase === "offseason") {
      body = `<div class="message"><div class="note">♫</div><p>De Top 2000 begint weer op <strong>25 december om 00:00</strong>.</p><p class="sub">Vanaf 20 december verschijnt hier de aftelling.</p></div>`;
    } else {
      body = `<div class="message"><p>Wachten op de Top 2000-integratie…</p><p class="sub">Controleer de status-entiteit in de kaartinstellingen.</p></div>`;
    }
    // Avoid recreating album <img> nodes on every coordinator or clock update.
    // Countdown still updates every second; live layout only changes on track data changes.
    const signature = `${phase}|${preview}|${this.config.title}|${this.config.show_title}|${this.config.layout}|${body}`;
    if (signature === this._lastRenderSignature) return;
    this._lastRenderSignature = signature;
    this.shadowRoot.innerHTML = `<style>
      :host {display:block;color:var(--primary-text-color,#f4f4f4)}
      ha-card {display:block;overflow:hidden;background:var(--ha-card-background,var(--card-background-color,#1b2532));border-radius:var(--ha-card-border-radius,16px);padding:18px;box-sizing:border-box}
      h2 {margin:0 0 15px;font-size:19px;font-weight:750;letter-spacing:.2px}
      .songs {display:grid;grid-template-columns:1fr 1.25fr 1fr;gap:12px;align-items:stretch}
      .vertical .songs {display:flex;flex-direction:column;gap:8px}
      .vertical .song {display:grid;grid-template-columns:90px minmax(54px,auto) minmax(0,1fr);grid-template-rows:auto 1fr;align-items:center;text-align:left;gap:4px 12px;padding:9px}
      .vertical .label {grid-column:1/-1;margin:0;font-size:10px}
      .vertical .song img,.vertical .song .no-cover {grid-column:1;grid-row:2;width:90px;height:90px;max-width:100%;margin:0}
      .vertical .rank {grid-column:2;grid-row:2;margin:0;white-space:nowrap}
      .vertical .details {grid-column:3;grid-row:2;min-width:0}
      .vertical .title {font-size:15px}
      .vertical .rank .old {display:block;margin-left:0}
      @media(max-width:420px){.vertical .song {grid-template-columns:64px minmax(48px,auto) minmax(0,1fr);gap:4px 7px}.vertical .song img,.vertical .song .no-cover{width:64px;height:64px}.vertical .title{font-size:12px}.vertical .rank{font-size:12px}}
      .song {background:color-mix(in srgb,var(--primary-text-color,#fff) 5%,transparent);border-radius:12px;padding:12px;min-width:0;text-align:center}
      .song.featured {background:color-mix(in srgb,var(--primary-color,#03a9f4) 15%,transparent);outline:1px solid var(--primary-color,#03a9f4)}
      .label {font-size:11px;font-weight:800;letter-spacing:1.4px;margin-bottom:10px;opacity:.8}
      img,.no-cover {display:block;aspect-ratio:1;object-fit:cover;width:100%;max-width:180px;border-radius:8px;margin:0 auto 11px;background:#344150}
      .no-cover {display:grid;place-items:center;font-size:55px}
      .title {font-size:15px;font-weight:750;overflow-wrap:anywhere;line-height:1.25}
      .artist {font-size:13px;opacity:.75;margin-top:4px;overflow-wrap:anywhere}
      .rank {font-weight:800;margin-top:12px;font-size:14px}
      .rank .up {color:#2eaf62;margin-left:5px}.rank .down {color:#e05252;margin-left:5px}.rank .same {color:#999;margin-left:5px}.rank .new {color:#2eaf62;font-size:11px;margin-left:5px}.rank .old {font-weight:400;color:var(--secondary-text-color,#999);font-size:12px;margin-left:5px}
      .empty {padding:35px 0;opacity:.65;font-size:13px}
      .message {text-align:center;padding:30px 10px 34px}
      .message p {font-size:16px;margin:10px 0}.message .sub {font-size:13px;opacity:.7}
      .note {font-size:52px;color:var(--primary-color,#03a9f4)}
      .eyebrow {font-size:12px;letter-spacing:2px;font-weight:800;opacity:.7}
      .count {font-size:clamp(23px,5vw,43px);font-weight:800;margin:15px 0;font-variant-numeric:tabular-nums}
      .count small {font-size:12px;opacity:.7;margin-right:7px}
      .foot {text-align:right;font-size:11px;opacity:.65;margin-top:12px}
      @media(max-width:480px){ha-card{padding:12px}.songs{gap:6px}.song{padding:7px}.title{font-size:12px}.artist,.rank{font-size:11px}.rank .old{font-size:10px}.label{font-size:9px;letter-spacing:0}.message{padding:25px 0}}
    </style><ha-card class="${this.config.layout === "vertical" ? "vertical" : "horizontal"}">${this.config.show_title ? `<h2>${esc(this.config.title)}</h2>` : ""}${body}</ha-card>`;
  }
}
class Top2000Editor extends HTMLElement {
  setConfig(config) { this.config = {...DEFAULTS,...config}; this.render(); }
  set hass(hass) { this._hass = hass; this.render(); }
  render() {
    if (!this.config) return;
    if (!this.shadowRoot) this.attachShadow({mode:"open"});
    const fields = [["title","Titel"],["status_entity","Status-entiteit"],["previous_entity","Vorig nummer"],["current_entity","Huidig nummer"],["next_entity","Volgend nummer"]];
    this.shadowRoot.innerHTML = `<style>label{display:block;margin:12px 0;font-size:13px}input,select{display:block;box-sizing:border-box;width:100%;padding:9px;border:1px solid var(--divider-color,#888);border-radius:6px;background:var(--card-background-color,#fff);color:var(--primary-text-color,#222)}</style><label>Preview mode<select data-key="preview_mode"><option value="auto">Automatic (live data)</option><option value="live">Live layout (sample tracks)</option><option value="countdown">Countdown preview</option><option value="offseason">Off-season preview</option></select></label><small>Preview uses sample tracks only. Select Automatic again before saving your final dashboard.</small><label>Layout<select data-key="layout"><option value="horizontal">Horizontal (three columns)</option><option value="vertical">Vertical (three rows)</option></select></label><label><input type="checkbox" data-key="show_title"> Show card title</label>${fields.map(([key,label])=>`<label>${label}<input data-key="${key}" value="${esc(this.config[key])}"></label>`).join("")}`;
    this.shadowRoot.querySelector('[data-key="preview_mode"]').value = this.config.preview_mode || "auto";
    this.shadowRoot.querySelector('[data-key="layout"]').value = this.config.layout || "horizontal";
    this.shadowRoot.querySelector('[data-key="show_title"]').checked = this.config.show_title !== false;
    this.shadowRoot.querySelectorAll("input,select").forEach(input => input.addEventListener("change", event => {
      const key = event.target.dataset.key;
      this.config = {...this.config,[key]:event.target.type === "checkbox" ? event.target.checked : event.target.value};
      this.dispatchEvent(new CustomEvent("config-changed",{detail:{config:this.config},bubbles:true,composed:true}));
    }));
  }
}
if (!customElements.get(TAG)) customElements.define(TAG,Top2000Card);
if (!customElements.get("npo-top2000-card-editor")) customElements.define("npo-top2000-card-editor",Top2000Editor);
window.customCards = window.customCards || [];
if (!window.customCards.some(card => card.type === TAG)) window.customCards.push({type:TAG,name:"NPO Top 2000",description:"Nu, zojuist en hierna, met aftelling",preview:true});
