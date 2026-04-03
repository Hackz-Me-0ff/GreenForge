"use strict";
const Plants = {
  _page: 1,
  _perPage: 24,
  _total: 0,
  _category: '',
  _search: '',
  _searchTimer: null,

  async render(container) {
    container.innerHTML = `
      <div class="page-header">
        <h1 class="page-title">Plant Database</h1>
        <button class="btn btn-primary" onclick="Plants.showAddModal()">+ Add Custom Plant</button>
      </div>

      <div class="filters-bar" style="flex-wrap:wrap;gap:0.5rem">
        <input type="text" id="plant-search" placeholder="Search plants..." style="min-width:200px;flex:1"
          oninput="Plants.debounceSearch()">
        <div class="filter-chips">
          <button class="filter-chip active" data-cat="" onclick="Plants.setCategory(this,'')">All</button>
          <button class="filter-chip" data-cat="vegetable" onclick="Plants.setCategory(this,'vegetable')">Vegetables</button>
          <button class="filter-chip" data-cat="herb" onclick="Plants.setCategory(this,'herb')">Herbs</button>
          <button class="filter-chip" data-cat="flower" onclick="Plants.setCategory(this,'flower')">Flowers</button>
          <button class="filter-chip" data-cat="fruit" onclick="Plants.setCategory(this,'fruit')">Fruit</button>
          <button class="filter-chip" data-cat="tree" onclick="Plants.setCategory(this,'tree')">Trees</button>
        </div>
      </div>

      <div id="plants-meta" style="font-size:0.8rem;color:var(--text-muted);margin-bottom:0.75rem"></div>
      <div id="plants-grid" class="plants-grid"></div>
      <div id="plants-pagination" style="display:flex;justify-content:center;gap:0.5rem;margin-top:1.5rem;flex-wrap:wrap"></div>

      <!-- Detail Panel -->
      <div id="plant-panel-overlay" style="display:none;position:fixed;inset:0;background:rgba(0,0,0,0.5);z-index:200" onclick="Plants.closePanel()"></div>
      <div id="plant-panel" style="display:none;position:fixed;top:0;right:0;width:min(480px,100vw);height:100vh;background:var(--surface-1);border-left:1px solid var(--border-default);z-index:201;overflow-y:auto;transition:transform 0.25s ease;transform:translateX(100%)">
        <div id="plant-panel-content"></div>
      </div>`;

    this._page = 1;
    this._category = '';
    this._search = '';
    await this.loadPlants();
  },

  debounceSearch() {
    clearTimeout(this._searchTimer);
    this._searchTimer = setTimeout(() => {
      this._search = document.getElementById('plant-search').value;
      this._page = 1;
      this.loadPlants();
    }, 350);
  },

  setCategory(el, cat) {
    document.querySelectorAll('.filter-chip').forEach(c => c.classList.remove('active'));
    el.classList.add('active');
    this._category = cat;
    this._page = 1;
    this.loadPlants();
  },

  async loadPlants() {
    const grid = document.getElementById('plants-grid');
    grid.innerHTML = Array(6).fill(`<div class="plant-card skeleton" style="height:140px"></div>`).join('');

    let url = '/api/plants?limit=' + this._perPage + '&offset=' + ((this._page - 1) * this._perPage);
    if (this._search) url += '&search=' + encodeURIComponent(this._search);
    if (this._category) url += '&category=' + this._category;

    try {
      const data = await App.api(url);
      const plants = Array.isArray(data) ? data : (data.plants || []);
      this._total = Array.isArray(data) ? plants.length : (data.total || plants.length);

      const meta = document.getElementById('plants-meta');
      meta.textContent = plants.length === 0 ? 'No plants found' :
        'Showing ' + ((this._page - 1) * this._perPage + 1) + '-' + Math.min(this._page * this._perPage, this._total) +
        (this._total > plants.length ? ' of ' + this._total : ' plants');

      if (plants.length === 0) {
        grid.innerHTML = `<div class="empty-state" style="grid-column:1/-1">
          <span class="empty-state-icon">P</span>
          <h3>No plants found</h3>
          <p>Try a different search or category.</p>
          <button class="btn btn-primary btn-sm" onclick="Plants.showAddModal()">Add Custom Plant</button>
        </div>`;
        document.getElementById('plants-pagination').innerHTML = '';
        return;
      }

      const catColor = { vegetable: 'green', herb: 'blue', flower: 'yellow', fruit: 'orange', tree: 'neutral', shrub: 'neutral' };
      const sunIcon = { full_sun: 'sun', partial_shade: 'part', full_shade: 'shade' };
      const waterIcon = { low: 'low', moderate: 'med', high: 'high' };

      grid.innerHTML = plants.map(p => `
        <div class="plant-card" onclick="Plants.showDetail(${p.id})" style="cursor:pointer">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:0.5rem;margin-bottom:0.5rem">
            <div style="min-width:0">
              <div class="plant-name" style="font-size:0.95rem;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${p.name}</div>
              ${p.variety ? `<div style="font-size:0.72rem;color:var(--text-muted);font-style:italic;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${p.variety}</div>` : ''}
            </div>
            <span class="badge badge-${catColor[p.category] || 'neutral'}" style="white-space:nowrap;flex-shrink:0">${p.category || ''}</span>
          </div>
          <div style="display:flex;flex-wrap:wrap;gap:0.4rem;font-size:0.75rem;color:var(--text-muted)">
            ${p.days_to_maturity_min ? `<span class="plant-meta-chip">${p.days_to_maturity_min}-${p.days_to_maturity_max}d</span>` : ''}
            ${p.spacing_in ? `<span class="plant-meta-chip">${p.spacing_in}" apart</span>` : ''}
            ${p.sun_requirement ? `<span class="plant-meta-chip">${sunIcon[p.sun_requirement] || p.sun_requirement}</span>` : ''}
            ${p.water_needs ? `<span class="plant-meta-chip">water:${waterIcon[p.water_needs] || p.water_needs}</span>` : ''}
            ${p.hardiness_zone_min ? `<span class="plant-meta-chip">z${p.hardiness_zone_min}-${p.hardiness_zone_max}</span>` : ''}
          </div>
          ${p.description ? `<div style="font-size:0.75rem;color:var(--text-secondary);margin-top:0.5rem;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical">${p.description}</div>` : ''}
          ${p.is_custom ? `<div style="font-size:0.7rem;color:var(--green-400);margin-top:0.4rem;font-weight:600">Custom</div>` : ''}
        </div>`).join('');

      this.renderPagination(plants.length);
    } catch (e) {
      grid.innerHTML = `<div class="alert alert-danger" style="grid-column:1/-1">Error: ${e.message}</div>`;
    }
  },

  renderPagination(count) {
    const pg = document.getElementById('plants-pagination');
    if (count < this._perPage && this._page === 1) { pg.innerHTML = ''; return; }
    const hasPrev = this._page > 1;
    const hasNext = count === this._perPage;
    pg.innerHTML = `
      <button class="btn btn-secondary btn-sm" onclick="Plants.goPage(${this._page - 1})" ${hasPrev ? '' : 'disabled'}>Previous</button>
      <span style="line-height:2rem;font-size:0.85rem;color:var(--text-muted)">Page ${this._page}</span>
      <button class="btn btn-secondary btn-sm" onclick="Plants.goPage(${this._page + 1})" ${hasNext ? '' : 'disabled'}>Next</button>`;
  },

  goPage(p) {
    this._page = p;
    this.loadPlants();
    window.scrollTo(0, 0);
  },

  async showDetail(id) {
    const panel = document.getElementById('plant-panel');
    const overlay = document.getElementById('plant-panel-overlay');
    const content = document.getElementById('plant-panel-content');

    content.innerHTML = `<div style="padding:2rem"><div class="skeleton skeleton-title" style="width:60%"></div><div class="skeleton skeleton-text" style="width:40%;margin-top:8px"></div></div>`;
    panel.style.display = 'block';
    overlay.style.display = 'block';
    setTimeout(() => { panel.style.transform = 'translateX(0)'; }, 10);

    try {
      const p = await App.api('/api/plants/' + id);
      const catColor = { vegetable: 'green', herb: 'blue', flower: 'yellow', fruit: 'orange', tree: 'neutral', shrub: 'neutral' };
      const sunLabel = { full_sun: 'Full Sun', partial_shade: 'Partial Shade', full_shade: 'Full Shade' };
      const waterLabel = { low: 'Low', moderate: 'Moderate', high: 'High' };

      const plantingInfo = [];
      if (p.seed_start_indoor_weeks) plantingInfo.push(`Start indoors ${p.seed_start_indoor_weeks} weeks before last frost`);
      if (p.transplant_after_frost_weeks !== null && p.transplant_after_frost_weeks !== undefined) {
        plantingInfo.push(`Transplant ${p.transplant_after_frost_weeks} weeks after last frost`);
      }
      if (p.direct_sow_after_frost_weeks !== null && p.direct_sow_after_frost_weeks !== undefined) {
        plantingInfo.push(`Direct sow ${p.direct_sow_after_frost_weeks} weeks after last frost`);
      }

      content.innerHTML = `
        <div style="position:sticky;top:0;background:var(--surface-1);border-bottom:1px solid var(--border-default);padding:1rem 1.25rem;display:flex;justify-content:space-between;align-items:center;z-index:1">
          <span class="badge badge-${catColor[p.category] || 'neutral'}">${p.category || ''}</span>
          <div style="display:flex;gap:0.5rem">
            ${p.is_custom ? `<button class="btn btn-secondary btn-sm" onclick="Plants.showEditModal(${p.id})">Edit</button>` : ''}
            <button class="btn btn-primary btn-sm" onclick="App.navigate('gardens')">Plant This</button>
            <button class="btn btn-secondary btn-sm" onclick="Plants.closePanel()">Close</button>
          </div>
        </div>

        <div style="padding:1.25rem">
          <h2 style="margin:0 0 0.2rem">${p.name}</h2>
          ${p.variety ? `<div style="font-size:0.85rem;color:var(--text-muted);font-style:italic;margin-bottom:1rem">${p.variety}</div>` : '<div style="margin-bottom:1rem"></div>'}

          ${p.description ? `<p style="font-size:0.9rem;color:var(--text-secondary);line-height:1.6;margin-bottom:1.25rem">${p.description}</p>` : ''}

          <!-- Key Stats Grid -->
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.6rem;margin-bottom:1.5rem">
            ${p.days_to_maturity_min ? `
              <div class="stat-mini">
                <div class="stat-mini-label">Days to Maturity</div>
                <div class="stat-mini-value">${p.days_to_maturity_min}-${p.days_to_maturity_max}d</div>
              </div>` : ''}
            ${p.spacing_in ? `
              <div class="stat-mini">
                <div class="stat-mini-label">Spacing</div>
                <div class="stat-mini-value">${p.spacing_in}" x ${p.row_spacing_in || p.spacing_in}"</div>
              </div>` : ''}
            ${p.sun_requirement ? `
              <div class="stat-mini">
                <div class="stat-mini-label">Sun</div>
                <div class="stat-mini-value">${sunLabel[p.sun_requirement] || p.sun_requirement}</div>
              </div>` : ''}
            ${p.water_needs ? `
              <div class="stat-mini">
                <div class="stat-mini-label">Water Needs</div>
                <div class="stat-mini-value">${waterLabel[p.water_needs] || p.water_needs}</div>
              </div>` : ''}
            ${p.planting_depth_in ? `
              <div class="stat-mini">
                <div class="stat-mini-label">Planting Depth</div>
                <div class="stat-mini-value">${p.planting_depth_in}"</div>
              </div>` : ''}
            ${p.hardiness_zone_min ? `
              <div class="stat-mini">
                <div class="stat-mini-label">Hardiness Zones</div>
                <div class="stat-mini-value">${p.hardiness_zone_min}-${p.hardiness_zone_max}</div>
              </div>` : ''}
          </div>

          <!-- Planting Schedule -->
          ${plantingInfo.length > 0 ? `
            <div class="detail-section">
              <h4 style="margin:0 0 0.6rem;font-size:0.85rem;text-transform:uppercase;letter-spacing:0.05em;color:var(--text-muted)">Planting Schedule</h4>
              ${plantingInfo.map(i => `<div class="detail-row"><span style="color:var(--green-400)">-</span><span>${i}</span></div>`).join('')}
            </div>` : ''}

          <!-- Texas Zone 8b/9a note -->
          <div class="alert alert-info" style="margin-top:1rem">
            <span>TX</span>
            <span style="font-size:0.82rem">Willis, TX (Zone 8b/9a): Last frost ~Mar 15 · First frost ~Nov 15</span>
          </div>
        </div>`;
    } catch (e) {
      content.innerHTML = `<div style="padding:1.5rem"><div class="alert alert-danger">Error: ${e.message}</div></div>`;
    }
  },

  closePanel() {
    const panel = document.getElementById('plant-panel');
    const overlay = document.getElementById('plant-panel-overlay');
    if (panel) { panel.style.transform = 'translateX(100%)'; setTimeout(() => { panel.style.display = 'none'; }, 260); }
    if (overlay) overlay.style.display = 'none';
  },

  showAddModal() {
    App.showModal('Add Custom Plant', `
      <div style="display:flex;flex-direction:column;gap:0.75rem">
        <div class="form-group">
          <label class="form-label">Plant Name *</label>
          <input class="form-control" id="cp-name" placeholder="e.g. Cherokee Purple Tomato">
        </div>
        <div class="form-group">
          <label class="form-label">Variety / Latin Name</label>
          <input class="form-control" id="cp-variety" placeholder="e.g. Solanum lycopersicum">
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.75rem">
          <div class="form-group">
            <label class="form-label">Category</label>
            <select class="form-control" id="cp-category">
              <option value="vegetable">Vegetable</option>
              <option value="herb">Herb</option>
              <option value="flower">Flower</option>
              <option value="fruit">Fruit</option>
              <option value="tree">Tree</option>
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Sun Requirement</label>
            <select class="form-control" id="cp-sun">
              <option value="full_sun">Full Sun</option>
              <option value="partial_shade">Partial Shade</option>
              <option value="full_shade">Full Shade</option>
            </select>
          </div>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:0.75rem">
          <div class="form-group">
            <label class="form-label">Days to Maturity (min)</label>
            <input class="form-control" id="cp-dtm-min" type="number" placeholder="60">
          </div>
          <div class="form-group">
            <label class="form-label">Days to Maturity (max)</label>
            <input class="form-control" id="cp-dtm-max" type="number" placeholder="80">
          </div>
          <div class="form-group">
            <label class="form-label">Spacing (inches)</label>
            <input class="form-control" id="cp-spacing" type="number" placeholder="18">
          </div>
        </div>
        <div class="form-group">
          <label class="form-label">Water Needs</label>
          <select class="form-control" id="cp-water">
            <option value="low">Low</option>
            <option value="moderate" selected>Moderate</option>
            <option value="high">High</option>
          </select>
        </div>
        <div class="form-group">
          <label class="form-label">Description / Notes</label>
          <textarea class="form-control" id="cp-desc" rows="3" placeholder="Growing tips, notes..."></textarea>
        </div>
      </div>`,
      [{ label: 'Save Plant', primary: true, action: () => Plants.saveCustomPlant() }]
    );
  },

  async saveCustomPlant() {
    const name = document.getElementById('cp-name').value.trim();
    if (!name) { App.toast('Plant name is required', 'error'); return; }
    try {
      await App.api('/api/plants', {
        method: 'POST', body: {
          name,
          variety: document.getElementById('cp-variety').value.trim() || null,
          category: document.getElementById('cp-category').value,
          sun_requirement: document.getElementById('cp-sun').value,
          days_to_maturity_min: parseInt(document.getElementById('cp-dtm-min').value, 10) || null,
          days_to_maturity_max: parseInt(document.getElementById('cp-dtm-max').value, 10) || null,
          spacing_in: parseInt(document.getElementById('cp-spacing').value, 10) || null,
          water_needs: document.getElementById('cp-water').value,
          description: document.getElementById('cp-desc').value.trim() || null
        }
      });
      App.closeModal();
      App.toast('Custom plant saved!', 'success');
      this._search = '';
      this._page = 1;
      App.plants = await App.api('/api/plants');
      await this.loadPlants();
    } catch (e) {
      App.toast('Error: ' + e.message, 'error');
    }
  },

  async showEditModal(id) {
    let p;
    try {
      p = await App.api('/api/plants/' + id);
    } catch (e) {
      App.toast('Could not load plant', 'error');
      return;
    }
    if (!p.is_custom) return;
    const esc = (s) => String(s || '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
    App.showModal('Edit Custom Plant', `
      <div style="display:flex;flex-direction:column;gap:0.75rem">
        <div class="form-group">
          <label class="form-label">Plant Name *</label>
          <input class="form-control" id="ep-name" value="${esc(p.name)}">
        </div>
        <div class="form-group">
          <label class="form-label">Variety / Latin Name</label>
          <input class="form-control" id="ep-variety" value="${esc(p.variety)}">
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.75rem">
          <div class="form-group">
            <label class="form-label">Category</label>
            <select class="form-control" id="ep-category">
              <option value="vegetable" ${p.category === 'vegetable' ? 'selected' : ''}>Vegetable</option>
              <option value="herb" ${p.category === 'herb' ? 'selected' : ''}>Herb</option>
              <option value="flower" ${p.category === 'flower' ? 'selected' : ''}>Flower</option>
              <option value="fruit" ${p.category === 'fruit' ? 'selected' : ''}>Fruit</option>
              <option value="tree" ${p.category === 'tree' ? 'selected' : ''}>Tree</option>
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Sun Requirement</label>
            <select class="form-control" id="ep-sun">
              <option value="full_sun" ${p.sun_requirement === 'full_sun' ? 'selected' : ''}>Full Sun</option>
              <option value="partial_shade" ${p.sun_requirement === 'partial_shade' ? 'selected' : ''}>Partial Shade</option>
              <option value="full_shade" ${p.sun_requirement === 'full_shade' ? 'selected' : ''}>Full Shade</option>
            </select>
          </div>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:0.75rem">
          <div class="form-group">
            <label class="form-label">Days to Maturity (min)</label>
            <input class="form-control" id="ep-dtm-min" type="number" value="${p.days_to_maturity_min != null ? p.days_to_maturity_min : ''}">
          </div>
          <div class="form-group">
            <label class="form-label">Days to Maturity (max)</label>
            <input class="form-control" id="ep-dtm-max" type="number" value="${p.days_to_maturity_max != null ? p.days_to_maturity_max : ''}">
          </div>
          <div class="form-group">
            <label class="form-label">Spacing (inches)</label>
            <input class="form-control" id="ep-spacing" type="number" value="${p.spacing_in != null ? p.spacing_in : ''}">
          </div>
        </div>
        <div class="form-group">
          <label class="form-label">Water Needs</label>
          <select class="form-control" id="ep-water">
            <option value="low" ${p.water_needs === 'low' ? 'selected' : ''}>Low</option>
            <option value="moderate" ${p.water_needs === 'moderate' ? 'selected' : ''}>Moderate</option>
            <option value="high" ${p.water_needs === 'high' ? 'selected' : ''}>High</option>
          </select>
        </div>
        <div class="form-group">
          <label class="form-label">Description / Notes</label>
          <textarea class="form-control" id="ep-desc" rows="3">${esc(p.description)}</textarea>
        </div>
      </div>`,
      [{ label: 'Save Changes', primary: true, action: () => Plants.saveEditPlant(id) }]
    );
  },

  async saveEditPlant(id) {
    const name = document.getElementById('ep-name').value.trim();
    if (!name) { App.toast('Plant name is required', 'error'); return; }
    try {
      await App.api('/api/plants/' + id, {
        method: 'PUT', body: {
          name,
          variety: document.getElementById('ep-variety').value.trim() || null,
          category: document.getElementById('ep-category').value,
          sun_requirement: document.getElementById('ep-sun').value,
          days_to_maturity_min: parseInt(document.getElementById('ep-dtm-min').value, 10) || null,
          days_to_maturity_max: parseInt(document.getElementById('ep-dtm-max').value, 10) || null,
          spacing_in: parseInt(document.getElementById('ep-spacing').value, 10) || null,
          water_needs: document.getElementById('ep-water').value,
          description: document.getElementById('ep-desc').value.trim() || null
        }
      });
      App.closeModal();
      App.toast('Plant updated!', 'success');
      App.plants = await App.api('/api/plants');
      await this.loadPlants();
      this.showDetail(id);
    } catch (e) {
      App.toast('Error: ' + e.message, 'error');
    }
  },

  plantEmoji(category) {
    const m = { vegetable: 'V', herb: 'H', fruit: 'F', flower: 'Fl', tree: 'T', shrub: 'S' };
    return m[category] || 'P';
  }
};
