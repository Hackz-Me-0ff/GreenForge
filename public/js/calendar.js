"use strict";
const Calendar = {
  _year: new Date().getFullYear(),
  _month: new Date().getMonth(),
  _data: null,
  _events: {},
  _lastPlantResults: null,

  _attrEscape(s) {
    if (s == null || s === '') return '';
    return String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
  },

  async render(container) {
    container.innerHTML = `
      <div class="page-header">
        <h1 class="page-title">Planting Calendar</h1>
        <div style="display:flex;gap:0.5rem;align-items:center">
          <select id="cal-year" class="form-control" style="width:auto;font-size:0.85rem" onchange="Calendar.setYear(+this.value)">
            ${[2024, 2025, 2026, 2027].map(y => `<option value="${y}" ${y === Calendar._year ? 'selected' : ''}>${y}</option>`).join('')}
          </select>
          <button class="btn btn-primary btn-sm" onclick="Calendar.showAddModal()">+ Add Planting</button>
        </div>
      </div>

      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:1rem">
        <div style="display:flex;gap:0.4rem">
          <button class="btn btn-secondary btn-sm" onclick="Calendar.prevMonth()">← Prev</button>
          <button class="btn btn-secondary btn-sm" onclick="Calendar.goToday()">Today</button>
          <button class="btn btn-secondary btn-sm" onclick="Calendar.nextMonth()">Next →</button>
        </div>
        <h2 id="cal-month-label" style="font-size:1.15rem;font-weight:700;margin:0"></h2>
        <div style="display:flex;gap:0.75rem;font-size:0.75rem;flex-wrap:wrap">
          <span style="display:flex;align-items:center;gap:4px"><span style="background:var(--green-700);border-radius:3px;padding:1px 6px;color:var(--green-200)">🌱</span> Seed Start</span>
          <span style="display:flex;align-items:center;gap:4px"><span style="background:var(--blue-800);border-radius:3px;padding:1px 6px;color:var(--blue-200)">🔄</span> Transplant</span>
          <span style="display:flex;align-items:center;gap:4px"><span style="background:var(--orange-800);border-radius:3px;padding:1px 6px;color:var(--orange-200)">🧺</span> Harvest</span>
        </div>
      </div>

      <div id="cal-grid"></div>

      <div class="card" style="margin-top:1.25rem">
        <div class="card-header"><span class="card-title">All Plantings This Year</span></div>
        <div id="cal-list"></div>
      </div>`;

    await this.loadData();
  },

  async loadData() {
    try {
      const data = await App.api(`/api/calendar?year=${this._year}`);
      this._data = data;
      this._buildEvents();
      this.renderGrid();
      this.renderList();
    } catch (e) {
      document.getElementById('cal-grid').innerHTML =
        `<div style="color:var(--red-400);padding:1rem">Error: ${e.message}</div>`;
    }
  },

  async setYear(y) {
    this._year = y;
    await this.loadData();
  },

  _buildEvents() {
    this._events = {};
    const add = (dateStr, type, label, plantingId) => {
      if (!dateStr) return;
      const d = dateStr.split('T')[0];
      if (!this._events[d]) this._events[d] = [];
      this._events[d].push({ type, label, plantingId });
    };
    for (const t of (this._data?.tasks || [])) {
      const icon = (t.task_type || '').includes('water') ? '💧' : (t.task_type || '').includes('prune') ? '✂️' : (t.task_type || '').includes('fertilize') ? '🧪' : '📋';
      add(t.due_date, 'task', `${icon} ${t.title}`, null);
    }
    for (const p of (this._data?.plantings || [])) {
      const name = p.plant_name + (p.variety ? ` (${p.variety})` : '');
      add(p.seed_start_date, 'seed', `🌱 ${name}`, p.id);
      add(p.transplant_date, 'transplant', `🔄 ${name}`, p.id);
      if (p.harvest_date) {
        const hDate = new Date(p.harvest_date + 'T00:00:00');
        for (let i = -3; i <= 3; i++) {
          const wd = new Date(hDate);
          wd.setDate(wd.getDate() + i);
          add(wd.toISOString().split('T')[0], 'harvest', `🧺 ${name}${i === 0 ? ' (Peak)' : ''}`, p.id);
        }
      }
      // Succession
      if (p.succession_interval_days && p.succession_count > 1) {
        const base = p.seed_start_date || p.transplant_date || p.harvest_date;
        if (base) {
          for (let i = 1; i < p.succession_count; i++) {
            const nd = new Date(base + 'T00:00:00');
            nd.setDate(nd.getDate() + i * p.succession_interval_days);
            add(nd.toISOString().split('T')[0], 'seed', `🌱 ${name} #${i + 1}`, p.id);
          }
        }
      }
    }
  },

  renderGrid() {
    const label = document.getElementById('cal-month-label');
    if (label) label.textContent = new Date(this._year, this._month, 1)
      .toLocaleString('en-US', { month: 'long', year: 'numeric' });

    const grid = document.getElementById('cal-grid');
    if (!grid) return;

    const today = new Date(); today.setHours(0, 0, 0, 0);
    const firstDay = new Date(this._year, this._month, 1).getDay();
    const daysInMonth = new Date(this._year, this._month + 1, 0).getDate();
    const typeColors = {
      seed: { bg: 'var(--green-900,#14532d33)', border: 'var(--green-700)', text: 'var(--green-300)' },
      transplant: { bg: 'var(--blue-900,#1e3a5f33)', border: 'var(--blue-700)', text: 'var(--blue-300)' },
      harvest: { bg: 'var(--orange-900,#431407)', border: 'var(--orange-700)', text: 'var(--orange-300)' },
      task: { bg: 'var(--purple-900,#2e106533)', border: 'var(--purple-700)', text: 'var(--purple-300)' },
    };

    const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    let html = `<div style="display:grid;grid-template-columns:repeat(7,1fr);gap:2px;background:var(--border-subtle);border-radius:12px;overflow:hidden">`;
    // Headers
    html += dayNames.map(d => `<div style="background:var(--surface-2);padding:0.4rem;text-align:center;font-size:0.72rem;font-weight:700;color:var(--text-muted);text-transform:uppercase">${d}</div>`).join('');
    // Blank cells
    for (let i = 0; i < firstDay; i++) html += `<div style="background:var(--surface-1);min-height:90px"></div>`;
    // Day cells
    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = `${this._year}-${String(this._month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const isToday = new Date(dateStr + 'T00:00:00').getTime() === today.getTime();
      const evs = this._events[dateStr] || [];
      html += `<div style="background:var(--surface-1);min-height:90px;padding:0.3rem;${isToday ? 'outline:2px solid var(--green-500);outline-offset:-2px' : ''}">
        <div style="font-size:0.78rem;font-weight:${isToday ? '700' : '400'};color:${isToday ? 'var(--green-400)' : 'var(--text-muted)'};margin-bottom:0.2rem">${d}</div>
        ${evs.slice(0, 3).map(e => {
        const c = typeColors[e.type] || typeColors.seed;
        return `<div style="background:${c.bg};border-left:2px solid ${c.border};color:${c.text};font-size:0.65rem;padding:1px 4px;border-radius:0 3px 3px 0;margin-bottom:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;cursor:default" title="${this._attrEscape(e.label)}">${e.label}</div>`;
      }).join('')}
        ${evs.length > 3 ? `<div style="font-size:0.62rem;color:var(--text-muted);padding-left:2px">+${evs.length - 3} more</div>` : ''}
      </div>`;
    }
    // Trailing blanks
    const totalCells = firstDay + daysInMonth;
    const trailing = totalCells % 7 === 0 ? 0 : 7 - (totalCells % 7);
    for (let i = 0; i < trailing; i++) html += `<div style="background:var(--surface-1);min-height:90px"></div>`;
    html += `</div>`;
    grid.innerHTML = html;
  },

  renderList() {
    const el = document.getElementById('cal-list');
    if (!el) return;
    const plantings = this._data?.plantings || [];
    if (!plantings.length) {
      el.innerHTML = `<div style="padding:1.5rem;text-align:center;color:var(--text-muted);font-size:0.85rem">No plantings for ${this._year}</div>`;
      return;
    }
    const statusColor = { planted: 'blue', growing: 'green', harvesting: 'orange', done: 'neutral', planned: 'neutral' };
    el.innerHTML = `<table style="width:100%;border-collapse:collapse;font-size:0.83rem">
      <thead><tr style="border-bottom:2px solid var(--border-default)">
        <th style="text-align:left;padding:0.45rem 0.5rem;color:var(--text-muted);font-size:0.72rem;text-transform:uppercase">Plant</th>
        <th style="text-align:left;padding:0.45rem 0.5rem;color:var(--text-muted);font-size:0.72rem;text-transform:uppercase">Bed</th>
        <th style="text-align:left;padding:0.45rem 0.5rem;color:var(--text-muted);font-size:0.72rem;text-transform:uppercase">Seed Start</th>
        <th style="text-align:left;padding:0.45rem 0.5rem;color:var(--text-muted);font-size:0.72rem;text-transform:uppercase">Transplant</th>
        <th style="text-align:left;padding:0.45rem 0.5rem;color:var(--text-muted);font-size:0.72rem;text-transform:uppercase">Harvest</th>
        <th style="text-align:center;padding:0.45rem 0.5rem;color:var(--text-muted);font-size:0.72rem;text-transform:uppercase">Status</th>
      </tr></thead>
      <tbody>
        ${plantings.map(p => `<tr style="border-bottom:1px solid var(--border-subtle)" onmouseover="this.style.background='var(--surface-2)'" onmouseout="this.style.background=''">
          <td style="padding:0.4rem 0.5rem">
            <div style="font-weight:600">${p.plant_name}</div>
            ${p.variety ? `<div style="font-size:0.72rem;color:var(--text-muted);font-style:italic">${p.variety}</div>` : ''}
          </td>
          <td style="padding:0.4rem 0.5rem;color:var(--text-muted);font-size:0.8rem">${p.bed_name || p.garden_name || '—'}</td>
          <td style="padding:0.4rem 0.5rem;font-size:0.8rem;color:var(--green-400)">${p.seed_start_date ? this._fmtDate(p.seed_start_date) : '—'}</td>
          <td style="padding:0.4rem 0.5rem;font-size:0.8rem;color:var(--blue-400)">${p.transplant_date ? this._fmtDate(p.transplant_date) : '—'}</td>
          <td style="padding:0.4rem 0.5rem;font-size:0.8rem;color:var(--orange-400)">${p.harvest_date ? this._fmtDate(p.harvest_date) : '—'}</td>
          <td style="padding:0.4rem 0.5rem;text-align:center"><span class="badge badge-${statusColor[p.status] || 'neutral'}">${p.status || '—'}</span></td>
        </tr>`).join('')}
      </tbody>
    </table>`;
  },

  _fmtDate(d) {
    return new Date(d + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  },

  prevMonth() {
    if (this._month === 0) { this._month = 11; this._year--; }
    else this._month--;
    this._buildEvents();
    this.renderGrid();
  },

  nextMonth() {
    if (this._month === 11) { this._month = 0; this._year++; }
    else this._month++;
    this._buildEvents();
    this.renderGrid();
  },

  goToday() {
    const now = new Date();
    this._month = now.getMonth();
    this._year = now.getFullYear();
    const sel = document.getElementById('cal-year');
    if (sel) sel.value = this._year;
    this._buildEvents();
    this.renderGrid();
  },

  showAddModal() {
    const gardens = App.gardens || [];
    App.showModal('Add Planting', `
      <div style="display:flex;flex-direction:column;gap:0.8rem">
        <div class="form-group">
          <label class="form-label">Plant *</label>
          <input class="form-control" id="pm-search" placeholder="Type to search..." oninput="Calendar._searchPlants()">
          <div id="pm-results" style="max-height:150px;overflow-y:auto;border:1px solid var(--border-default);border-radius:8px;margin-top:4px;display:none"></div>
          <input type="hidden" id="pm-plant-id">
          <div id="pm-selected" style="font-size:0.8rem;color:var(--green-400);margin-top:3px"></div>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.75rem">
          <div class="form-group"><label class="form-label">Garden</label>
            <select class="form-control" id="pm-garden" onchange="Calendar._loadBeds(this.value)">
              <option value="">Select garden…</option>
              ${gardens.map(g => `<option value="${g.id}">${g.name}</option>`).join('')}
            </select></div>
          <div class="form-group"><label class="form-label">Bed</label>
            <select class="form-control" id="pm-bed" disabled>
              <option value="">None</option>
            </select></div>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:0.75rem">
          <div class="form-group"><label class="form-label">Seed Start</label>
            <input class="form-control" id="pm-seed" type="date" onchange="Calendar.autoCalcHarvestDate()"></div>
          <div class="form-group"><label class="form-label">Transplant</label>
            <input class="form-control" id="pm-transplant" type="date" onchange="Calendar.autoCalcHarvestDate()"></div>
          <div class="form-group"><label class="form-label">Harvest</label>
            <input class="form-control" id="pm-harvest" type="date"></div>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.75rem">
          <div class="form-group"><label class="form-label">Quantity</label>
            <input class="form-control" id="pm-qty" type="number" value="1" min="1"></div>
          <div class="form-group"><label class="form-label">Status</label>
            <select class="form-control" id="pm-status" onchange="Calendar.autoCalcHarvestDate()">
              <option value="planned">Planned</option>
              <option value="planted">Planted</option>
              <option value="growing">Growing</option>
              <option value="harvesting">Harvesting</option>
            </select></div>
        </div>
        <div class="form-group"><label class="form-label">Notes</label>
          <textarea class="form-control" id="pm-notes" rows="2" placeholder="Optional notes..."></textarea></div>
      </div>`,
      [{ label: 'Add Planting', primary: true, action: () => Calendar._savePlanting() }]);
  },

  async _searchPlants() {
    const q = document.getElementById('pm-search').value.trim();
    const res = document.getElementById('pm-results');
    if (q.length < 2) { res.style.display = 'none'; this._lastPlantResults = null; return; }
    try {
      const data = await App.api('/api/plants?search=' + encodeURIComponent(q) + '&limit=6');
      const plants = Array.isArray(data) ? data : (data.plants || []);
      this._lastPlantResults = plants;
      if (!plants.length) { res.style.display = 'none'; return; }
      res.style.display = 'block';
      res.innerHTML = plants.map(p => `
        <div style="padding:0.4rem 0.75rem;cursor:pointer;font-size:0.85rem;border-bottom:1px solid var(--border-subtle)"
             onmouseover="this.style.background='var(--surface-2)'" onmouseout="this.style.background=''"
             onclick="Calendar.selectPlant(${p.id})">
          <strong>${p.name}</strong>${p.variety ? ` <span style="color:var(--text-muted);font-size:0.75rem;font-style:italic">${p.variety}</span>` : ''}
        </div>`).join('');
    } catch (e) { }
  },

  selectPlant(id) {
    const p = (this._lastPlantResults || []).find(x => x.id === id);
    if (!p) return;
    document.getElementById('pm-plant-id').value = id;
    const label = p.name + (p.variety ? ' — ' + p.variety : '');
    document.getElementById('pm-search').value = label;
    document.getElementById('pm-selected').textContent = '✓ ' + label;
    document.getElementById('pm-results').style.display = 'none';
    Calendar.autoCalcHarvestDate();
  },

  autoCalcHarvestDate() {
    const pIdStr = document.getElementById('pm-plant-id')?.value;
    if (!pIdStr) return;
    const plantId = parseInt(pIdStr, 10);
    const plant = (this._lastPlantResults || []).find(x => x.id === plantId);
    if (!plant) return;

    const dtm = plant.days_to_maturity_max || plant.days_to_maturity_min;
    if (!dtm) return;

    const sDate = document.getElementById('pm-seed')?.value;
    const tDate = document.getElementById('pm-transplant')?.value;
    const status = document.getElementById('pm-status')?.value;
    const harvestEl = document.getElementById('pm-harvest');
    if (!harvestEl) return;

    let baseStr = tDate || sDate;
    if ((status === 'planted' || status === 'active' || status === 'growing' || status === 'germinating') && !baseStr) {
      baseStr = new Date().toISOString().split('T')[0];
    }
    if (baseStr) {
      const baseDate = new Date(baseStr + 'T00:00:00');
      baseDate.setDate(baseDate.getDate() + dtm);
      harvestEl.value = baseDate.toISOString().split('T')[0];
    }
  },

  async _loadBeds(gardenId) {
    const bedSel = document.getElementById('pm-bed');
    if (!gardenId) { bedSel.disabled = true; bedSel.innerHTML = '<option value="">None</option>'; return; }
    try {
      const beds = await App.api(`/api/gardens/${gardenId}/beds`);
      bedSel.disabled = false;
      bedSel.innerHTML = '<option value="">None</option>' + beds.map(b => `<option value="${b.id}">${b.name}</option>`).join('');
    } catch (e) { }
  },

  async _savePlanting() {
    const plantId = document.getElementById('pm-plant-id').value;
    if (!plantId) { App.toast('Select a plant first', 'error'); return; }
    const gardenId = parseInt(document.getElementById('pm-garden').value, 10);
    if (!gardenId) { App.toast('Select a garden', 'error'); return; }
    try {
      await App.api('/api/plantings', {
        method: 'POST', body: {
          plant_id: parseInt(plantId),
          bed_id: parseInt(document.getElementById('pm-bed').value) || null,
          garden_id: gardenId,
          seed_start_date: document.getElementById('pm-seed').value || null,
          transplant_date: document.getElementById('pm-transplant').value || null,
          harvest_date: document.getElementById('pm-harvest').value || null,
          quantity: parseInt(document.getElementById('pm-qty').value) || 1,
          status: document.getElementById('pm-status').value,
          notes: document.getElementById('pm-notes').value.trim() || null
        }
      });
      App.closeModal();
      App.toast('Planting added!', 'success');
      await this.loadData();
    } catch (e) { App.toast('Error: ' + e.message, 'error'); }
  }
};
