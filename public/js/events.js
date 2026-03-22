// ═══════════════════════════════════════════
// Plant Care Event Logger
// ═══════════════════════════════════════════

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
              <strong>${e.plant_name}</strong>${e.plant_variety ? ' — ' + e.plant_variety : ''}
              <span class="badge badge-neutral" style="margin-left:0.5rem">${e.event_type.replace('_', ' ')}</span>
            </div>
            ${e.notes ? `<div class="text-sm text-secondary mt-1">${e.notes}</div>` : ''}
            <div class="text-xs text-muted mt-1">${App.formatDate(e.event_date)}${e.bed_name ? ' · ' + e.bed_name : ''}</div>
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
    App.openModal('Log Care Event', `
      <form id="add-event-form" enctype="multipart/form-data">
        <div class="form-group">
          <label>Plant</label>
          <select id="ev-plant" required>
            <option value="">Select plant...</option>
            ${App.plantSelectOptions()}
          </select>
        </div>
        <div class="form-group">
          <label>Event Type</label>
          <select id="ev-type" required>
            <option value="watering">💧 Watering</option>
            <option value="fertilizing">🧪 Fertilizing</option>
            <option value="pruning">✂️ Pruning</option>
            <option value="pest_treatment">🛡️ Pest Treatment</option>
            <option value="harvesting">🧺 Harvesting</option>
            <option value="planting">🌱 Planting</option>
            <option value="other">📝 Other</option>
          </select>
        </div>
        <div class="form-group">
          <label>Date & Time</label>
          <input type="datetime-local" id="ev-date" value="${new Date().toISOString().slice(0,16)}">
        </div>
        <div class="form-group">
          <label>Notes</label>
          <textarea id="ev-notes" rows="3" placeholder="What did you do?"></textarea>
        </div>
        <div class="form-group">
          <label>Photo (optional)</label>
          <input type="file" id="ev-photo" accept="image/*">
        </div>
        <button type="submit" class="btn btn-primary">Log Event</button>
      </form>
    `);

    document.getElementById('add-event-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const formData = new FormData();
      formData.append('plant_id', document.getElementById('ev-plant').value);
      formData.append('event_type', document.getElementById('ev-type').value);
      formData.append('event_date', document.getElementById('ev-date').value);
      formData.append('notes', document.getElementById('ev-notes').value);
      const photo = document.getElementById('ev-photo').files[0];
      if (photo) formData.append('photo', photo);

      await fetch('/api/events', {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${App.token}` },
        body: formData
      });
      App.closeModal();
      await this.loadEvents();
      await this.loadReminders();
    });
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
