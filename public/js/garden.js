"use strict";
const Gardens = {
  _gardens: [],
  _selectedGarden: null,
  _beds: [],
  _lastPlantResults: null,

  async render(container) {
    container.innerHTML = `
      <div class="page-header">
        <h1 class="page-title">My Gardens</h1>
        <button class="btn btn-primary" onclick="Gardens.showNewGardenModal()">+ New Garden</button>
      </div>
      <div id="gardens-list"></div>
      <div id="garden-detail"></div>`;
    await this.loadGardens();
  },

  async loadGardens() {
    const el = document.getElementById('gardens-list');
    try {
      this._gardens = await App.api('/api/gardens');
      App.gardens = this._gardens;
      if (this._gardens.length === 0) {
        el.innerHTML = `<div class="empty-state">
          <span class="empty-state-icon">G</span>
          <h3>No gardens yet</h3>
          <p>Create your first garden to get started.</p>
          <button class="btn btn-primary" onclick="Gardens.showNewGardenModal()">Create Garden</button>
        </div>`;
        return;
      }
      el.innerHTML = `<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:1rem;margin-bottom:1.5rem">
        ${this._gardens.map(g => `
          <div class="card garden-card ${this._selectedGarden && this._selectedGarden.id === g.id ? 'garden-card-active' : ''}"
               data-garden-id="${g.id}"
               onclick="Gardens.selectGarden(${g.id})" style="cursor:pointer">
            <div style="display:flex;justify-content:space-between;align-items:flex-start">
              <div>
                <div style="font-weight:700;font-size:1rem">${g.name}</div>
                ${g.description ? `<div style="font-size:0.78rem;color:var(--text-muted);margin-top:2px">${g.description}</div>` : ''}
              </div>
              <div style="display:flex;gap:0.4rem">
                <button class="btn btn-secondary btn-sm" onclick="event.stopPropagation();Gardens.showEditGardenModal(${g.id})" style="padding:0.2rem 0.5rem">Edit</button>
                <button class="btn btn-danger btn-sm" onclick="event.stopPropagation();Gardens.deleteGarden(${g.id})" style="padding:0.2rem 0.5rem">X</button>
              </div>
            </div>
            <div style="display:flex;gap:1rem;margin-top:0.75rem;font-size:0.8rem;color:var(--text-muted)">
              <span>${g.width_ft} x ${g.height_ft} ft</span>
              <span>${(g.width_ft * g.height_ft)} sqft</span>
            </div>
          </div>`).join('')}
      </div>`;
      if (this._gardens.length > 0 && !this._selectedGarden) {
        this.selectGarden(this._gardens[0].id);
      } else if (this._selectedGarden) {
        this.selectGarden(this._selectedGarden.id);
      }
    } catch (e) {
      el.innerHTML = `<div class="alert alert-danger">Error: ${e.message}</div>`;
    }
  },

  async selectGarden(id) {
    this._selectedGarden = this._gardens.find(g => g.id === id);
    const el = document.getElementById('garden-detail');
    if (!this._selectedGarden) return;
    el.innerHTML = `
    <div style="display:grid;grid-template-columns:1fr 300px;gap:1.5rem">
      <div>
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:1rem;flex-wrap:wrap;gap:0.5rem">
          <h2 style="margin:0;font-size:1.1rem">${this._selectedGarden.name} - Beds</h2>
          <div style="display:flex;gap:0.5rem">
            <button class="btn btn-secondary btn-sm" onclick="Gardens.showLogEventModal('garden', Gardens._selectedGarden.id, Gardens._selectedGarden.name)">Log Activity</button>
            <button class="btn btn-secondary btn-sm" onclick="Gardens.showAddBedModal()">+ Add Bed</button>
          </div>
        </div>
        <div id="beds-list"><div class="skeleton" style="height:120px;border-radius:12px"></div></div>
      </div>
      <div id="companion-sidebar">
        <div class="card">
          <div style="font-size:0.8rem;font-weight:700;color:var(--text-muted);text-transform:uppercase;margin-bottom:0.75rem">Companion Insights</div>
          <div id="companion-insights-content" style="font-size:0.82rem;color:var(--text-muted)">
            Select a bed to see plant interaction summaries.
          </div>
        </div>
      </div>
    </div>`;
    document.querySelectorAll('.garden-card').forEach(c => {
      const gid = parseInt(c.getAttribute('data-garden-id'), 10);
      c.classList.toggle('garden-card-active', gid === this._selectedGarden.id);
    });
    await this.loadBeds();
  },

  async loadBeds() {
    const el = document.getElementById('beds-list');
    try {
      this._beds = await App.api('/api/gardens/' + this._selectedGarden.id + '/beds');
      if (this._beds.length === 0) {
        el.innerHTML = `<div class="empty-state">
          <span class="empty-state-icon">B</span>
          <h3>No beds yet</h3>
          <p>Add a bed to start planting.</p>
          <button class="btn btn-primary btn-sm" onclick="Gardens.showAddBedModal()">Add Bed</button>
        </div>`;
        return;
      }
      el.innerHTML = `<div style="display:flex;flex-direction:column;gap:1rem">
        ${this._beds.map(b => Gardens.renderBed(b)).join('')}
      </div>`;
      this.updateCompanionInsights();
    } catch (e) {
      el.innerHTML = `<div class="alert alert-danger">Error: ${e.message}</div>`;
    }
  },

  async updateCompanionInsights() {
    const el = document.getElementById('companion-insights-content');
    if (!el) return;
    if (this._beds.length === 0) return;

    let html = '';
    for (const bed of this._beds) {
      if (!bed.plantings || bed.plantings.length < 1) continue;

      const plantIds = [...new Set(bed.plantings.map(p => p.plant_id))];

      html += `<div style="margin-bottom:1rem;padding-bottom:0.75rem;border-bottom:1px solid var(--border-subtle)">
        <div style="font-weight:700;margin-bottom:0.4rem;color:var(--text-secondary)">${bed.name}</div>`;

      const bedPlantNames = bed.plantings.map(p => p.plant_name);
      html += `<div style="font-size:0.75rem">Plants: ${[...new Set(bedPlantNames)].join(', ')}</div>`;
      html += `<div style="margin-top:0.4rem"><button class="btn btn-secondary btn-sm" style="font-size:0.65rem;padding:2px 6px" onclick="Companions._loadBedSuggestions(${bed.id})">Get full analysis</button></div>`;
      html += `</div>`;
    }
    if (html) el.innerHTML = html;
  },

  renderBed(bed) {
    const plantings = bed.plantings || [];
    const now = new Date().toISOString().split('T')[0];
    const statusColor = { planted: 'blue', germinating: 'yellow', active: 'green', harvesting: 'green', dormant: 'neutral', failed: 'red', planned: 'neutral', growing: 'green' };
    return `<div class="card bed-card" data-bed-id="${bed.id}" onmouseover="Gardens.highlightBed(${bed.id})" onmouseout="Gardens.unhighlightBed(${bed.id})">
      <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:0.75rem;flex-wrap:wrap;gap:0.5rem">
        <div style="display:flex;align-items:center;gap:0.75rem">
          <div style="width:14px;height:14px;border-radius:3px;background:${bed.color || 'var(--green-700)'};flex-shrink:0"></div>
          <div>
            <div style="font-weight:700;font-size:0.95rem">${bed.name}</div>
            <div style="font-size:0.75rem;color:var(--text-muted)">${bed.width_ft} x ${bed.height_ft} ft - ${bed.bed_type || 'raised'} bed - ${bed.width_ft * bed.height_ft} sqft</div>
            ${bed.container_volume_gal ? `<div style="font-size:0.7rem;color:var(--green-400)">Volume: ${bed.container_volume_gal.toFixed(1)} gal</div>` : ''}
          </div>
        </div>
        <div style="display:flex;gap:0.4rem;align-items:center">
          <span class="badge badge-neutral">${plantings.length} plant${plantings.length !== 1 ? 's' : ''}</span>
          <button class="btn btn-secondary btn-sm" onclick="Gardens.showLogEventModal('bed', ${bed.id}, '${(bed.name || '').replace(/'/g, "\\'")}')">Log Activity</button>
          <button class="btn btn-primary btn-sm" onclick="Gardens.showAddPlantingModal(${bed.id})">+ Plant</button>
          <button class="btn btn-secondary btn-sm" onclick="Gardens.showEditBedModal(${bed.id})">Edit</button>
          <button class="btn btn-danger btn-sm" onclick="Gardens.deleteBed(${bed.id})">X</button>
        </div>
      </div>
      ${bed.notes ? `<div style="font-size:0.78rem;color:var(--text-muted);margin-bottom:0.75rem;padding:0.5rem;background:var(--surface-2);border-radius:6px">${bed.notes}</div>` : ''}
      ${plantings.length === 0
        ? `<div style="text-align:center;padding:1rem;color:var(--text-muted);font-size:0.85rem">No plantings yet - click + Plant to add</div>`
        : `<div style="display:flex;flex-direction:column;gap:0.5rem">
            ${plantings.map(p => {
          const planted = p.transplant_date || p.seed_start_date;
          const ds = planted ? Math.floor((Date.now() - new Date(planted)) / 86400000) : null;
          const maturity = p.days_to_maturity_max || p.days_to_maturity_min;
          const pct = (maturity && ds !== null) ? Math.min(100, Math.round(ds / maturity * 100)) : null;
          const harvestDue = p.harvest_date && p.harvest_date < now && p.status !== 'harvested';
          return `<div class="planting-item" style="display:flex;align-items:center;gap:0.75rem;padding:0.6rem;background:var(--surface-2);border-radius:8px;border:1px solid ${harvestDue ? 'var(--yellow-600)' : 'var(--border-subtle)'}" onmouseover="Gardens.showCompanionScore(${bed.id}, ${p.plant_id})">
                <div style="flex:1;min-width:0">
                  <div style="display:flex;align-items:center;gap:0.5rem;flex-wrap:wrap">
                    <span style="font-weight:600;font-size:0.88rem">${p.plant_name || 'Plant'}</span>
                    ${p.variety ? `<span style="font-size:0.72rem;color:var(--text-muted);font-style:italic">${p.variety}</span>` : ''}
                    <span class="badge badge-${statusColor[p.status] || 'neutral'}" style="font-size:0.68rem">${p.status || 'planted'}</span>
                    ${harvestDue ? `<span class="badge badge-yellow" style="font-size:0.68rem">Harvest due</span>` : ''}
                  </div>
                  <div style="font-size:0.73rem;color:var(--text-muted);margin-top:2px">
                    Qty: ${p.quantity || 1}
                    ${planted ? ' - Planted: ' + new Date(planted + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : ''}
                    ${p.harvest_date ? ' - Expected: ' + new Date(p.harvest_date + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : ''}
                  </div>
                  ${pct !== null ? `<div class="progress-wrap" style="margin-top:4px"><div class="progress-bar" style="width:${pct}%"></div></div>
                  <div style="font-size:0.67rem;color:var(--text-muted);margin-top:1px">${pct}% to maturity - day ${ds}</div>` : ''}
                </div>
                <div style="display:flex;flex-direction:column;gap:0.3rem;flex-shrink:0">
                  <button class="btn btn-secondary btn-sm" style="font-size:0.72rem;padding:0.2rem 0.5rem" onclick="Gardens.showLogEventModal('planting', ${p.id})">Log</button>
                  <button class="btn btn-secondary btn-sm" style="font-size:0.72rem;padding:0.2rem 0.5rem" onclick="Gardens.showEditPlantingModal(${p.id})">Edit</button>
                  <button class="btn btn-secondary btn-sm" style="font-size:0.72rem;padding:0.2rem 0.5rem" onclick="Gardens.logHarvest(${p.id})">Harvest</button>
                  <button class="btn btn-danger btn-sm" style="font-size:0.72rem;padding:0.2rem 0.5rem" onclick="Gardens.deletePlanting(${p.id})">X</button>
                </div>
              </div>`;
        }).join('')}
          </div>`
      }
    </div>`;
  },

  highlightBed(id) {
    // visual feedback on hover
  },
  unhighlightBed(id) {
    // reset visual feedback
  },

  async showCompanionScore(bedId, plantId) {
    // Implementation for Req 8: Real-time scores in side panel
    const side = document.getElementById('companion-insights-content');
    if (!side) return;

    const bed = this._beds.find(b => b.id === bedId);
    if (!bed) return;
    const plant = bed.plantings.find(p => p.plant_id === plantId);
    if (!plant) return;

    side.innerHTML = `<div style="color:var(--text-muted);font-size:0.8rem">Analyzing ${plant.plant_name}...</div>`;

    try {
      const check = await App.api(`/api/companions/check-bed/${bedId}/${plantId}`);
      let html = `<div>
            <div style="font-weight:700;font-size:0.9rem;margin-bottom:0.5rem">${plant.plant_name} Interactions</div>
            ${check.goodCompanions.length ? `
                <div style="margin-bottom:0.5rem">
                    <div style="font-size:0.7rem;font-weight:700;color:var(--green-400);text-transform:uppercase">✅ Good Matches</div>
                    ${check.goodCompanions.map(c => `<div style="font-size:0.82rem;color:var(--text-primary)">• ${c.name}</div>`).join('')}
                </div>` : ''}
            ${check.badCompanions.length ? `
                <div style="margin-bottom:0.5rem">
                    <div style="font-size:0.7rem;font-weight:700;color:var(--red-400);text-transform:uppercase">❌ Conflicts</div>
                    ${check.badCompanions.map(c => `<div style="font-size:0.82rem;color:var(--red-400)">• ${c.name}</div>`).join('')}
                </div>` : ''}
            ${!check.goodCompanions.length && !check.badCompanions.length ? `<div style="font-size:0.82rem;color:var(--text-muted)">No specific interactions with other plants in this bed.</div>` : ''}
            <div style="margin-top:0.75rem;padding-top:0.75rem;border-top:1px solid var(--border-subtle)">
                <div style="font-size:0.7rem;font-weight:700;color:var(--text-muted);text-transform:uppercase">Suggested Neighbors</div>
                ${check.suggestions.slice(0, 3).map(s => `<div style="font-size:0.82rem;color:var(--text-primary)">+ ${s.name}</div>`).join('')}
            </div>
          </div>`;
      side.innerHTML = html;

      // Color-code the planting-item based on score
      const items = document.querySelectorAll(`[data-bed-id="${bedId}"] .planting-item`);
      items.forEach(it => {
        if (it.contains(event.target)) {
          if (check.badCompanions.length) it.style.borderColor = 'var(--red-600)';
          else if (check.goodCompanions.length) it.style.borderColor = 'var(--green-600)';
        }
      });
    } catch (e) { }
  },

  findPlanting(plantingId) {
    for (const b of this._beds) {
      const pl = (b.plantings || []).find(x => x.id === plantingId);
      if (pl) return pl;
    }
    return null;
  },

  showNewGardenModal() {
    App.showModal('New Garden', `
      <div style="display:flex;flex-direction:column;gap:0.75rem">
        <div class="form-group"><label class="form-label">Garden Name *</label>
          <input class="form-control" id="g-name" placeholder="e.g. Backyard Veggie Patch"></div>
        <div class="form-group"><label class="form-label">Description</label>
          <input class="form-control" id="g-desc" placeholder="Optional notes"></div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.75rem">
          <div class="form-group"><label class="form-label">Width (ft)</label>
            <input class="form-control" id="g-w" type="number" value="20" min="1"></div>
          <div class="form-group"><label class="form-label">Height (ft)</label>
            <input class="form-control" id="g-h" type="number" value="20" min="1"></div>
        </div>
      </div>`,
      [{ label: 'Create Garden', primary: true, action: () => Gardens.saveNewGarden() }]);
  },

  async saveNewGarden() {
    const name = document.getElementById('g-name').value.trim();
    if (!name) { App.toast('Name is required', 'error'); return; }
    try {
      await App.api('/api/gardens', {
        method: 'POST', body: {
          name,
          description: document.getElementById('g-desc').value.trim() || null,
          width_ft: parseFloat(document.getElementById('g-w').value) || 20,
          height_ft: parseFloat(document.getElementById('g-h').value) || 20
        }
      });
      App.closeModal();
      App.toast('Garden created!', 'success');
      await this.loadGardens();
    } catch (e) { App.toast('Error: ' + e.message, 'error'); }
  },

  showEditGardenModal(id) {
    const g = this._gardens.find(x => x.id === id);
    if (!g) return;
    const esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/"/g, '&quot;');
    App.showModal('Edit Garden', `
      <div style="display:flex;flex-direction:column;gap:0.75rem">
        <div class="form-group"><label class="form-label">Garden Name *</label>
          <input class="form-control" id="eg-name" value="${esc(g.name)}"></div>
        <div class="form-group"><label class="form-label">Description</label>
          <input class="form-control" id="eg-desc" value="${esc(g.description || '')}"></div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.75rem">
          <div class="form-group"><label class="form-label">Width (ft)</label>
            <input class="form-control" id="eg-w" type="number" value="${g.width_ft}"></div>
          <div class="form-group"><label class="form-label">Height (ft)</label>
            <input class="form-control" id="eg-h" type="number" value="${g.height_ft}"></div>
        </div>
      </div>`,
      [{ label: 'Save', primary: true, action: () => Gardens.saveEditGarden(id) }]);
  },

  async saveEditGarden(id) {
    try {
      await App.api('/api/gardens/' + id, {
        method: 'PUT', body: {
          name: document.getElementById('eg-name').value.trim(),
          description: document.getElementById('eg-desc').value.trim() || null,
          width_ft: parseFloat(document.getElementById('eg-w').value) || 20,
          height_ft: parseFloat(document.getElementById('eg-h').value) || 20
        }
      });
      App.closeModal();
      App.toast('Garden updated!', 'success');
      await this.loadGardens();
    } catch (e) { App.toast('Error: ' + e.message, 'error'); }
  },

  async deleteGarden(id) {
    if (!confirm('Delete this garden and all its beds?')) return;
    try {
      await App.api('/api/gardens/' + id, { method: 'DELETE' });
      App.toast('Garden deleted', 'success');
      this._selectedGarden = null;
      document.getElementById('garden-detail').innerHTML = '';
      await this.loadGardens();
    } catch (e) { App.toast('Error: ' + e.message, 'error'); }
  },

  showAddBedModal() {
    if (!this._selectedGarden) { App.toast('Select a garden first', 'error'); return; }
    App.showModal('Add Bed', this._bedFormHtml({}),
      [{ label: 'Add Bed', primary: true, action: () => Gardens.saveNewBed() }]);
    this._attachBedFormEvents();
  },

  _bedFormHtml(b, prefix = 'b') {
    const esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
    return `
      <div style="display:flex;flex-direction:column;gap:0.75rem">
        <div class="form-group"><label class="form-label">Bed Name *</label>
          <input class="form-control" id="${prefix}-name" value="${esc(b.name || '')}" placeholder="e.g. Tomato Bed"></div>

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.75rem">
          <div class="form-group"><label class="form-label">Bed Type</label>
            <select class="form-control" id="${prefix}-type">
              <option value="raised" ${b.bed_type === 'raised' ? 'selected' : ''}>Raised Bed</option>
              <option value="in_ground" ${b.bed_type === 'in_ground' ? 'selected' : ''}>In Ground</option>
              <option value="container" ${b.bed_type === 'container' ? 'selected' : ''}>Container</option>
              <option value="row" ${b.bed_type === 'row' ? 'selected' : ''}>Row</option>
            </select>
          </div>
          <div class="form-group"><label class="form-label">Color</label>
            <input class="form-control" id="${prefix}-color" type="color" value="${b.color || '#3d6b4f'}"></div>
        </div>

        <div id="${prefix}-standard-dims" class="${b.bed_type === 'container' ? 'hidden' : ''}">
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.75rem">
            <div class="form-group"><label class="form-label">Width (ft)</label>
              <input class="form-control" id="${prefix}-w" type="number" value="${b.width_ft || 4}" min="0.1" step="0.1"></div>
            <div class="form-group"><label class="form-label">Length (ft)</label>
              <input class="form-control" id="${prefix}-h" type="number" value="${b.height_ft || 8}" min="0.1" step="0.1"></div>
          </div>
        </div>

        <div id="${prefix}-container-config" class="${b.bed_type === 'container' ? '' : 'hidden'}" style="padding:0.75rem;background:var(--surface-2);border-radius:8px">
          <div class="form-group"><label class="form-label">Container Shape</label>
            <select class="form-control" id="${prefix}-shape">
              <option value="round" ${b.container_shape === 'round' ? 'selected' : ''}>Round (Pot/Bucket)</option>
              <option value="rectangular" ${b.container_shape === 'rectangular' ? 'selected' : ''}>Rectangular (Planter Box)</option>
              <option value="grow_bag" ${b.container_shape === 'grow_bag' ? 'selected' : ''}>Grow Bag</option>
            </select>
          </div>
          <div id="${prefix}-dims-round" class="${b.container_shape === 'rectangular' ? 'hidden' : ''}">
             <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.75rem">
               <div class="form-group"><label class="form-label">Diameter (in)</label>
                 <input class="form-control" id="${prefix}-dia" type="number" value="${b.container_width || 12}"></div>
               <div class="form-group"><label class="form-label">Depth (in)</label>
                 <input class="form-control" id="${prefix}-depth" type="number" value="${b.container_depth || 12}"></div>
             </div>
          </div>
          <div id="${prefix}-dims-rect" class="${b.container_shape === 'rectangular' ? '' : 'hidden'}">
             <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:0.5rem">
               <div class="form-group"><label class="form-label">L (in)</label>
                 <input class="form-control" id="${prefix}-cl" type="number" value="${b.container_length || 24}"></div>
               <div class="form-group"><label class="form-label">W (in)</label>
                 <input class="form-control" id="${prefix}-cw" type="number" value="${b.container_width || 12}"></div>
               <div class="form-group"><label class="form-label">D (in)</label>
                 <input class="form-control" id="${prefix}-cd" type="number" value="${b.container_depth || 12}"></div>
             </div>
          </div>
          <div style="display:flex;justify-content:space-between;align-items:center;margin-top:0.5rem">
            <div style="font-size:0.8rem;color:var(--text-muted)">Volume: <span id="${prefix}-vol-display">0</span> gal</div>
            <button type="button" class="btn btn-secondary btn-sm" onclick="Gardens.calcVol('${prefix}')">Recalculate</button>
          </div>
        </div>

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.75rem">
          <div class="form-group"><label class="form-label">Soil Type</label>
            <select class="form-control" id="${prefix}-soil">
              <option value="loamy" ${b.soil_type === 'loamy' ? 'selected' : ''}>Loamy (Medium)</option>
              <option value="sandy" ${b.soil_type === 'sandy' ? 'selected' : ''}>Sandy (Fast)</option>
              <option value="clay" ${b.soil_type === 'clay' ? 'selected' : ''}>Clay (Slow)</option>
              <option value="potting_mix" ${b.soil_type === 'potting_mix' ? 'selected' : ''}>Potting Mix</option>
            </select>
          </div>
          <div class="form-group"><label class="form-label">Drainage</label>
            <select class="form-control" id="${prefix}-drainage">
              <option value="good" ${b.drainage === 'good' ? 'selected' : ''}>Good</option>
              <option value="excellent" ${b.drainage === 'excellent' ? 'selected' : ''}>Excellent</option>
              <option value="average" ${b.drainage === 'average' ? 'selected' : ''}>Average</option>
              <option value="poor" ${b.drainage === 'poor' ? 'selected' : ''}>Poor</option>
            </select>
          </div>
        </div>

        <div class="form-group"><label class="form-label">Notes</label>
          <textarea class="form-control" id="${prefix}-notes" rows="2" placeholder="Soil mix, amendments...">${esc(b.notes || '')}</textarea></div>
      </div>`;
  },

  _attachBedFormEvents(prefix = 'b') {
    const typeSel = document.getElementById(`${prefix}-type`);
    const shapeSel = document.getElementById(`${prefix}-shape`);

    typeSel.addEventListener('change', () => {
      const isContainer = typeSel.value === 'container';
      document.getElementById(`${prefix}-standard-dims`).classList.toggle('hidden', isContainer);
      document.getElementById(`${prefix}-container-config`).classList.toggle('hidden', !isContainer);
    });

    shapeSel.addEventListener('change', () => {
      const isRect = shapeSel.value === 'rectangular';
      document.getElementById(`${prefix}-dims-round`).classList.toggle('hidden', isRect);
      document.getElementById(`${prefix}-dims-rect`).classList.toggle('hidden', !isRect);
    });
  },

  calcVol(prefix) {
    const type = document.getElementById(`${prefix}-type`).value;
    if (type !== 'container') return;
    const shape = document.getElementById(`${prefix}-shape`).value;
    let gal = 0;
    if (shape === 'rectangular') {
      const l = parseFloat(document.getElementById(`${prefix}-cl`).value) || 0;
      const w = parseFloat(document.getElementById(`${prefix}-cw`).value) || 0;
      const d = parseFloat(document.getElementById(`${prefix}-cd`).value) || 0;
      gal = (l * w * d) / 231;
    } else {
      const dia = parseFloat(document.getElementById(`${prefix}-dia`).value) || 0;
      const d = parseFloat(document.getElementById(`${prefix}-depth`).value) || 0;
      const radius = dia / 2;
      gal = (Math.PI * radius * radius * d) / 231;
    }
    document.getElementById(`${prefix}-vol-display`).textContent = gal.toFixed(1);
    return gal;
  },

  async saveNewBed() {
    const name = document.getElementById('b-name').value.trim();
    if (!name) { App.toast('Bed name required', 'error'); return; }
    const type = document.getElementById('b-type').value;
    const vol = type === 'container' ? this.calcVol('b') : null;

    try {
      await App.api('/api/gardens/' + this._selectedGarden.id + '/beds', {
        method: 'POST', body: {
          name,
          width_ft: type === 'container' ? (parseFloat(document.getElementById('b-dia').value || document.getElementById('b-cw').value) / 12) : parseFloat(document.getElementById('b-w').value),
          height_ft: type === 'container' ? (parseFloat(document.getElementById('b-dia').value || document.getElementById('b-cl').value) / 12) : parseFloat(document.getElementById('b-h').value),
          bed_type: type,
          color: document.getElementById('b-color').value,
          notes: document.getElementById('b-notes').value.trim() || null,
          soil_type: document.getElementById('b-soil').value,
          drainage: document.getElementById('b-drainage').value,
          container_shape: type === 'container' ? document.getElementById('b-shape').value : null,
          container_width: type === 'container' ? parseFloat(document.getElementById('b-dia').value || document.getElementById('b-cw').value) : null,
          container_length: (type === 'container' && document.getElementById('b-shape').value === 'rectangular') ? parseFloat(document.getElementById('b-cl').value) : null,
          container_depth: type === 'container' ? parseFloat(document.getElementById('b-depth').value || document.getElementById('b-cd').value) : null,
          container_volume_gal: vol,
          x: 0, y: 0
        }
      });
      App.closeModal();
      App.toast('Bed added!', 'success');
      await this.loadBeds();
    } catch (e) { App.toast('Error: ' + e.message, 'error'); }
  },

  showEditBedModal(id) {
    const b = this._beds.find(x => x.id === id);
    if (!b) return;
    App.showModal('Edit Bed', this._bedFormHtml(b, 'eb'),
      [{ label: 'Save', primary: true, action: () => Gardens.saveEditBed(id) }]);
    this._attachBedFormEvents('eb');
    if (b.bed_type === 'container') Gardens.calcVol('eb');
  },

  async saveEditBed(id) {
    const name = document.getElementById('eb-name').value.trim();
    if (!name) { App.toast('Bed name required', 'error'); return; }
    const type = document.getElementById('eb-type').value;
    const vol = type === 'container' ? this.calcVol('eb') : null;

    try {
      await App.api('/api/beds/' + id, {
        method: 'PUT', body: {
          name,
          width_ft: type === 'container' ? (parseFloat(document.getElementById('eb-dia').value || document.getElementById('eb-cw').value) / 12) : parseFloat(document.getElementById('eb-w').value),
          height_ft: type === 'container' ? (parseFloat(document.getElementById('eb-dia').value || document.getElementById('eb-cl').value) / 12) : parseFloat(document.getElementById('eb-h').value),
          bed_type: type,
          color: document.getElementById('eb-color').value,
          notes: document.getElementById('eb-notes').value.trim() || null,
          soil_type: document.getElementById('eb-soil').value,
          drainage: document.getElementById('eb-drainage').value,
          container_shape: type === 'container' ? document.getElementById('eb-shape').value : null,
          container_width: type === 'container' ? parseFloat(document.getElementById('eb-dia').value || document.getElementById('eb-cw').value) : null,
          container_length: (type === 'container' && document.getElementById('eb-shape').value === 'rectangular') ? parseFloat(document.getElementById('eb-cl').value) : null,
          container_depth: type === 'container' ? parseFloat(document.getElementById('eb-depth').value || document.getElementById('eb-cd').value) : null,
          container_volume_gal: vol
        }
      });
      App.closeModal();
      App.toast('Bed updated!', 'success');
      await this.loadBeds();
    } catch (e) { App.toast('Error: ' + e.message, 'error'); }
  },

  async deleteBed(id) {
    if (!confirm('Delete this bed and all plantings?')) return;
    try {
      await App.api('/api/beds/' + id, { method: 'DELETE' });
      App.toast('Bed deleted', 'success');
      await this.loadBeds();
    } catch (e) { App.toast('Error: ' + e.message, 'error'); }
  },

  showAddPlantingModal(bedId) {
    App.showModal('Add Planting', `
      <div style="display:flex;flex-direction:column;gap:0.75rem">
        <div class="form-group"><label class="form-label">Plant *</label>
          <input class="form-control" id="p-search" placeholder="Type to search plants..." oninput="Gardens.searchPlantsModal(${bedId})">
          <div id="p-results" style="max-height:180px;overflow-y:auto;border:1px solid var(--border-default);border-radius:8px;margin-top:4px;display:none"></div>
          <input type="hidden" id="p-plant-id">
          <div id="p-selected" style="font-size:0.82rem;color:var(--green-400);margin-top:4px"></div>
        </div>

        <div id="p-companion-warnings" style="margin-bottom:0.5rem"></div>

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.75rem">
          <div class="form-group"><label class="form-label">Quantity</label>
            <input class="form-control" id="p-qty" type="number" value="1" min="1"></div>
          <div class="form-group"><label class="form-label">Status</label>
            <select class="form-control" id="p-status" onchange="Gardens.autoCalcHarvestDate('p')">
              <option value="planted">Planted</option>
              <option value="germinating">Germinating</option>
              <option value="active">Active/Growing</option>
            </select></div>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.75rem">
          <div class="form-group"><label class="form-label">Transplant Date</label>
            <input class="form-control" id="p-tdate" type="date" value="${new Date().toISOString().split('T')[0]}" onchange="Gardens.autoCalcHarvestDate('p')"></div>
          <div class="form-group"><label class="form-label">Expected Harvest</label>
            <input class="form-control" id="p-hdate" type="date"></div>
        </div>
        <div class="form-group"><label class="form-label">Notes</label>
          <textarea class="form-control" id="p-notes" rows="2"></textarea></div>
      </div>`,
      [{ label: 'Add Planting', primary: true, action: () => Gardens.savePlanting(bedId) }]);
  },

  async searchPlantsModal(bedId) {
    const q = document.getElementById('p-search').value.trim();
    const res = document.getElementById('p-results');
    if (q.length < 2) { res.style.display = 'none'; this._lastPlantResults = null; return; }
    try {
      const data = await App.api('/api/plants?search=' + encodeURIComponent(q) + '&limit=8');
      const plants = Array.isArray(data) ? data : (data.plants || []);
      this._lastPlantResults = plants;
      if (!plants.length) { res.style.display = 'none'; return; }
      res.style.display = 'block';
      res.innerHTML = plants.map(p => `
        <div style="padding:0.5rem 0.75rem;cursor:pointer;font-size:0.88rem;border-bottom:1px solid var(--border-subtle)"
             onmouseover="this.style.background='var(--surface-2)'" onmouseout="this.style.background=''"
             onclick="Gardens.selectPlant(${p.id}, ${bedId})">
          <span style="font-weight:600">${p.name}</span>
          ${p.variety ? `<span style="color:var(--text-muted);font-size:0.78rem;font-style:italic"> ${p.variety}</span>` : ''}
          <span class="badge badge-neutral" style="font-size:0.68rem;margin-left:0.4rem">${p.category || ''}</span>
        </div>`).join('');
    } catch (e) { }
  },

  async selectPlant(id, bedId) {
    const p = (this._lastPlantResults || []).find(x => x.id === id);
    if (!p) return;
    document.getElementById('p-plant-id').value = id;
    document.getElementById('p-search').value = p.name + (p.variety ? ' (' + p.variety + ')' : '');
    document.getElementById('p-selected').textContent = 'Selected: ' + p.name;
    document.getElementById('p-results').style.display = 'none';
    Gardens.autoCalcHarvestDate('p');

    // Check companion compatibility with bed
    const warnEl = document.getElementById('p-companion-warnings');
    warnEl.innerHTML = `<div style="font-size:0.75rem;color:var(--text-muted)">Checking companion compatibility...</div>`;
    try {
      const check = await App.api(`/api/companions/check-bed/${bedId}/${id}`);
      let html = '';
      if (check.goodCompanions.length) {
        html += `<div style="color:var(--green-400);font-size:0.75rem;margin-bottom:0.25rem">✅ Good matches in bed: ${check.goodCompanions.map(c => c.name).join(', ')}</div>`;
      }
      if (check.badCompanions.length) {
        html += `<div style="color:var(--red-400);font-size:0.75rem;margin-bottom:0.25rem">❌ Conflicts in bed: ${check.badCompanions.map(c => c.name).join(', ')}</div>`;
      }
      warnEl.innerHTML = html;
    } catch (e) { warnEl.innerHTML = ''; }
  },

  autoCalcHarvestDate(prefix = 'p') {
    const pIdStr = document.getElementById(`${prefix}-plant-id`)?.value;
    if (!pIdStr) return;
    const plantId = parseInt(pIdStr, 10);
    let plant = (this._lastPlantResults || []).find(x => x.id === plantId);
    if (!plant && prefix === 'ep') {
      const pl = this.findPlanting(parseInt(document.getElementById('ep-id')?.value, 10));
      if (pl && pl.plant_id === plantId) plant = { days_to_maturity_min: pl.days_to_maturity_min, days_to_maturity_max: pl.days_to_maturity_max };
    }
    if (!plant) return;

    const dtm = plant.days_to_maturity_max || plant.days_to_maturity_min;
    if (!dtm) return;

    const tDate = document.getElementById(`${prefix}-tdate`)?.value;
    const status = document.getElementById(`${prefix}-status`)?.value;
    const harvestEl = document.getElementById(`${prefix}-hdate`);
    if (!harvestEl) return;

    let baseStr = tDate;
    if ((status === 'planted' || status === 'active' || status === 'growing' || status === 'germinating') && !baseStr) {
      baseStr = new Date().toISOString().split('T')[0];
    }
    if (baseStr) {
      const baseDate = new Date(baseStr + 'T00:00:00');
      baseDate.setDate(baseDate.getDate() + dtm);
      harvestEl.value = baseDate.toISOString().split('T')[0];
    }
  },

  showEditPlantingModal(plantingId) {
    const pl = this.findPlanting(plantingId);
    if (!pl) return;
    const esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
    App.showModal('Edit Planting - ' + (pl.plant_name || 'Plant'), `
      <div style="display:flex;flex-direction:column;gap:0.75rem">
        <input type="hidden" id="ep-id" value="${pl.id}">
        <input type="hidden" id="ep-plant-id" value="${pl.plant_id}">
        
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.75rem">
          <div class="form-group"><label class="form-label">Quantity</label>
            <input class="form-control" id="ep-qty" type="number" value="${pl.quantity || 1}" min="1"></div>
          <div class="form-group"><label class="form-label">Status</label>
            <select class="form-control" id="ep-status" onchange="Gardens.autoCalcHarvestDate('ep')">
              <option value="planned" ${pl.status === 'planned' ? 'selected' : ''}>Planned</option>
              <option value="planted" ${pl.status === 'planted' ? 'selected' : ''}>Planted</option>
              <option value="germinating" ${pl.status === 'germinating' ? 'selected' : ''}>Germinating</option>
              <option value="growing" ${pl.status === 'growing' ? 'selected' : ''}>Growing</option>
              <option value="active" ${pl.status === 'active' ? 'selected' : ''}>Active</option>
              <option value="harvesting" ${pl.status === 'harvesting' ? 'selected' : ''}>Harvesting</option>
            </select></div>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.75rem">
          <div class="form-group"><label class="form-label">Transplant Date</label>
            <input class="form-control" id="ep-tdate" type="date" value="${pl.transplant_date || ''}" onchange="Gardens.autoCalcHarvestDate('ep')"></div>
          <div class="form-group"><label class="form-label">Expected Harvest</label>
            <input class="form-control" id="ep-hdate" type="date" value="${pl.harvest_date || ''}"></div>
        </div>
        <div class="form-group"><label class="form-label">Notes</label>
          <textarea class="form-control" id="ep-notes" rows="2">${esc(pl.notes)}</textarea></div>
      </div>`,
      [{ label: 'Save Changes', primary: true, action: () => Gardens.saveEditPlanting(plantingId) }]);
  },

  async saveEditPlanting(id) {
    const pl = this.findPlanting(id);
    if (!pl) return;
    try {
      await App.api('/api/plantings/' + id, {
        method: 'PUT', body: {
          bed_id: pl.bed_id,
          quantity: parseInt(document.getElementById('ep-qty').value, 10) || 1,
          status: document.getElementById('ep-status').value,
          transplant_date: document.getElementById('ep-tdate').value || null,
          harvest_date: document.getElementById('ep-hdate').value || null,
          notes: document.getElementById('ep-notes').value.trim() || null
        }
      });
      App.closeModal();
      App.toast('Planting updated!', 'success');
      await this.loadBeds();
    } catch (e) { App.toast('Error: ' + e.message, 'error'); }
  },

  async savePlanting(bedId) {
    const plantId = document.getElementById('p-plant-id').value;
    if (!plantId) { App.toast('Select a plant first', 'error'); return; }
    if (!this._selectedGarden) { App.toast('No garden selected', 'error'); return; }
    try {
      await App.api('/api/plantings', {
        method: 'POST', body: {
          bed_id: bedId,
          plant_id: parseInt(plantId, 10),
          garden_id: this._selectedGarden.id,
          quantity: parseInt(document.getElementById('p-qty').value, 10) || 1,
          status: document.getElementById('p-status').value,
          transplant_date: document.getElementById('p-tdate').value || null,
          harvest_date: document.getElementById('p-hdate').value || null,
          notes: document.getElementById('p-notes').value.trim() || null
        }
      });
      App.closeModal();
      App.toast('Planting added!', 'success');
      await this.loadBeds();
    } catch (e) { App.toast('Error: ' + e.message, 'error'); }
  },

  async deletePlanting(id) {
    if (!confirm('Remove this planting?')) return;
    try {
      await App.api('/api/plantings/' + id, { method: 'DELETE' });
      App.toast('Planting removed', 'success');
      await this.loadBeds();
    } catch (e) { App.toast('Error: ' + e.message, 'error'); }
  },

  showLogEventModal(entityType, entityId, entityName) {
    let nameToDisplay = entityName || 'Item';
    if (entityType === 'planting') {
      const pl = this.findPlanting(entityId);
      nameToDisplay = pl ? (pl.plant_name || 'Plant') : 'Plant';
    }
    App.showModal('Log Event - ' + nameToDisplay, `
      <div style="display:flex;flex-direction:column;gap:0.75rem">
        <div class="form-group"><label class="form-label">Event Type</label>
          <select class="form-control" id="ev-type" onchange="Gardens.toggleLogFields()">
            <option value="watering">Watering</option>
            <option value="fertilizing">Fertilizing</option>
            <option value="pruning">Pruning</option>
            <option value="pest_treatment">Pest Sighting / Treatment</option>
            <option value="observation">Observation / Health</option>
            <option value="compost">Compost / Topdress</option>
            <option value="flowering">Flowering Start</option>
            <option value="fruiting">Fruiting Start</option>
            <option value="other">Other</option>
          </select></div>

        <div id="ev-fertilizer-fields" class="hidden" style="padding:0.75rem;background:var(--surface-2);border-radius:8px">
          <div class="form-group"><label class="form-label">Fertilizer Type</label>
            <input class="form-control" id="ev-fert-type" placeholder="e.g. Fish Emulsion"></div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.75rem">
            <div class="form-group"><label class="form-label">Amount</label>
              <input class="form-control" id="ev-fert-amt" type="number" step="0.1"></div>
            <div class="form-group"><label class="form-label">Unit</label>
              <input class="form-control" id="ev-fert-unit" placeholder="oz, tbsp..."></div>
          </div>
          <div class="form-group"><label class="form-label">NPK (%)</label>
            <input class="form-control" id="ev-npk" placeholder="e.g. 5-1-1"></div>
        </div>

        <div id="ev-compost-fields" class="hidden" style="padding:0.75rem;background:var(--surface-2);border-radius:8px">
          <div class="form-group"><label class="form-label">Compost Type</label>
            <input class="form-control" id="ev-compost-type" placeholder="e.g. Mushroom, Worm castings"></div>
        </div>

        <div id="ev-health-fields" class="hidden" style="padding:0.75rem;background:var(--surface-2);border-radius:8px">
          <label class="form-label">Symptoms</label>
          <div style="display:flex;flex-wrap:wrap;gap:0.4rem;margin-bottom:0.5rem">
            ${['yellowing leaves', 'spots', 'wilting', 'holes', 'stunted', 'mold', 'pests'].map(s =>
      `<span class="badge badge-neutral" style="cursor:pointer" onclick="Gardens.addSymptom('${s}')">${s}</span>`
    ).join('')}
          </div>
          <input class="form-control" id="ev-symptoms" placeholder="Selected symptoms...">
        </div>

        <div class="form-group"><label class="form-label">Date</label>
          <input class="form-control" id="ev-date" type="date" value="${new Date().toISOString().split('T')[0]}"></div>

        <div class="form-group"><label class="form-label">Photo</label>
          <input type="file" id="ev-photo" class="form-control" accept="image/*"></div>

        <div class="form-group"><label class="form-label">Notes</label>
          <textarea class="form-control" id="ev-notes" rows="2" placeholder="What did you do?"></textarea></div>
      </div>`,
      [{ label: 'Log Event', primary: true, action: () => Gardens.saveEvent(entityType, entityId) }]);
  },

  toggleLogFields() {
    const type = document.getElementById('ev-type').value;
    document.getElementById('ev-fertilizer-fields').classList.toggle('hidden', type !== 'fertilizing');
    document.getElementById('ev-compost-fields').classList.toggle('hidden', type !== 'compost');
    document.getElementById('ev-health-fields').classList.toggle('hidden', type !== 'observation' && type !== 'pest_treatment');
  },

  addSymptom(s) {
    const input = document.getElementById('ev-symptoms');
    const existing = input.value.split(',').map(x => x.trim()).filter(x => x);
    if (!existing.includes(s)) {
      existing.push(s);
      input.value = existing.join(', ');
    }
  },

  async saveEvent(entityType, entityId) {
    const formData = new FormData();
    if (entityType === 'planting') formData.append('planting_id', entityId);
    else if (entityType === 'bed') formData.append('bed_id', entityId);
    else if (entityType === 'garden') formData.append('garden_id', entityId);
    formData.append('event_type', document.getElementById('ev-type').value);
    formData.append('event_date', document.getElementById('ev-date').value);
    formData.append('notes', document.getElementById('ev-notes').value.trim() || '');

    if (document.getElementById('ev-type').value === 'fertilizing') {
      formData.append('fertilizer_type', document.getElementById('ev-fert-type').value);
      formData.append('fertilizer_amount', document.getElementById('ev-fert-amt').value);
      formData.append('fertilizer_unit', document.getElementById('ev-fert-unit').value);
      formData.append('npk', document.getElementById('ev-npk').value);
    } else if (document.getElementById('ev-type').value === 'compost') {
      formData.append('compost_type', document.getElementById('ev-compost-type').value);
    } else if (document.getElementById('ev-type').value === 'observation' || document.getElementById('ev-type').value === 'pest_treatment') {
      formData.append('symptoms', document.getElementById('ev-symptoms').value);
    }

    const photoFile = document.getElementById('ev-photo').files[0];
    if (photoFile) formData.append('photo', photoFile);

    try {
      await App.api('/api/events', { method: 'POST', body: formData });
      App.closeModal();
      App.toast('Event logged!', 'success');
    } catch (e) { App.toast('Error: ' + e.message, 'error'); }
  },

  logHarvest(plantingId) {
    const pl = this.findPlanting(plantingId);
    const plantName = pl ? (pl.plant_name || 'Plant') : 'Plant';
    App.showModal('Log Harvest - ' + plantName, `
      <div style="display:flex;flex-direction:column;gap:0.75rem">
        <div class="form-group"><label class="form-label">Harvest Date</label>
          <input class="form-control" id="hv-date" type="date" value="${new Date().toISOString().split('T')[0]}"></div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.75rem">
          <div class="form-group"><label class="form-label">Weight (grams)</label>
            <input class="form-control" id="hv-weight" type="number" placeholder="500"></div>
          <div class="form-group"><label class="form-label">Quantity (count)</label>
            <input class="form-control" id="hv-qty" type="number" placeholder="e.g. 6"></div>
        </div>
        <div class="form-group"><label class="form-label">Notes</label>
          <textarea class="form-control" id="hv-notes" rows="2" placeholder="Quality, observations..."></textarea></div>
      </div>`,
      [{ label: 'Log Harvest', primary: true, action: () => Gardens.saveHarvest(plantingId) }]);
  },

  async saveHarvest(plantingId) {
    const pl = this.findPlanting(plantingId);
    if (!pl || !pl.plant_id) { App.toast('Planting not found', 'error'); return; }
    const weight = document.getElementById('hv-weight').value;
    if (!weight) { App.toast('Enter weight', 'error'); return; }
    try {
      await App.api('/api/harvests', {
        method: 'POST', body: {
          planting_id: plantingId,
          plant_id: pl.plant_id,
          garden_id: this._selectedGarden ? this._selectedGarden.id : null,
          quantity: parseFloat(weight),
          unit: 'g',
          harvest_date: document.getElementById('hv-date').value,
          notes: document.getElementById('hv-notes').value.trim() || null
        }
      });
      App.closeModal();
      App.toast('Harvest logged!', 'success');
      await this.loadBeds();
    } catch (e) { App.toast('Error: ' + e.message, 'error'); }
  }
};
