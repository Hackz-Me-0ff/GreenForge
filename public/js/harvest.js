"use strict";
const Harvest = {
  _harvests: [],
  _year: '',
  _lastPlantResults: null,

  async render(container) {
    container.innerHTML = `
      <div class="page-header">
        <h1 class="page-title">Harvest Tracker</h1>
        <button class="btn btn-primary" onclick="Harvest.showAddModal()">+ Log Harvest</button>
      </div>
      <div class="stats-grid" id="harvest-stats">
        ${[1,2,3,4].map(()=>`<div class="stat-card skeleton" style="height:90px"></div>`).join('')}
      </div>
      <div class="content-grid" style="margin-top:1.25rem">
        <div class="card">
          <div style="font-size:0.8rem;font-weight:700;text-transform:uppercase;letter-spacing:0.05em;color:var(--text-muted);margin-bottom:0.75rem">Harvest by Plant (all time)</div>
          <div id="harvest-bar-chart"></div>
        </div>
        <div class="card">
          <div style="font-size:0.8rem;font-weight:700;text-transform:uppercase;letter-spacing:0.05em;color:var(--text-muted);margin-bottom:0.75rem">Monthly Timeline</div>
          <div id="harvest-timeline"></div>
        </div>
      </div>
      <div class="card" style="margin-top:1.25rem">
        <div class="card-header">
          <h3 style="margin:0;font-size:1rem">All Harvests</h3>
          <select id="harvest-year-filter" class="form-control" style="width:auto;font-size:0.82rem" onchange="Harvest.setYear(this.value)">
            <option value="">All years</option>
          </select>
        </div>
        <div id="harvest-table"></div>
      </div>`;
    await this.loadData();
  },

  async loadData() {
    try {
      const [summary, harvests] = await Promise.all([
        App.api('/api/harvests/summary'),
        App.api('/api/harvests?limit=200')
      ]);

      this._harvests = Array.isArray(harvests) ? harvests : (harvests.harvests || []);

      // Populate year filter (reset to avoid duplicates on reload)
      const years = [...new Set(this._harvests.map(h => h.harvest_date && h.harvest_date.substring(0, 4)).filter(Boolean))].sort().reverse();
      const sel = document.getElementById('harvest-year-filter');
      sel.innerHTML = '<option value="">All years</option>';
      years.forEach(y => { const o = document.createElement('option'); o.value = y; o.textContent = y; sel.appendChild(o); });
      if (this._year) sel.value = this._year;

      this.renderStats(summary);
      this.renderBarChart();
      this.renderTimeline();
      this.renderTable();
    } catch(e) {
      document.getElementById('harvest-stats').innerHTML = `<div class="alert alert-danger" style="grid-column:1/-1">Error: ${e.message}</div>`;
    }
  },

  setYear(y) {
    this._year = y;
    this.renderBarChart();
    this.renderTimeline();
    this.renderTable();
  },

  filtered() {
    if (!this._year) return this._harvests;
    return this._harvests.filter(h => h.harvest_date && h.harvest_date.startsWith(this._year));
  },

  renderStats(summary) {
    const currentYear = new Date().getFullYear().toString();
    const byYear = summary.byYear || summary.by_year || [];
    const thisYr  = byYear.find(y => String(y.year) === currentYear);
    const lastYr  = byYear.find(y => String(y.year) === String(parseInt(currentYear)-1));
    const totalLbs = this._harvests.reduce((s,h) => s+(h.quantity||0), 0);
    const varieties = new Set(this._harvests.map(h => h.plant_id)).size;

    document.getElementById('harvest-stats').innerHTML = `
      <div class="stat-card stat-green">
        <div class="stat-label">This Year</div>
        <div class="stat-value">${thisYr ? parseFloat(thisYr.total||thisYr.total_lbs||0).toFixed(1) : '0'}</div>
        <div class="stat-sub">lbs harvested</div>
      </div>
      <div class="stat-card stat-blue">
        <div class="stat-label">Last Year</div>
        <div class="stat-value">${lastYr ? parseFloat(lastYr.total||lastYr.total_lbs||0).toFixed(1) : '0'}</div>
        <div class="stat-sub">lbs harvested</div>
      </div>
      <div class="stat-card stat-orange">
        <div class="stat-label">All Time</div>
        <div class="stat-value">${totalLbs.toFixed(1)}</div>
        <div class="stat-sub">lbs across ${this._harvests.length} entries</div>
      </div>
      <div class="stat-card stat-yellow">
        <div class="stat-label">Varieties</div>
        <div class="stat-value">${varieties}</div>
        <div class="stat-sub">different plants grown</div>
      </div>`;
  },

  renderBarChart() {
    const el = document.getElementById('harvest-bar-chart');
    const data = this.filtered();
    if (!data.length) { el.innerHTML = `<div style="color:var(--text-muted);font-size:0.85rem;padding:1rem 0">No data yet</div>`; return; }

    const byPlant = {};
    data.forEach(h => {
      const k = h.plant_name || 'Unknown';
      byPlant[k] = (byPlant[k]||0) + (h.quantity||0);
    });
    const sorted = Object.entries(byPlant).sort((a,b)=>b[1]-a[1]).slice(0,10);
    const max = sorted[0][1];

    const colors = ['var(--green-500)','var(--blue-500)','var(--yellow-500)','var(--orange-500)',
                    'var(--green-700)','var(--blue-700)','var(--yellow-700)','var(--orange-700)',
                    'var(--green-400)','var(--blue-400)'];

    el.innerHTML = sorted.map(([name, total], i) => `
      <div style="display:flex;align-items:center;gap:0.6rem;margin-bottom:0.55rem">
        <div style="width:90px;font-size:0.78rem;color:var(--text-secondary);text-align:right;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;flex-shrink:0">${name}</div>
        <div style="flex:1;background:var(--surface-2);border-radius:4px;height:18px;overflow:hidden">
          <div style="width:${Math.round(total/max*100)}%;height:100%;background:${colors[i%colors.length]};border-radius:4px;transition:width 0.4s"></div>
        </div>
        <div style="width:48px;font-size:0.78rem;font-weight:600;color:var(--text-primary);flex-shrink:0">${total.toFixed(1)} lb</div>
      </div>`).join('');
  },

  renderTimeline() {
    const el = document.getElementById('harvest-timeline');
    const data = this.filtered();
    if (!data.length) { el.innerHTML = `<div style="color:var(--text-muted);font-size:0.85rem;padding:1rem 0">No data yet</div>`; return; }

    const byMonth = {};
    data.forEach(h => {
      const k = h.harvest_date && h.harvest_date.substring(0,7);
      if (k) byMonth[k] = (byMonth[k]||0) + (h.quantity||0);
    });
    const months = Object.keys(byMonth).sort().slice(-12);
    const vals = months.map(m => byMonth[m]);
    const max = Math.max(...vals, 1);
    const names = ['','Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

    el.innerHTML = `
      <div style="display:flex;align-items:flex-end;gap:6px;min-height:120px;padding-bottom:0.25rem">
        ${months.map((m, i) => `
          <div style="flex:1;display:flex;flex-direction:column;align-items:center;gap:3px;min-height:100px;justify-content:flex-end">
            <div style="font-size:0.68rem;color:var(--text-muted);margin-bottom:2px">${vals[i].toFixed(1)}</div>
            <div style="width:100%;background:var(--green-700);border-radius:3px 3px 0 0;height:${Math.max(6, Math.round(vals[i] / max * 80))}px"></div>
            <div style="font-size:0.65rem;color:var(--text-muted);margin-top:4px">${names[parseInt(m.substring(5), 10)]}</div>
          </div>`).join('')}
      </div>
      <div style="font-size:0.72rem;color:var(--text-muted);text-align:center;margin-top:0.25rem">quantity per month (by unit)</div>`;
  },

  renderTable() {
    const el = document.getElementById('harvest-table');
    const data = this.filtered();
    if (!data.length) {
      el.innerHTML = `<div class="empty-state"><span class="empty-state-icon">H</span><h3>No harvests logged yet</h3><button class="btn btn-primary btn-sm" onclick="Harvest.showAddModal()">Log First Harvest</button></div>`;
      return;
    }
    const qualityBadge = {excellent:'green',good:'blue',fair:'yellow',poor:'red'};
    el.innerHTML = `
      <table style="width:100%;border-collapse:collapse;font-size:0.85rem">
        <thead>
          <tr style="border-bottom:2px solid var(--border-default)">
            <th style="text-align:left;padding:0.5rem 0.4rem;color:var(--text-muted);font-size:0.72rem;text-transform:uppercase;letter-spacing:0.04em">Date</th>
            <th style="text-align:left;padding:0.5rem 0.4rem;color:var(--text-muted);font-size:0.72rem;text-transform:uppercase;letter-spacing:0.04em">Plant</th>
            <th style="text-align:left;padding:0.5rem 0.4rem;color:var(--text-muted);font-size:0.72rem;text-transform:uppercase;letter-spacing:0.04em">Garden</th>
            <th style="text-align:right;padding:0.5rem 0.4rem;color:var(--text-muted);font-size:0.72rem;text-transform:uppercase;letter-spacing:0.04em">Amount</th>
            <th style="text-align:center;padding:0.5rem 0.4rem;color:var(--text-muted);font-size:0.72rem;text-transform:uppercase;letter-spacing:0.04em">Quality</th>
            <th style="padding:0.5rem 0.4rem"></th>
          </tr>
        </thead>
        <tbody>
          ${data.map(h => `
            <tr style="border-bottom:1px solid var(--border-subtle)" onmouseover="this.style.background='var(--surface-2)'" onmouseout="this.style.background=''">
              <td style="padding:0.5rem 0.4rem;white-space:nowrap;color:var(--text-muted);font-size:0.8rem">${new Date(h.harvest_date+'T00:00:00').toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'})}</td>
              <td style="padding:0.5rem 0.4rem">
                <div style="font-weight:600">${h.plant_name||'Unknown'}</div>
                ${h.variety?`<div style="font-size:0.72rem;color:var(--text-muted);font-style:italic">${h.variety}</div>`:''}
              </td>
              <td style="padding:0.5rem 0.4rem;color:var(--text-muted);font-size:0.8rem">${h.garden_name||'-'}</td>
              <td style="padding:0.5rem 0.4rem;text-align:right;font-weight:700;color:var(--green-400)">${h.quantity} ${h.unit||'lbs'}</td>
              <td style="padding:0.5rem 0.4rem;text-align:center">${h.quality?`<span class="badge badge-${qualityBadge[h.quality]||'neutral'}">${h.quality}</span>`:'-'}</td>
              <td style="padding:0.5rem 0.4rem;text-align:right;white-space:nowrap">
                <button class="btn btn-secondary btn-sm" style="font-size:0.7rem;padding:0.15rem 0.4rem;margin-right:3px" onclick="Harvest.showEditModal(${h.id})">Edit</button>
                <button class="btn btn-danger btn-sm" style="font-size:0.7rem;padding:0.15rem 0.4rem" onclick="Harvest.deleteHarvest(${h.id})">X</button>
              </td>
            </tr>
            ${h.notes?`<tr style="border-bottom:1px solid var(--border-subtle)"><td colspan="6" style="padding:0 0.4rem 0.5rem 0.4rem;font-size:0.75rem;color:var(--text-muted);font-style:italic">${h.notes}</td></tr>`:''}`).join('')}
        </tbody>
      </table>`;
  },

  showAddModal() {
    const gardens = App.gardens || [];
    App.showModal('Log Harvest', `
      <div style="display:flex;flex-direction:column;gap:0.75rem">
        <div class="form-group"><label class="form-label">Plant *</label>
          <input class="form-control" id="hm-search" placeholder="Type to search plants..." oninput="Harvest.searchPlants()">
          <div id="hm-results" style="max-height:160px;overflow-y:auto;border:1px solid var(--border-default);border-radius:8px;margin-top:4px;display:none"></div>
          <input type="hidden" id="hm-plant-id">
          <div id="hm-selected" style="font-size:0.82rem;color:var(--green-400);margin-top:3px"></div>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.75rem">
          <div class="form-group"><label class="form-label">Harvest Date *</label>
            <input class="form-control" id="hm-date" type="date" value="${new Date().toISOString().split('T')[0]}"></div>
          <div class="form-group"><label class="form-label">Garden</label>
            <select class="form-control" id="hm-garden">
              <option value="">None</option>
              ${gardens.map(g=>`<option value="${g.id}">${g.name}</option>`).join('')}
            </select></div>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:0.75rem">
          <div class="form-group"><label class="form-label">Quantity *</label>
            <input class="form-control" id="hm-qty" type="number" step="0.1" placeholder="5.0"></div>
          <div class="form-group"><label class="form-label">Unit</label>
            <select class="form-control" id="hm-unit">
              <option value="lbs">lbs</option>
              <option value="oz">oz</option>
              <option value="kg">kg</option>
              <option value="g">g</option>
              <option value="count">count</option>
              <option value="bunches">bunches</option>
            </select></div>
          <div class="form-group"><label class="form-label">Quality</label>
            <select class="form-control" id="hm-quality">
              <option value="excellent">Excellent</option>
              <option value="good" selected>Good</option>
              <option value="fair">Fair</option>
              <option value="poor">Poor</option>
            </select></div>
        </div>
        <div class="form-group"><label class="form-label">Notes</label>
          <textarea class="form-control" id="hm-notes" rows="2" placeholder="Observations, flavor notes..."></textarea></div>
      </div>`,
      [{label:'Log Harvest',primary:true,action:()=>Harvest.saveHarvest()}]);
  },

  async searchPlants() {
    const q = document.getElementById('hm-search').value.trim();
    const res = document.getElementById('hm-results');
    if (q.length < 2) { res.style.display = 'none'; this._lastPlantResults = null; return; }
    try {
      const data = await App.api('/api/plants?search=' + encodeURIComponent(q) + '&limit=6');
      const plants = Array.isArray(data) ? data : (data.plants || []);
      this._lastPlantResults = plants;
      if (!plants.length) { res.style.display = 'none'; return; }
      res.style.display = 'block';
      res.innerHTML = plants.map(p => `
        <div style="padding:0.45rem 0.75rem;cursor:pointer;font-size:0.85rem;border-bottom:1px solid var(--border-subtle)"
             onmouseover="this.style.background='var(--surface-2)'" onmouseout="this.style.background=''"
             onclick="Harvest.selectPlant(${p.id})">
          <span style="font-weight:600">${p.name}</span>
          ${p.variety ? `<span style="color:var(--text-muted);font-size:0.75rem;font-style:italic"> ${p.variety}</span>` : ''}
        </div>`).join('');
    } catch (e) {}
  },

  selectPlant(id) {
    const p = (this._lastPlantResults || []).find(x => x.id === id);
    if (!p) return;
    document.getElementById('hm-plant-id').value = id;
    document.getElementById('hm-search').value = p.name + (p.variety ? ' (' + p.variety + ')' : '');
    document.getElementById('hm-selected').textContent = 'Selected: ' + p.name;
    document.getElementById('hm-results').style.display = 'none';
  },

  async saveHarvest() {
    const plantId = document.getElementById('hm-plant-id').value;
    const qty = document.getElementById('hm-qty').value;
    if (!plantId) { App.toast('Select a plant first','error'); return; }
    if (!qty) { App.toast('Enter quantity','error'); return; }
    try {
      await App.api('/api/harvests', {method:'POST',body:{
        plant_id:     parseInt(plantId),
        garden_id:    parseInt(document.getElementById('hm-garden').value)||null,
        harvest_date: document.getElementById('hm-date').value,
        quantity:     parseFloat(qty),
        unit:         document.getElementById('hm-unit').value,
        quality:      document.getElementById('hm-quality').value,
        notes:        document.getElementById('hm-notes').value.trim()||null
      }});
      App.closeModal();
      App.toast('Harvest logged!','success');
      await this.loadData();
    } catch(e) { App.toast('Error: '+e.message,'error'); }
  },

  showEditModal(id) {
    const h = this._harvests.find(x => x.id===id);
    if (!h) return;
    const gardens = App.gardens || [];
    App.showModal('Edit Harvest', `
      <div style="display:flex;flex-direction:column;gap:0.75rem">
        <div style="font-weight:600;color:var(--text-secondary)">${h.plant_name||'Plant'}${h.variety?' - '+h.variety:''}</div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.75rem">
          <div class="form-group"><label class="form-label">Date</label>
            <input class="form-control" id="eh-date" type="date" value="${h.harvest_date}"></div>
          <div class="form-group"><label class="form-label">Garden</label>
            <select class="form-control" id="eh-garden">
              <option value="">None</option>
              ${gardens.map(g=>`<option value="${g.id}" ${h.garden_id===g.id?'selected':''}>${g.name}</option>`).join('')}
            </select></div>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:0.75rem">
          <div class="form-group"><label class="form-label">Quantity</label>
            <input class="form-control" id="eh-qty" type="number" step="0.1" value="${h.quantity}"></div>
          <div class="form-group"><label class="form-label">Unit</label>
            <select class="form-control" id="eh-unit">
              <option value="lbs" ${h.unit==='lbs'?'selected':''}>lbs</option>
              <option value="oz" ${h.unit==='oz'?'selected':''}>oz</option>
              <option value="kg" ${h.unit==='kg'?'selected':''}>kg</option>
              <option value="g" ${h.unit==='g'?'selected':''}>g</option>
              <option value="count" ${h.unit==='count'?'selected':''}>count</option>
              <option value="bunches" ${h.unit==='bunches'?'selected':''}>bunches</option>
            </select></div>
          <div class="form-group"><label class="form-label">Quality</label>
            <select class="form-control" id="eh-quality">
              <option value="excellent" ${h.quality==='excellent'?'selected':''}>Excellent</option>
              <option value="good" ${h.quality==='good'?'selected':''}>Good</option>
              <option value="fair" ${h.quality==='fair'?'selected':''}>Fair</option>
              <option value="poor" ${h.quality==='poor'?'selected':''}>Poor</option>
            </select></div>
        </div>
        <div class="form-group"><label class="form-label">Notes</label>
          <textarea class="form-control" id="eh-notes" rows="2">${h.notes||''}</textarea></div>
      </div>`,
      [{label:'Save',primary:true,action:()=>Harvest.updateHarvest(id)}]);
  },

  async updateHarvest(id) {
    try {
      await App.api('/api/harvests/'+id, {method:'PUT',body:{
        harvest_date: document.getElementById('eh-date').value,
        garden_id:    parseInt(document.getElementById('eh-garden').value)||null,
        quantity:     parseFloat(document.getElementById('eh-qty').value),
        unit:         document.getElementById('eh-unit').value,
        quality:      document.getElementById('eh-quality').value,
        notes:        document.getElementById('eh-notes').value.trim()||null
      }});
      App.closeModal();
      App.toast('Harvest updated!','success');
      await this.loadData();
    } catch(e) { App.toast('Error: '+e.message,'error'); }
  },

  async deleteHarvest(id) {
    if (!confirm('Delete this harvest entry?')) return;
    try {
      await App.api('/api/harvests/'+id, {method:'DELETE'});
      App.toast('Harvest deleted','success');
      await this.loadData();
    } catch(e) { App.toast('Error: '+e.message,'error'); }
  }
};
