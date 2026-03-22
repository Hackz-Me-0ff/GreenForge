var Gardens = {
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
    el.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:1rem;flex-wrap:wrap;gap:0.5rem">
      <h2 style="margin:0;font-size:1.1rem">${this._selectedGarden.name} - Beds</h2>
      <button class="btn btn-secondary btn-sm" onclick="Gardens.showAddBedModal()">+ Add Bed</button>
    </div>
    <div id="beds-list"><div class="skeleton" style="height:120px;border-radius:12px"></div></div>`;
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
    } catch (e) {
      el.innerHTML = `<div class="alert alert-danger">Error: ${e.message}</div>`;
    }
  },

  renderBed(bed) {
    const plantings = bed.plantings || [];
    const now = new Date().toISOString().split('T')[0];
    const statusColor = { planted: 'blue', germinating: 'yellow', active: 'green', harvesting: 'green', dormant: 'neutral', failed: 'red', planned: 'neutral', growing: 'green' };
    return `<div class="card">
      <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:0.75rem;flex-wrap:wrap;gap:0.5rem">
        <div style="display:flex;align-items:center;gap:0.75rem">
          <div style="width:14px;height:14px;border-radius:3px;background:${bed.color || 'var(--green-700)'};flex-shrink:0"></div>
          <div>
            <div style="font-weight:700;font-size:0.95rem">${bed.name}</div>
            <div style="font-size:0.75rem;color:var(--text-muted)">${bed.width_ft} x ${bed.height_ft} ft - ${bed.bed_type || 'raised'} bed - ${bed.width_ft * bed.height_ft} sqft</div>
          </div>
        </div>
        <div style="display:flex;gap:0.4rem;align-items:center">
          <span class="badge badge-neutral">${plantings.length} plant${plantings.length !== 1 ? 's' : ''}</span>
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
              return `<div style="display:flex;align-items:center;gap:0.75rem;padding:0.6rem;background:var(--surface-2);border-radius:8px;border:1px solid ${harvestDue ? 'var(--yellow-600)' : 'var(--border-subtle)'}">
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
                  <button class="btn btn-secondary btn-sm" style="font-size:0.72rem;padding:0.2rem 0.5rem" onclick="Gardens.logEvent(${p.id})">Log</button>
                  <button class="btn btn-secondary btn-sm" style="font-size:0.72rem;padding:0.2rem 0.5rem" onclick="Gardens.logHarvest(${p.id})">Harvest</button>
                  <button class="btn btn-danger btn-sm" style="font-size:0.72rem;padding:0.2rem 0.5rem" onclick="Gardens.deletePlanting(${p.id})">X</button>
                </div>
              </div>`;
            }).join('')}
          </div>`
      }
    </div>`;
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
      await App.api('/api/gardens', { method: 'POST', body: {
        name,
        description: document.getElementById('g-desc').value.trim() || null,
        width_ft: parseFloat(document.getElementById('g-w').value) || 20,
        height_ft: parseFloat(document.getElementById('g-h').value) || 20
      } });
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
      await App.api('/api/gardens/' + id, { method: 'PUT', body: {
        name: document.getElementById('eg-name').value.trim(),
        description: document.getElementById('eg-desc').value.trim() || null,
        width_ft: parseFloat(document.getElementById('eg-w').value) || 20,
        height_ft: parseFloat(document.getElementById('eg-h').value) || 20
      } });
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
    App.showModal('Add Bed', `
      <div style="display:flex;flex-direction:column;gap:0.75rem">
        <div class="form-group"><label class="form-label">Bed Name *</label>
          <input class="form-control" id="b-name" placeholder="e.g. Tomato Bed"></div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.75rem">
          <div class="form-group"><label class="form-label">Width (ft)</label>
            <input class="form-control" id="b-w" type="number" value="4" min="1"></div>
          <div class="form-group"><label class="form-label">Length (ft)</label>
            <input class="form-control" id="b-h" type="number" value="8" min="1"></div>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.75rem">
          <div class="form-group"><label class="form-label">Bed Type</label>
            <select class="form-control" id="b-type">
              <option value="raised">Raised Bed</option>
              <option value="in_ground">In Ground</option>
              <option value="container">Container</option>
              <option value="row">Row</option>
            </select>
          </div>
          <div class="form-group"><label class="form-label">Color</label>
            <input class="form-control" id="b-color" type="color" value="#3d6b4f"></div>
        </div>
        <div class="form-group"><label class="form-label">Notes</label>
          <textarea class="form-control" id="b-notes" rows="2" placeholder="Soil mix, amendments..."></textarea></div>
      </div>`,
    [{ label: 'Add Bed', primary: true, action: () => Gardens.saveNewBed() }]);
  },

  async saveNewBed() {
    const name = document.getElementById('b-name').value.trim();
    if (!name) { App.toast('Bed name required', 'error'); return; }
    try {
      await App.api('/api/gardens/' + this._selectedGarden.id + '/beds', { method: 'POST', body: {
        name,
        width_ft: parseFloat(document.getElementById('b-w').value) || 4,
        height_ft: parseFloat(document.getElementById('b-h').value) || 8,
        bed_type: document.getElementById('b-type').value,
        color: document.getElementById('b-color').value,
        notes: document.getElementById('b-notes').value.trim() || null,
        x: 0, y: 0
      } });
      App.closeModal();
      App.toast('Bed added!', 'success');
      await this.loadBeds();
    } catch (e) { App.toast('Error: ' + e.message, 'error'); }
  },

  showEditBedModal(id) {
    const b = this._beds.find(x => x.id === id);
    if (!b) return;
    const esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
    App.showModal('Edit Bed', `
      <div style="display:flex;flex-direction:column;gap:0.75rem">
        <div class="form-group"><label class="form-label">Bed Name *</label>
          <input class="form-control" id="eb-name" value="${esc(b.name)}"></div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.75rem">
          <div class="form-group"><label class="form-label">Width (ft)</label>
            <input class="form-control" id="eb-w" type="number" value="${b.width_ft}"></div>
          <div class="form-group"><label class="form-label">Length (ft)</label>
            <input class="form-control" id="eb-h" type="number" value="${b.height_ft}"></div>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.75rem">
          <div class="form-group"><label class="form-label">Bed Type</label>
            <select class="form-control" id="eb-type">
              <option value="raised" ${b.bed_type === 'raised' ? 'selected' : ''}>Raised Bed</option>
              <option value="in_ground" ${b.bed_type === 'in_ground' ? 'selected' : ''}>In Ground</option>
              <option value="container" ${b.bed_type === 'container' ? 'selected' : ''}>Container</option>
              <option value="row" ${b.bed_type === 'row' ? 'selected' : ''}>Row</option>
            </select></div>
          <div class="form-group"><label class="form-label">Color</label>
            <input class="form-control" id="eb-color" type="color" value="${b.color || '#3d6b4f'}"></div>
        </div>
        <div class="form-group"><label class="form-label">Notes</label>
          <textarea class="form-control" id="eb-notes" rows="2">${esc(b.notes || '')}</textarea></div>
      </div>`,
    [{ label: 'Save', primary: true, action: () => Gardens.saveEditBed(id) }]);
  },

  async saveEditBed(id) {
    const b = this._beds.find(x => x.id === id);
    if (!b) return;
    try {
      await App.api('/api/beds/' + id, { method: 'PUT', body: {
        ...b,
        name: document.getElementById('eb-name').value.trim(),
        width_ft: parseFloat(document.getElementById('eb-w').value) || 4,
        height_ft: parseFloat(document.getElementById('eb-h').value) || 8,
        bed_type: document.getElementById('eb-type').value,
        color: document.getElementById('eb-color').value,
        notes: document.getElementById('eb-notes').value.trim() || null
      } });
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
          <input class="form-control" id="p-search" placeholder="Type to search plants..." oninput="Gardens.searchPlantsModal()">
          <div id="p-results" style="max-height:180px;overflow-y:auto;border:1px solid var(--border-default);border-radius:8px;margin-top:4px;display:none"></div>
          <input type="hidden" id="p-plant-id">
          <div id="p-selected" style="font-size:0.82rem;color:var(--green-400);margin-top:4px"></div>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.75rem">
          <div class="form-group"><label class="form-label">Quantity</label>
            <input class="form-control" id="p-qty" type="number" value="1" min="1"></div>
          <div class="form-group"><label class="form-label">Status</label>
            <select class="form-control" id="p-status">
              <option value="planted">Planted</option>
              <option value="germinating">Germinating</option>
              <option value="active">Active/Growing</option>
            </select></div>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.75rem">
          <div class="form-group"><label class="form-label">Transplant Date</label>
            <input class="form-control" id="p-tdate" type="date" value="${new Date().toISOString().split('T')[0]}"></div>
          <div class="form-group"><label class="form-label">Expected Harvest</label>
            <input class="form-control" id="p-hdate" type="date"></div>
        </div>
        <div class="form-group"><label class="form-label">Notes</label>
          <textarea class="form-control" id="p-notes" rows="2"></textarea></div>
      </div>`,
    [{ label: 'Add Planting', primary: true, action: () => Gardens.savePlanting(bedId) }]);
  },

  async searchPlantsModal() {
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
             onclick="Gardens.selectPlant(${p.id})">
          <span style="font-weight:600">${p.name}</span>
          ${p.variety ? `<span style="color:var(--text-muted);font-size:0.78rem;font-style:italic"> ${p.variety}</span>` : ''}
          <span class="badge badge-neutral" style="font-size:0.68rem;margin-left:0.4rem">${p.category || ''}</span>
        </div>`).join('');
    } catch (e) {}
  },

  selectPlant(id) {
    const p = (this._lastPlantResults || []).find(x => x.id === id);
    if (!p) return;
    document.getElementById('p-plant-id').value = id;
    document.getElementById('p-search').value = p.name + (p.variety ? ' (' + p.variety + ')' : '');
    document.getElementById('p-selected').textContent = 'Selected: ' + p.name;
    document.getElementById('p-results').style.display = 'none';
  },

  async savePlanting(bedId) {
    const plantId = document.getElementById('p-plant-id').value;
    if (!plantId) { App.toast('Select a plant first', 'error'); return; }
    if (!this._selectedGarden) { App.toast('No garden selected', 'error'); return; }
    try {
      await App.api('/api/plantings', { method: 'POST', body: {
        bed_id: bedId,
        plant_id: parseInt(plantId, 10),
        garden_id: this._selectedGarden.id,
        quantity: parseInt(document.getElementById('p-qty').value, 10) || 1,
        status: document.getElementById('p-status').value,
        transplant_date: document.getElementById('p-tdate').value || null,
        harvest_date: document.getElementById('p-hdate').value || null,
        notes: document.getElementById('p-notes').value.trim() || null
      } });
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

  logEvent(plantingId) {
    const pl = this.findPlanting(plantingId);
    const plantName = pl ? (pl.plant_name || 'Plant') : 'Plant';
    App.showModal('Log Event - ' + plantName, `
      <div style="display:flex;flex-direction:column;gap:0.75rem">
        <div class="form-group"><label class="form-label">Event Type</label>
          <select class="form-control" id="ev-type">
            <option value="watering">Watering</option>
            <option value="fertilizing">Fertilizing</option>
            <option value="pruning">Pruning</option>
            <option value="pest_treatment">Pest Treatment</option>
            <option value="observation">Observation</option>
            <option value="other">Other</option>
          </select></div>
        <div class="form-group"><label class="form-label">Date</label>
          <input class="form-control" id="ev-date" type="date" value="${new Date().toISOString().split('T')[0]}"></div>
        <div class="form-group"><label class="form-label">Notes</label>
          <textarea class="form-control" id="ev-notes" rows="2" placeholder="What did you do?"></textarea></div>
      </div>`,
    [{ label: 'Log Event', primary: true, action: () => Gardens.saveEvent(plantingId) }]);
  },

  async saveEvent(plantingId) {
    try {
      await App.api('/api/events', { method: 'POST', body: {
        planting_id: plantingId,
        event_type: document.getElementById('ev-type').value,
        event_date: document.getElementById('ev-date').value,
        notes: document.getElementById('ev-notes').value.trim() || null
      } });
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
      await App.api('/api/harvests', { method: 'POST', body: {
        planting_id: plantingId,
        plant_id: pl.plant_id,
        garden_id: this._selectedGarden ? this._selectedGarden.id : null,
        quantity: parseFloat(weight),
        unit: 'g',
        harvest_date: document.getElementById('hv-date').value,
        notes: document.getElementById('hv-notes').value.trim() || null
      } });
      App.closeModal();
      App.toast('Harvest logged!', 'success');
      await this.loadBeds();
    } catch (e) { App.toast('Error: ' + e.message, 'error'); }
  }
};
