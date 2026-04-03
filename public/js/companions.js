"use strict";

const Companions = {
  _plants: [],
  _lastCpMatches: null,

  _attrEscape(s) {
    if (s == null || s === '') return '';
    return String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
  },

  async render(container) {
    try {
      const data = await App.api('/api/plants?limit=200');
      this._plants = Array.isArray(data) ? data : (data.plants||[]);
    } catch(e) { this._plants=[]; }

    const gardens = App.gardens || [];

    container.innerHTML = `
      <div class="page-header">
        <h1 class="page-title">Companion Planting</h1>
      </div>

      <div class="content-grid" style="margin-bottom:1.25rem">

        <div class="card">
          <div style="font-size:0.8rem;font-weight:700;text-transform:uppercase;letter-spacing:0.05em;color:var(--text-muted);margin-bottom:0.75rem">Check a Plant</div>
          <div class="form-group" style="margin-bottom:0.75rem">
            <input class="form-control" id="cp-search" placeholder="Type plant name..." oninput="Companions._searchPlants()">
            <div id="cp-results" style="max-height:160px;overflow-y:auto;border:1px solid var(--border-default);border-radius:8px;margin-top:4px;display:none"></div>
          </div>
          <div id="cp-companions" style="min-height:60px">
            <div style="color:var(--text-muted);font-size:0.85rem;text-align:center;padding:1.5rem 0">Select a plant to see companions</div>
          </div>
        </div>

        <div class="card">
          <div style="font-size:0.8rem;font-weight:700;text-transform:uppercase;letter-spacing:0.05em;color:var(--text-muted);margin-bottom:0.75rem">Bed Suggestions</div>
          <div class="form-group">
            <label class="form-label">Garden</label>
            <select class="form-control" id="cp-garden" onchange="Companions._loadBeds(this.value)">
              <option value="">Select garden...</option>
              ${gardens.map(g=>`<option value="${g.id}">${g.name}</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Bed</label>
            <select class="form-control" id="cp-bed" disabled onchange="Companions._loadBedSuggestions(this.value)">
              <option value="">Select bed...</option>
            </select>
          </div>
          <div id="cp-suggestions" style="min-height:60px">
            <div style="color:var(--text-muted);font-size:0.85rem;text-align:center;padding:1.5rem 0">Select a bed to get suggestions</div>
          </div>
        </div>
      </div>

      <div class="card">
        <div style="font-size:0.8rem;font-weight:700;text-transform:uppercase;letter-spacing:0.05em;color:var(--text-muted);margin-bottom:0.75rem">Companion Planting Guide</div>
        <div class="filters-bar" style="margin-bottom:0.75rem;flex-wrap:wrap;gap:0.5rem">
          <input class="form-control" id="cg-search" placeholder="Search plants..." style="max-width:200px" oninput="Companions._filterGuide()">
          <select class="form-control" id="cg-rel" style="width:auto" onchange="Companions._filterGuide()">
            <option value="">All relationships</option>
            <option value="beneficial">Beneficial ✅</option>
            <option value="antagonist">Antagonist ❌</option>
          </select>
        </div>
        <div id="cp-guide"></div>
      </div>`;

    await this._loadGuide();
  },

  async _searchPlants() {
    const q = document.getElementById('cp-search').value.trim();
    const res = document.getElementById('cp-results');
    if (q.length < 2) { res.style.display='none'; this._lastCpMatches = null; return; }
    const matches = this._plants.filter(p =>
      p.name.toLowerCase().includes(q.toLowerCase()) ||
      (p.variety||'').toLowerCase().includes(q.toLowerCase())
    ).slice(0,8);
    this._lastCpMatches = matches;
    if (!matches.length) { res.style.display='none'; return; }
    res.style.display='block';
    res.innerHTML = matches.map(p=>`
      <div style="padding:0.4rem 0.75rem;cursor:pointer;font-size:0.85rem;border-bottom:1px solid var(--border-subtle)"
           onmouseover="this.style.background='var(--surface-2)'" onmouseout="this.style.background=''"
           onclick="Companions.selectPlant(${p.id})">
        <strong>${p.name}</strong>${p.variety?` <span style="color:var(--text-muted);font-size:0.75rem;font-style:italic">(${p.variety})</span>`:''}
      </div>`).join('');
  },

  selectPlant(id) {
    const p = (this._lastCpMatches || []).find(x => x.id === id);
    if (!p) return;
    document.getElementById('cp-search').value = p.name + (p.variety ? ' (' + p.variety + ')' : '');
    document.getElementById('cp-results').style.display='none';
    this._showPlantCompanions(id);
  },

  async _showPlantCompanions(id) {
    const el = document.getElementById('cp-companions');
    el.innerHTML = `<div style="color:var(--text-muted);font-size:0.82rem;text-align:center;padding:1rem">Loading...</div>`;
    try {
      const data = await App.api(`/api/companions/${id}`);
      const beneficial = data.beneficial || [];
      const antagonist = data.antagonist || [];
      if (!beneficial.length && !antagonist.length) {
        el.innerHTML = `<div style="color:var(--text-muted);font-size:0.85rem;text-align:center;padding:1.5rem 0">No companion data for this plant</div>`;
        return;
      }
      el.innerHTML = `
        ${beneficial.length ? `
          <div style="font-size:0.75rem;font-weight:700;color:var(--green-400);text-transform:uppercase;letter-spacing:0.04em;margin-bottom:0.4rem">✅ Beneficial (${beneficial.length})</div>
          <div style="display:flex;flex-direction:column;gap:0.35rem;margin-bottom:0.85rem">
            ${beneficial.map(c=>`
              <div style="background:var(--surface-2);border-left:3px solid var(--green-600);border-radius:0 6px 6px 0;padding:0.4rem 0.6rem">
                <span style="font-weight:600;font-size:0.85rem">${c.name}${c.variety?` <span style="font-style:italic;font-weight:400;color:var(--text-muted)">(${c.variety})</span>`:''}</span>
                ${c.notes?`<div style="font-size:0.75rem;color:var(--text-muted);margin-top:2px">${c.notes}</div>`:''}
              </div>`).join('')}
          </div>` : ''}
        ${antagonist.length ? `
          <div style="font-size:0.75rem;font-weight:700;color:var(--red-400);text-transform:uppercase;letter-spacing:0.04em;margin-bottom:0.4rem">❌ Antagonist (${antagonist.length})</div>
          <div style="display:flex;flex-direction:column;gap:0.35rem">
            ${antagonist.map(c=>`
              <div style="background:var(--surface-2);border-left:3px solid var(--red-600);border-radius:0 6px 6px 0;padding:0.4rem 0.6rem">
                <span style="font-weight:600;font-size:0.85rem">${c.name}${c.variety?` <span style="font-style:italic;font-weight:400;color:var(--text-muted)">(${c.variety})</span>`:''}</span>
                ${c.notes?`<div style="font-size:0.75rem;color:var(--text-muted);margin-top:2px">${c.notes}</div>`:''}
              </div>`).join('')}
          </div>` : ''}`;
    } catch(e) {
      el.innerHTML = `<div style="color:var(--red-400);font-size:0.82rem">Error: ${e.message}</div>`;
    }
  },

  async _loadBeds(gardenId) {
    const bedSel = document.getElementById('cp-bed');
    document.getElementById('cp-suggestions').innerHTML = `<div style="color:var(--text-muted);font-size:0.85rem;text-align:center;padding:1.5rem 0">Select a bed to get suggestions</div>`;
    if (!gardenId) { bedSel.disabled=true; bedSel.innerHTML='<option value="">Select bed...</option>'; return; }
    try {
      const beds = await App.api(`/api/gardens/${gardenId}/beds`);
      bedSel.disabled=false;
      bedSel.innerHTML='<option value="">Select bed...</option>'+
        beds.map(b=>`<option value="${b.id}">${b.name}</option>`).join('');
    } catch(e){}
  },

  async _loadBedSuggestions(bedId) {
    const el = document.getElementById('cp-suggestions');
    if (!bedId) {
        if (el) el.innerHTML=`<div style="color:var(--text-muted);font-size:0.85rem;text-align:center;padding:1.5rem 0">Select a bed to get suggestions</div>`;
        return;
    }

    // If we're on the companion page, show "Loading"
    if (el) el.innerHTML = `<div style="color:var(--text-muted);font-size:0.82rem;text-align:center;padding:1rem">Loading suggestions...</div>`;

    try {
      const suggestions = await App.api(`/api/companions/suggest-for-bed/${bedId}`);

      // If we're calling from Gardens, maybe we want to show it in a modal?
      // But Gardens.js expects this method to exist and do its thing.
      // Let's make it work for both.

      const html = suggestions.length ? `
        <div style="font-size:0.75rem;color:var(--text-muted);margin-bottom:0.5rem">Plants that work well with what's already in this bed:</div>
        <div style="display:flex;flex-direction:column;gap:0.35rem">
          ${suggestions.slice(0,8).map(s=>`
            <div style="background:var(--surface-2);border-left:3px solid var(--green-600);border-radius:0 6px 6px 0;padding:0.4rem 0.6rem;display:flex;justify-content:space-between;align-items:center">
              <div>
                <span style="font-weight:600;font-size:0.85rem">${s.name}${s.variety?` <span style="font-style:italic;font-weight:400;color:var(--text-muted)">(${s.variety})</span>`:''}</span>
                <div style="font-size:0.72rem;color:var(--text-muted)">Helps: ${s.benefits}</div>
              </div>
              <span style="background:var(--green-900,#14532d44);color:var(--green-400);font-size:0.7rem;padding:0.1rem 0.45rem;border-radius:999px;white-space:nowrap">${s.match_count} match${s.match_count>1?'es':''}</span>
            </div>`).join('')}
        </div>` : `<div style="color:var(--text-muted);font-size:0.85rem;text-align:center;padding:1.5rem 0">No suggestions — add more plants to this bed first</div>`;

      if (el) {
          el.innerHTML = html;
      } else {
          // If el doesn't exist, we might be on Gardens page.
          // Show in a small modal/popup or update the sidebar if visible.
          const sideContent = document.getElementById('companion-insights-content');
          if (sideContent) {
              sideContent.innerHTML = html;
          } else {
              App.showModal('Bed Analysis', html);
          }
      }
    } catch(e) {
      if (el) el.innerHTML = `<div style="color:var(--red-400);font-size:0.82rem">Error: ${e.message}</div>`;
      else App.toast('Error: ' + e.message, 'error');
    }
  },

  _guideData: [],
  async _loadGuide() {
    const el = document.getElementById('cp-guide');
    try {
      const allData = [];
      for (const p of this._plants.slice(0,30)) {
        try {
          const d = await App.api(`/api/companions/${p.id}`);
          if ((d.beneficial||[]).length || (d.antagonist||[]).length) {
            allData.push({ plant: p, beneficial: d.beneficial||[], antagonist: d.antagonist||[] });
          }
        } catch(e){}
      }
      this._guideData = allData;
      this._renderGuide(allData);
    } catch(e) {
      el.innerHTML = `<div style="color:var(--red-400);font-size:0.82rem">Error loading guide: ${e.message}</div>`;
    }
  },

  _filterGuide() {
    const search = (document.getElementById('cg-search')?.value||'').toLowerCase();
    const rel = document.getElementById('cg-rel')?.value||'';
    let filtered = this._guideData;
    if (search) filtered = filtered.filter(d => d.plant.name.toLowerCase().includes(search));
    if (rel === 'beneficial') filtered = filtered.filter(d => d.beneficial.length > 0);
    if (rel === 'antagonist') filtered = filtered.filter(d => d.antagonist.length > 0);
    this._renderGuide(filtered);
  },

  _renderGuide(data) {
    const el = document.getElementById('cp-guide');
    if (!el) return;
    if (!data.length) {
      el.innerHTML = `<div style="padding:1.5rem;text-align:center;color:var(--text-muted);font-size:0.85rem">No companion data found</div>`;
      return;
    }
    el.innerHTML = `<table style="width:100%;border-collapse:collapse;font-size:0.82rem">
      <thead><tr style="border-bottom:2px solid var(--border-default)">
        <th style="text-align:left;padding:0.45rem 0.5rem;color:var(--text-muted);font-size:0.72rem;text-transform:uppercase;width:140px">Plant</th>
        <th style="text-align:left;padding:0.45rem 0.5rem;color:var(--text-muted);font-size:0.72rem;text-transform:uppercase">✅ Good Neighbors</th>
        <th style="text-align:left;padding:0.45rem 0.5rem;color:var(--text-muted);font-size:0.72rem;text-transform:uppercase">❌ Bad Neighbors</th>
      </tr></thead>
      <tbody>
        ${data.map(d=>`<tr style="border-bottom:1px solid var(--border-subtle);vertical-align:top" onmouseover="this.style.background='var(--surface-2)'" onmouseout="this.style.background=''">
          <td style="padding:0.5rem;font-weight:700">${d.plant.name}${d.plant.variety?`<div style="font-size:0.7rem;font-style:italic;font-weight:400;color:var(--text-muted)">${d.plant.variety}</div>`:''}</td>
          <td style="padding:0.5rem">
            <div style="display:flex;flex-wrap:wrap;gap:0.3rem">
              ${d.beneficial.map(c=>`<span style="background:var(--green-900,#14532d33);color:var(--green-300);border:1px solid var(--green-800);font-size:0.72rem;padding:0.15rem 0.5rem;border-radius:999px" title="${this._attrEscape(c.notes)}">${c.name}</span>`).join('')||'<span style="color:var(--text-muted);font-size:0.78rem">—</span>'}
            </div>
          </td>
          <td style="padding:0.5rem">
            <div style="display:flex;flex-wrap:wrap;gap:0.3rem">
              ${d.antagonist.map(c=>`<span style="background:var(--red-900,#450a0a33);color:var(--red-300);border:1px solid var(--red-800);font-size:0.72rem;padding:0.15rem 0.5rem;border-radius:999px" title="${this._attrEscape(c.notes)}">${c.name}</span>`).join('')||'<span style="color:var(--text-muted);font-size:0.78rem">—</span>'}
            </div>
          </td>
        </tr>`).join('')}
      </tbody>
    </table>`;
  }
};
