"use strict";

const Sensors = {
  _sensors: [],
  _history: {},
  _refreshTimer: null,
  _refreshInterval: 30000,

  async render(container) {
    container.innerHTML = `
      <div class="page-header">
        <h1 class="page-title">Sensor Dashboard</h1>
        <div style="display:flex;align-items:center;gap:0.6rem">
          <span id="sensor-refresh-status" style="font-size:0.75rem;color:var(--text-muted)"></span>
          <button class="btn btn-secondary btn-sm" onclick="Sensors.refresh()">↻ Refresh</button>
          <button class="btn btn-primary btn-sm" onclick="Sensors.showApiModal()">API Setup</button>
        </div>
      </div>

      <div id="sensor-cards" class="stats-grid" style="margin-bottom:1.25rem">
        ${[1,2,3,4].map(()=>`<div class="stat-card skeleton" style="height:110px"></div>`).join('')}
      </div>

      <div id="sensor-sparklines" class="content-grid" style="margin-bottom:1.25rem"></div>

      <div class="card">
        <div class="card-header">
          <span class="card-title">Recent Readings</span>
          <select id="sensor-filter" class="form-control" style="width:auto;font-size:0.82rem" onchange="Sensors.renderTable()">
            <option value="">All sensors</option>
          </select>
        </div>
        <div id="sensor-table"></div>
      </div>`;

    await this.loadData();
    this._startRefresh();
  },

  _startRefresh() {
    if (this._refreshTimer) clearInterval(this._refreshTimer);
    this._refreshTimer = setInterval(() => this.refresh(), this._refreshInterval);
  },

  async refresh() {
    const el = document.getElementById('sensor-refresh-status');
    if (el) el.textContent = 'Refreshing…';
    await this.loadData();
    if (el) el.textContent = 'Updated ' + new Date().toLocaleTimeString();
  },

  async loadData() {
    try {
      this._sensors = await App.api('/api/sensors');

      // Populate filter dropdown
      const sel = document.getElementById('sensor-filter');
      if (sel) {
        const cur = sel.value;
        sel.innerHTML = `<option value="">All sensors</option>` +
          this._sensors.map(s=>`<option value="${s.id}" ${cur===s.id?'selected':''}>${s.name||s.id}</option>`).join('');
      }

      this.renderCards();

      // Load history for all sensors in parallel (last 24 readings each)
      await Promise.all(this._sensors.map(async s => {
        try {
          const data = await App.api(`/api/sensors/data?sensor_id=${encodeURIComponent(s.id)}&limit=24`);
          this._history[s.id] = Array.isArray(data) ? data.reverse() : [];
        } catch(e) { this._history[s.id] = []; }
      }));

      this.renderSparklines();
      this.renderTable();
    } catch(e) {
      document.getElementById('sensor-cards').innerHTML =
        `<div style="grid-column:1/-1;color:var(--red-400);padding:1rem">Error loading sensors: ${e.message}</div>`;
    }
  },

  _sensorMeta(type) {
    const map = {
      soil_moisture: { icon:'💧', label:'Soil Moisture', color:'var(--blue-400)',  warn:[null,30], ideal:[40,70] },
      temperature:   { icon:'🌡️', label:'Temperature',   color:'var(--orange-400)',warn:[null,32], ideal:[60,85] },
      humidity:      { icon:'🌫️', label:'Humidity',       color:'var(--green-400)', warn:[null,30], ideal:[40,70] },
      light:         { icon:'☀️', label:'Light',          color:'var(--yellow-400)',warn:[null,500],ideal:[2000,80000] },
    };
    return map[type] || { icon:'📡', label: type, color:'var(--text-muted)', warn:[], ideal:[] };
  },

  _statusColor(type, val) {
    const m = this._sensorMeta(type);
    if (m.warn[0] !== null && val < m.warn[0]) return 'var(--red-400)';
    if (m.warn[1] !== null && val < m.warn[1]) return 'var(--yellow-400)';
    return m.color;
  },

  _lastSeen(ts) {
    if (!ts) return 'Never';
    const diff = Date.now() - new Date(ts).getTime();
    const m = Math.floor(diff/60000);
    if (m < 1) return 'Just now';
    if (m < 60) return `${m}m ago`;
    const h = Math.floor(m/60);
    if (h < 24) return `${h}h ago`;
    return `${Math.floor(h/24)}d ago`;
  },

  renderCards() {
    const el = document.getElementById('sensor-cards');
    if (!el) return;
    if (!this._sensors.length) {
      el.innerHTML = `<div class="empty-state" style="grid-column:1/-1">
        <div style="font-size:2rem;margin-bottom:0.5rem">📡</div>
        <h3>No sensors connected</h3>
        <p style="color:var(--text-muted);font-size:0.85rem;max-width:340px;text-align:center">
          POST data to <code style="background:var(--surface-2);padding:1px 5px;border-radius:4px">/api/sensors/data</code> 
          with your ESP32 to register a sensor automatically.
        </p>
        <button class="btn btn-secondary btn-sm" style="margin-top:0.5rem" onclick="Sensors.showApiModal()">View API Docs</button>
      </div>`;
      return;
    }

    el.innerHTML = this._sensors.map(s => {
      const meta = this._sensorMeta(s.sensor_type);
      const lr = s.latest_reading;
      const val  = lr ? parseFloat(lr.value).toFixed(1) : '—';
      const unit = lr ? (lr.unit || '') : '';
      const color = lr ? this._statusColor(s.sensor_type, parseFloat(lr.value)) : 'var(--text-muted)';
      const active = s.is_active !== 0;
      return `
        <div class="stat-card" style="position:relative;cursor:default">
          <div style="position:absolute;top:0.6rem;right:0.7rem;width:8px;height:8px;border-radius:50%;background:${active?'var(--green-400)':'var(--text-muted)'}"></div>
          <div class="stat-label" style="display:flex;align-items:center;gap:0.35rem">
            <span>${meta.icon}</span>
            <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:130px" title="${s.name||s.id}">${s.name||s.id}</span>
          </div>
          <div class="stat-value" style="color:${color};font-size:1.6rem">${val}<span style="font-size:0.85rem;font-weight:400;margin-left:2px">${unit}</span></div>
          <div class="stat-sub" style="display:flex;justify-content:space-between">
            <span>${meta.label}</span>
            <span style="color:var(--text-muted)">${this._lastSeen(lr?.timestamp || s.last_reading_at)}</span>
          </div>
          ${s.location_description?`<div style="font-size:0.68rem;color:var(--text-muted);margin-top:0.2rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${s.location_description}</div>`:''}
        </div>`;
    }).join('');
  },

  renderSparklines() {
    const el = document.getElementById('sensor-sparklines');
    if (!el || !this._sensors.length) { if(el) el.innerHTML=''; return; }

    el.innerHTML = this._sensors.map(s => {
      const history = this._history[s.id] || [];
      const meta = this._sensorMeta(s.sensor_type);
      const vals = history.map(r => parseFloat(r.value));
      const unit = history[0]?.unit || '';

      const sparkSvg = this._sparkline(vals, meta.color);

      const avg = vals.length ? (vals.reduce((a,b)=>a+b,0)/vals.length).toFixed(1) : '—';
      const min = vals.length ? Math.min(...vals).toFixed(1) : '—';
      const max = vals.length ? Math.max(...vals).toFixed(1) : '—';

      return `
        <div class="card" style="padding:1rem">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:0.6rem">
            <div style="font-weight:700;font-size:0.9rem">${meta.icon} ${s.name||s.id}</div>
            <div style="font-size:0.72rem;color:var(--text-muted)">${history.length} readings · last 24</div>
          </div>
          ${vals.length ? `
            ${sparkSvg}
            <div style="display:flex;justify-content:space-between;margin-top:0.5rem;font-size:0.75rem;color:var(--text-muted)">
              <span>Min: <strong style="color:var(--text-secondary)">${min}${unit}</strong></span>
              <span>Avg: <strong style="color:${meta.color}">${avg}${unit}</strong></span>
              <span>Max: <strong style="color:var(--text-secondary)">${max}${unit}</strong></span>
            </div>` :
            `<div style="text-align:center;color:var(--text-muted);font-size:0.82rem;padding:1.5rem 0">No readings yet</div>`}
        </div>`;
    }).join('');
  },

  _sparkline(vals, color, idx) {
    if (!vals.length) return '';
    const W = 280, H = 60, pad = 4;
    const gid = 'sg-' + idx;
    const min = Math.min(...vals), max = Math.max(...vals);
    const range = max - min || 1;
    const pts = vals.map((v, i) => {
      const x = pad + (i / Math.max(vals.length - 1, 1)) * (W - pad * 2);
      const y = H - pad - ((v - min) / range) * (H - pad * 2);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    }).join(' ');
    const areaBottom = vals.map((v, i) => {
      const x = pad + (i / Math.max(vals.length - 1, 1)) * (W - pad * 2);
      return `${x.toFixed(1)},${(H - pad).toFixed(1)}`;
    }).reverse().join(' ');
    const lastPair = pts.split(' ').pop().split(',');
    const lx = lastPair[0], ly = lastPair[1];
    return `<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:60px;display:block">
      <defs>
        <linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="${color}" stop-opacity="0.3"/>
          <stop offset="100%" stop-color="${color}" stop-opacity="0.02"/>
        </linearGradient>
      </defs>
      <polygon points="${pts} ${areaBottom}" fill="url(#${gid})" stroke="none"/>
      <polyline points="${pts}" fill="none" stroke="${color}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>
      <circle cx="${lx}" cy="${ly}" r="3" fill="${color}"/>
    </svg>`;
  },

  renderTable() {
    const el = document.getElementById('sensor-table');
    if (!el) return;
    const filterSensor = document.getElementById('sensor-filter')?.value || '';

    // Flatten all history
    let rows = [];
    this._sensors.forEach(s => {
      (this._history[s.id]||[]).forEach(r => {
        rows.push({ ...r, sensor_name: s.name||s.id, sensor_type: r.sensor_type||s.sensor_type });
      });
    });
    rows.sort((a,b) => new Date(b.timestamp) - new Date(a.timestamp));
    if (filterSensor) rows = rows.filter(r => r.sensor_id === filterSensor);
    rows = rows.slice(0, 50);

    if (!rows.length) {
      el.innerHTML = `<div style="padding:1.5rem;text-align:center;color:var(--text-muted);font-size:0.85rem">No readings yet</div>`;
      return;
    }

    el.innerHTML = `
      <table style="width:100%;border-collapse:collapse;font-size:0.83rem">
        <thead>
          <tr style="border-bottom:2px solid var(--border-default)">
            <th style="text-align:left;padding:0.45rem 0.5rem;color:var(--text-muted);font-size:0.72rem;text-transform:uppercase;letter-spacing:0.04em">Sensor</th>
            <th style="text-align:left;padding:0.45rem 0.5rem;color:var(--text-muted);font-size:0.72rem;text-transform:uppercase;letter-spacing:0.04em">Type</th>
            <th style="text-align:right;padding:0.45rem 0.5rem;color:var(--text-muted);font-size:0.72rem;text-transform:uppercase;letter-spacing:0.04em">Value</th>
            <th style="text-align:left;padding:0.45rem 0.5rem;color:var(--text-muted);font-size:0.72rem;text-transform:uppercase;letter-spacing:0.04em">Timestamp</th>
          </tr>
        </thead>
        <tbody>
          ${rows.map(r => {
            const meta = this._sensorMeta(r.sensor_type);
            const color = this._statusColor(r.sensor_type, parseFloat(r.value));
            return `<tr style="border-bottom:1px solid var(--border-subtle)" onmouseover="this.style.background='var(--surface-2)'" onmouseout="this.style.background=''">
              <td style="padding:0.4rem 0.5rem;font-weight:600">${r.sensor_name}</td>
              <td style="padding:0.4rem 0.5rem;color:var(--text-muted)">${meta.icon} ${meta.label}</td>
              <td style="padding:0.4rem 0.5rem;text-align:right;font-weight:700;color:${color}">${parseFloat(r.value).toFixed(1)} ${r.unit||''}</td>
              <td style="padding:0.4rem 0.5rem;color:var(--text-muted);font-size:0.78rem">${new Date(r.timestamp).toLocaleString()}</td>
            </tr>`;
          }).join('')}
        </tbody>
      </table>`;
  },

  showApiModal() {
    App.showModal('ESP32 / Arduino Setup', `
      <div style="display:flex;flex-direction:column;gap:1rem;font-size:0.85rem">
        <div>
          <div style="font-weight:700;margin-bottom:0.4rem;color:var(--text-secondary)">POST a single reading</div>
          <pre style="background:var(--surface-2);border-radius:8px;padding:0.75rem;overflow-x:auto;font-size:0.78rem;line-height:1.6">curl -X POST http://YOUR_SERVER_IP:3000/api/sensors/data \\
  -H "Content-Type: application/json" \\
  -d '{
    "sensor_id":   "esp32-soil-01",
    "sensor_type": "soil_moisture",
    "value":       42.5,
    "unit":        "%",
    "garden_id":   1,
    "bed_id":      1
  }'</pre>
        </div>
        <div>
          <div style="font-weight:700;margin-bottom:0.4rem;color:var(--text-secondary)">Supported sensor types</div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.3rem">
            ${['soil_moisture → %','temperature → °F or °C','humidity → %','light → lux'].map(t=>
              `<div style="background:var(--surface-2);border-radius:6px;padding:0.35rem 0.6rem;font-family:monospace;font-size:0.75rem">${t}</div>`).join('')}
          </div>
        </div>
        <div style="background:var(--surface-2);border-radius:8px;padding:0.75rem;font-size:0.78rem;color:var(--text-muted)">
          💡 New sensors auto-register on first POST. No pre-registration needed. 
          The dashboard polls every 30s — or click <strong>↻ Refresh</strong> to update immediately.
        </div>
      </div>`, []);
  }
};
