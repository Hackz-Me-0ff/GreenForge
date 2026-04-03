// ═══════════════════════════════════════════
// Plant Care Event Logger
// ═══════════════════════════════════════════

"use strict";

const Events = {
  async render(container) {
    container.innerHTML = `
      <div class="page-header">
        <h1 class="page-title">Plant Care Log</h1>
        <button class="btn btn-primary" onclick="Events.showAddModal()">+ Log Event</button>
      </div>

      <div class="filters-bar">
        <select id="event-type-filter">
          <option value="">All types</option>
          <option value="watering">💧 Watering</option>
          <option value="fertilizing">🧪 Fertilizing</option>
          <option value="pruning">✂️ Pruning</option>
          <option value="pest_treatment">🛡️ Pest Treatment</option>
          <option value="harvesting">🧺 Harvesting</option>
          <option value="planting">🌱 Planting</option>
          <option value="other">📝 Other</option>
        </select>
        <select id="event-plant-filter">
          <option value="">All plants</option>
          ${App.plants.map(p => `<option value="${p.id}">${p.name}${p.variety ? ' — ' + p.variety : ''}</option>`).join('')}
        </select>
        <button class="btn btn-sm btn-secondary" onclick="Events.loadEvents()">Filter</button>
      </div>

      <div class="card">
        <div id="events-list"></div>
      </div>

      <div class="card mt-2">
        <div class="card-header">
          <span class="card-title">Care Reminders</span>
        </div>
        <div id="care-reminders"></div>
      </div>
    `;

    await this.loadEvents();
    await this.loadReminders();
  },

  async loadEvents() {
    const el = document.getElementById('events-list');
    const type = document.getElementById('event-type-filter')?.value;
    const plantId = document.getElementById('event-plant-filter')?.value;
    let url = '/api/events?';
    if (type) url += `event_type=${type}&`;
    if (plantId) url += `plant_id=${plantId}&`;

    try {
      const events = await App.api(url);
      if (events.length === 0) {
        el.innerHTML = '<div class="empty-state"><p>No events logged yet. Start by logging a watering or care event!</p></div>';
        return;
      }

      el.innerHTML = events.map(e => `
        <div class="list-item">
          <div class="event-icon event-${e.event_type}">${App.eventIcon(e.event_type)}</div>
          <div class="flex-1">
            <div>
              <strong>${e.plant_name || (e.bed_name ? 'Bed: ' + e.bed_name : (e.garden_name ? 'Garden: ' + e.garden_name : 'General Event'))}</strong>${e.plant_variety ? ' — ' + e.plant_variety : ''}
              <span class="badge badge-neutral" style="margin-left:0.5rem">${e.event_type.replace('_', ' ')}</span>
            </div>
            ${e.notes ? `<div class="text-sm text-secondary mt-1">${e.notes}</div>` : ''}
            <div class="text-xs text-muted mt-1">${App.formatDate(e.event_date)}${e.bed_name && e.plant_name ? ' · ' + e.bed_name : ''}${e.garden_name && !e.bed_name && !e.plant_name ? ' · ' + e.garden_name : ''}</div>
          </div>
          ${e.photo_path ? `<img src="${e.photo_path}" style="width:48px;height:48px;border-radius:6px;object-fit:cover">` : ''}
          <button class="btn-icon" onclick="Events.deleteEvent(${e.id})" title="Delete">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3,6 5,6 21,6"/><path d="M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2"/></svg>
          </button>
        </div>
      `).join('');
    } catch (e) {
      el.innerHTML = `<p class="text-red">${e.message}</p>`;
    }
  },

  async loadReminders() {
    const el = document.getElementById('care-reminders');
    try {
      const reminders = await App.api('/api/events/reminders');
      if (reminders.length === 0) {
        el.innerHTML = '<p class="text-muted text-sm">All plants are well cared for! 👍</p>';
        return;
      }

      el.innerHTML = reminders.map(r => {
        const alerts = [];
        if (r.days_since_water > 3) alerts.push(`💧 Last watered ${Math.round(r.days_since_water)} days ago`);
        else if (!r.last_watered) alerts.push('💧 Never logged watering');
        if (r.days_since_fertilize > 14) alerts.push(`🧪 Last fertilized ${Math.round(r.days_since_fertilize)} days ago`);
        else if (!r.last_fertilized) alerts.push('🧪 Never logged fertilizing');

        return `
          <div class="list-item">
            <div class="flex-1">
              <div class="text-sm"><strong>${r.plant_name}</strong>${r.variety ? ' — ' + r.variety : ''}</div>
              <div class="text-xs text-muted">${r.bed_name || 'Unassigned bed'}</div>
              ${alerts.map(a => `<div class="text-xs" style="color:var(--yellow-500);margin-top:2px">${a}</div>`).join('')}
            </div>
            <button class="btn btn-sm btn-primary" onclick="Events.quickLog(${r.planting_id}, 'watering')">💧 Water</button>
          </div>
        `;
      }).join('');
    } catch (e) {
      el.innerHTML = `<p class="text-red text-sm">${e.message}</p>`;
    }
  },

  showAddModal() {
    App.showModal('Log Care Event', `
      <div style="display:flex;flex-direction:column;gap:0.75rem">
        <div class="form-group">
          <label class="form-label">Plant *</label>
          <select class="form-control" id="ev-plant" required>
            <option value="">Select plant...</option>
            ${App.plantSelectOptions()}
          </select>
        </div>
        <div class="form-group">
          <label class="form-label">Event Type</label>
          <select class="form-control" id="ev-type" onchange="Events.toggleLogFields()">
            <option value="watering">💧 Watering</option>
            <option value="fertilizing">🧪 Fertilizing</option>
            <option value="pruning">✂️ Pruning</option>
            <option value="pest_treatment">🛡️ Pest Treatment</option>
            <option value="observation">📝 Observation / Health</option>
            <option value="compost">🟤 Compost / Topdress</option>
            <option value="flowering">🌸 Flowering Start</option>
            <option value="fruiting">🍅 Fruiting Start</option>
            <option value="harvesting">🧺 Harvesting</option>
            <option value="planting">🌱 Planting</option>
            <option value="other">📝 Other</option>
          </select>
        </div>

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
              `<span class="badge badge-neutral" style="cursor:pointer" onclick="Events.addSymptom('${s}')">${s}</span>`
            ).join('')}
          </div>
          <input class="form-control" id="ev-symptoms" placeholder="Selected symptoms...">
        </div>

        <div class="form-group">
          <label class="form-label">Date & Time</label>
          <input class="form-control" type="datetime-local" id="ev-date" value="${new Date().toISOString().slice(0,16)}">
        </div>
        <div class="form-group">
          <label class="form-label">Photo (optional)</label>
          <input class="form-control" type="file" id="ev-photo" accept="image/*">
        </div>
        <div class="form-group">
          <label class="form-label">Notes</label>
          <textarea class="form-control" id="ev-notes" rows="3" placeholder="What did you do?"></textarea>
        </div>
      </div>
    `, [{ label: 'Log Event', primary: true, action: () => Events.saveEvent() }]);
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

  async saveEvent() {
    const plantId = document.getElementById('ev-plant').value;
    if (!plantId) { App.toast('Select a plant first', 'error'); return; }

    const formData = new FormData();
    formData.append('plant_id', plantId);
    formData.append('event_type', document.getElementById('ev-type').value);
    formData.append('event_date', document.getElementById('ev-date').value);
    formData.append('notes', document.getElementById('ev-notes').value.trim() || '');

    const type = document.getElementById('ev-type').value;
    if (type === 'fertilizing') {
      formData.append('fertilizer_type', document.getElementById('ev-fert-type').value);
      formData.append('fertilizer_amount', document.getElementById('ev-fert-amt').value);
      formData.append('fertilizer_unit', document.getElementById('ev-fert-unit').value);
      formData.append('npk', document.getElementById('ev-npk').value);
    } else if (type === 'compost') {
      formData.append('compost_type', document.getElementById('ev-compost-type').value);
    } else if (type === 'observation' || type === 'pest_treatment') {
      formData.append('symptoms', document.getElementById('ev-symptoms').value);
    }

    const photoFile = document.getElementById('ev-photo').files[0];
    if (photoFile) formData.append('photo', photoFile);

    try {
      await fetch('/api/events', {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${App.token}` },
        body: formData
      });
      App.closeModal();
      App.toast('Event logged!', 'success');
      await this.loadEvents();
      await this.loadReminders();
    } catch (e) { App.toast('Error: ' + e.message, 'error'); }
  },

  async quickLog(plantingId, eventType) {
    try {
      await App.api('/api/events', {
        method: 'POST',
        body: { planting_id: plantingId, event_type: eventType, notes: 'Quick log' }
      });
      await this.loadEvents();
      await this.loadReminders();
    } catch(e) { console.error(e); }
  },

  async deleteEvent(id) {
    if (!confirm('Delete this event?')) return;
    await App.api(`/api/events/${id}`, { method: 'DELETE' });
    await this.loadEvents();
  }
};
