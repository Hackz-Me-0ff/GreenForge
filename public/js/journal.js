"use strict";
const Journal = {
  _entries: [],
  _allTags: new Set(),

  async render(container) {
    container.innerHTML = `
      <div class="page-header">
        <h1 class="page-title">Garden Journal</h1>
        <button class="btn btn-primary" onclick="Journal.showAddModal()">+ New Entry</button>
      </div>

      <div class="filters-bar" style="flex-wrap:wrap;gap:0.5rem">
        <input type="text" id="journal-search" class="form-control" placeholder="Search entries..." style="max-width:220px"
               oninput="Journal.applyFilters()">
        <select id="journal-garden-filter" class="form-control" style="width:auto" onchange="Journal.applyFilters()">
          <option value="">All gardens</option>
          ${(App.gardens || []).map(g => `<option value="${g.id}">${g.name}</option>`).join('')}
        </select>
        <select id="journal-tag-filter" class="form-control" style="width:auto" onchange="Journal.applyFilters()">
          <option value="">All tags</option>
        </select>
        <button class="btn btn-secondary btn-sm" onclick="Journal.clearFilters()">Clear</button>
      </div>

      <div id="journal-count" style="font-size:0.8rem;color:var(--text-muted);margin-bottom:0.75rem"></div>
      <div id="journal-entries"></div>
    `;

    await this.loadEntries();
  },

  async loadEntries() {
    const el = document.getElementById('journal-entries');
    el.innerHTML = `<div class="skeleton" style="height:120px;border-radius:12px;margin-bottom:1rem"></div>`.repeat(3);
    try {
      const data = await App.api('/api/journal?limit=200');
      this._entries = Array.isArray(data) ? data : (data.entries || []);
      this._allTags = new Set();
      this._entries.forEach(e => {
        if (e.tags) e.tags.split(',').forEach(t => { const tt = t.trim(); if (tt) this._allTags.add(tt); });
      });
      const tagSel = document.getElementById('journal-tag-filter');
      if (tagSel) {
        tagSel.innerHTML = `<option value="">All tags</option>` +
          [...this._allTags].sort().map(t => `<option value="${t}">${t}</option>`).join('');
      }
      this.applyFilters();
    } catch (e) {
      el.innerHTML = `<div style="color:var(--red-400);padding:1rem">Error loading journal: ${e.message}</div>`;
    }
  },

  clearFilters() {
    const s = document.getElementById('journal-search');
    const g = document.getElementById('journal-garden-filter');
    const t = document.getElementById('journal-tag-filter');
    if (s) s.value = ''; if (g) g.value = ''; if (t) t.value = '';
    this.applyFilters();
  },

  applyFilters() {
    const search = (document.getElementById('journal-search')?.value || '').toLowerCase();
    const gardenId = document.getElementById('journal-garden-filter')?.value || '';
    const tag = document.getElementById('journal-tag-filter')?.value || '';

    let filtered = this._entries;
    if (search) filtered = filtered.filter(e =>
      (e.title || '').toLowerCase().includes(search) ||
      (e.content || '').toLowerCase().includes(search) ||
      (e.tags || '').toLowerCase().includes(search));
    if (gardenId) filtered = filtered.filter(e => String(e.garden_id) === gardenId);
    if (tag) filtered = filtered.filter(e => e.tags && e.tags.split(',').map(t => t.trim()).includes(tag));

    const countEl = document.getElementById('journal-count');
    if (countEl) countEl.textContent = filtered.length === this._entries.length
      ? `${this._entries.length} entries`
      : `Showing ${filtered.length} of ${this._entries.length} entries`;

    this.renderEntries(filtered);
  },

  renderEntries(entries) {
    const el = document.getElementById('journal-entries');
    if (!entries.length) {
      el.innerHTML = `
        <div class="empty-state">
          <div style="font-size:2.5rem;margin-bottom:0.75rem">📓</div>
          <h3>No entries found</h3>
          <p style="color:var(--text-muted);font-size:0.88rem">Try adjusting your filters or log a new entry</p>
          <button class="btn btn-primary btn-sm" style="margin-top:0.5rem" onclick="Journal.showAddModal()">+ New Entry</button>
        </div>`;
      return;
    }

    el.innerHTML = entries.map(e => {
      const tags = e.tags ? e.tags.split(',').map(t => t.trim()).filter(Boolean) : [];
      const meta = [
        e.garden_name,
        e.bed_name,
        e.plant_name
      ].filter(Boolean).join(' · ');

      return `
        <div class="card" style="margin-bottom:1rem;padding:1.25rem">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:1rem">
            <div style="flex:1;min-width:0">
              <div style="font-size:0.75rem;color:var(--text-muted);margin-bottom:0.3rem">
                ${this.formatDate(e.entry_date)}${meta ? ' · ' + meta : ''}
              </div>
              <div style="font-size:1.05rem;font-weight:700;color:var(--text-primary);margin-bottom:0.6rem;line-height:1.3">${this.escapeHtml(e.title || 'Untitled')}</div>
            </div>
            <div style="display:flex;gap:0.35rem;flex-shrink:0">
              <button class="btn btn-secondary btn-sm" style="font-size:0.75rem;padding:0.2rem 0.5rem" onclick="Journal.showEditModal(${e.id})">Edit</button>
              <button class="btn btn-danger btn-sm" style="font-size:0.75rem;padding:0.2rem 0.5rem" onclick="Journal.deleteEntry(${e.id})">✕</button>
            </div>
          </div>

          ${e.photo_path ? `<img src="${e.photo_path}" style="width:100%;max-height:240px;object-fit:cover;border-radius:8px;margin-bottom:0.75rem">` : ''}

          ${e.content ? `<div style="font-size:0.88rem;color:var(--text-secondary);line-height:1.6;margin-bottom:${tags.length ? '0.75rem' : '0'};white-space:pre-wrap">${this.escapeHtml(e.content)}</div>` : ''}

          ${tags.length ? `<div style="display:flex;flex-wrap:wrap;gap:0.4rem;margin-top:0.5rem">
            ${tags.map(t => `<span style="background:var(--green-900,#14532d22);color:var(--green-400);border:1px solid var(--green-800,#166534);font-size:0.7rem;padding:0.15rem 0.55rem;border-radius:999px;cursor:pointer" data-tag="${encodeURIComponent(t)}" onclick="Journal.filterByTagFromEl(this)">#${this.escapeHtml(t)}</span>`).join('')}
          </div>` : ''}
        </div>`;
    }).join('');
  },

  filterByTagFromEl(el) {
    const tag = decodeURIComponent(el.getAttribute('data-tag') || '');
    const sel = document.getElementById('journal-tag-filter');
    if (sel && tag) { sel.value = tag; this.applyFilters(); }
  },

  escapeHtml(s) {
    return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  },

  formatDate(d) {
    if (!d) return '';
    return new Date(d + 'T00:00:00').toLocaleDateString('en-US', { weekday: 'short', month: 'long', day: 'numeric', year: 'numeric' });
  },

  _modalMode: 'add',
  _editId: null,

  showAddModal() {
    this._modalMode = 'add';
    this._editId = null;
    App.showModal('New Journal Entry', this._formHtml({}),
      [{ label: 'Save Entry', primary: true, action: () => Journal.saveEntry() }]);
    this._bindTagInput();
  },

  showEditModal(id) {
    const e = this._entries.find(x => x.id === id);
    if (!e) return;
    this._modalMode = 'edit';
    this._editId = id;
    App.showModal('Edit Journal Entry', this._formHtml(e),
      [{ label: 'Save Changes', primary: true, action: () => Journal.saveEntry() }]);
    this._bindTagInput();
  },

  _formHtml(e) {
    const gardens = App.gardens || [];
    return `
      <div style="display:flex;flex-direction:column;gap:0.8rem">
        <div class="form-group">
          <label class="form-label">Title *</label>
          <input class="form-control" id="jm-title" placeholder="e.g. First tomatoes of the season" value="${this.escapeHtml(e.title || '')}">
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.75rem">
          <div class="form-group">
            <label class="form-label">Date *</label>
            <input class="form-control" id="jm-date" type="date" value="${e.entry_date || new Date().toISOString().split('T')[0]}">
          </div>
          <div class="form-group">
            <label class="form-label">Garden</label>
            <select class="form-control" id="jm-garden">
              <option value="">None</option>
              ${gardens.map(g => `<option value="${g.id}" ${e.garden_id === g.id ? 'selected' : ''}>${g.name}</option>`).join('')}
            </select>
          </div>
        </div>
        <div class="form-group">
          <label class="form-label">Entry</label>
          <textarea class="form-control" id="jm-content" rows="6" placeholder="What happened in the garden today? Observations, tasks completed, plant health...">${this.escapeHtml(e.content || '')}</textarea>
        </div>
        <div class="form-group">
          <label class="form-label">Tags <span style="font-size:0.75rem;color:var(--text-muted);font-weight:400">(comma separated)</span></label>
          <input class="form-control" id="jm-tags" placeholder="watering, tomatoes, pest-control" value="${this.escapeHtml(e.tags || '')}">
          <div id="jm-tag-suggestions" style="display:flex;flex-wrap:wrap;gap:0.35rem;margin-top:0.4rem">
            ${[...this._allTags].slice(0, 12).map(t => `<span style="background:var(--surface-2);color:var(--text-muted);font-size:0.7rem;padding:0.15rem 0.5rem;border-radius:999px;cursor:pointer;border:1px solid var(--border-subtle)" data-tag="${encodeURIComponent(t)}" onclick="Journal.addTagFromEl(this)">${this.escapeHtml(t)}</span>`).join('')}
          </div>
        </div>
      </div>`;
  },

  _bindTagInput() {
    // nothing async needed; suggestions already rendered inline
  },

  addTagFromEl(el) {
    const tag = decodeURIComponent(el.getAttribute('data-tag') || '');
    if (tag) this.addTag(tag);
  },

  addTag(tag) {
    const inp = document.getElementById('jm-tags');
    if (!inp) return;
    const current = inp.value.split(',').map(t => t.trim()).filter(Boolean);
    if (!current.includes(tag)) current.push(tag);
    inp.value = current.join(', ');
  },

  async saveEntry() {
    const title = document.getElementById('jm-title')?.value.trim();
    const date = document.getElementById('jm-date')?.value;
    if (!title) { App.toast('Title is required', 'error'); return; }
    if (!date) { App.toast('Date is required', 'error'); return; }

    const body = {
      title,
      entry_date: date,
      garden_id: parseInt(document.getElementById('jm-garden')?.value) || null,
      content: document.getElementById('jm-content')?.value.trim() || null,
      tags: document.getElementById('jm-tags')?.value.trim() || null
    };

    try {
      if (this._modalMode === 'edit') {
        await App.api('/api/journal/' + this._editId, { method: 'PUT', body });
        App.toast('Entry updated!', 'success');
      } else {
        await App.api('/api/journal', { method: 'POST', body });
        App.toast('Entry saved!', 'success');
      }
      App.closeModal();
      await this.loadEntries();
    } catch (e) { App.toast('Error: ' + e.message, 'error'); }
  },

  async deleteEntry(id) {
    const e = this._entries.find(x => x.id === id);
    if (!confirm(`Delete "${e?.title || 'this entry'}"?`)) return;
    try {
      await App.api('/api/journal/' + id, { method: 'DELETE' });
      App.toast('Entry deleted', 'success');
      await this.loadEntries();
    } catch (e) { App.toast('Error: ' + e.message, 'error'); }
  }
};
