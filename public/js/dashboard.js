"use strict";
const Dashboard = {
  async render(container) {
    const root = container || document.getElementById('page-content');
    root.innerHTML = `
      <div class="welcome-banner">
        <div class="skeleton skeleton-title" style="width:45%"></div>
        <div class="skeleton skeleton-text" style="width:60%;margin-top:8px"></div>
      </div>
      <div class="stats-grid">
        ${[1,2,3,4].map(()=>`<div class="stat-card skeleton" style="height:100px"></div>`).join('')}
      </div>
      <div class="content-grid">
        <div class="card skeleton" style="height:260px"></div>
        <div class="card skeleton" style="height:260px"></div>
      </div>`;
    try {
      const [dash, tasks, harvests, plantings] = await Promise.all([
        App.api('/api/dashboard'),
        App.api('/api/tasks?status=pending&limit=5'),
        App.api('/api/harvests?limit=50'),
        App.api('/api/plantings?status=active&limit=20')
      ]);
      const taskList    = tasks.tasks        || tasks     || [];
      const harvestList = harvests.harvests   || harvests  || [];
      const plantList   = plantings.plantings || plantings || [];
      const now = new Date().toISOString().split('T')[0];
      const overdue = taskList.filter(t => t.due_date && t.due_date < now);

      // Sum harvests by unit (simplified for dashboard)
      const lbs = harvestList.filter(h => h.unit === 'lbs').reduce((s, h) => s + (h.quantity || 0), 0);
      const oz  = harvestList.filter(h => h.unit === 'oz').reduce((s, h) => s + (h.quantity || 0), 0);
      const g   = harvestList.filter(h => h.unit === 'g' || h.unit === 'grams').reduce((s, h) => s + (h.quantity || 0), 0);
      const totalDisplay = lbs > 0 ? `${lbs.toFixed(1)} lbs` : g > 0 ? `${g.toFixed(0)}g` : oz > 0 ? `${oz.toFixed(1)} oz` : '0';

      const soonHarvest = plantList
        .filter(p => p.expected_harvest_date)
        .sort((a,b) => new Date(a.expected_harvest_date)-new Date(b.expected_harvest_date))
        .slice(0,4);
      const hour = new Date().getHours();
      const greeting = hour<12 ? 'Good morning' : hour<17 ? 'Good afternoon' : 'Good evening';
      const username = (App.user && App.user.username) ? App.user.username : 'Gardener';
      const tips = [
        'January: Plant cool-season greens — spinach, lettuce, kale.',
        'February: Start tomato and pepper seeds indoors.',
        'March: Last frost approaching — prep beds and harden off transplants.',
        'April: Direct sow beans, squash, cucumber after last frost.',
        'May: Mulch heavily. Drip irrigation saves water in summer heat.',
        'June: Plant okra, sweet potatoes, and Southern peas.',
        'July: Harvest daily to keep plants producing. Water deeply.',
        'August: Start fall garden seeds indoors now.',
        'September: Plant fall tomatoes and cool-season transplants.',
        'October: Direct sow spinach, lettuce, radishes, beets.',
        'November: Plant garlic, onion sets, and cool-season greens.',
        'December: Plant root veggies and cover crops.'
      ];
      const tip = tips[new Date().getMonth()];
      const gardenCount   = dash.gardens_count   || dash.gardens   || 0;
      const plantingCount = dash.plantings_count  || dash.plantings || plantList.length;
      root.innerHTML = `
        <div class="welcome-banner">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:0.75rem">
            <div>
              <h2>${greeting}, ${username} </h2>
              <div id="weather-widget" style="font-size:0.85rem;color:var(--text-secondary);margin-top:0.25rem">
                ${new Date().toLocaleDateString('en-US',{weekday:'long',month:'long',day:'numeric'})} ${App.user?.zip_code ? ' — ZIP: ' + App.user.zip_code : ''}
              </div>
            </div>
            <div class="btn-group">
              <button class="btn btn-primary" onclick="App.navigate('gardens')">+ New Planting</button>
              <button class="btn btn-secondary" onclick="App.navigate('tasks')">Tasks</button>
            </div>
          </div>
          <div class="alert alert-info" style="margin-top:0.9rem;margin-bottom:0">
            <span>${tip}</span>
          </div>
        </div>
        <div class="quick-actions">
          <span style="font-size:0.72rem;font-weight:700;color:var(--text-muted);text-transform:uppercase;letter-spacing:0.06em;white-space:nowrap">Quick Add</span>
          <button class="quick-action-btn" onclick="App.navigate('events')">Watering</button>
          <button class="quick-action-btn" onclick="App.navigate('events')">Fertilize</button>
          <button class="quick-action-btn" onclick="App.navigate('harvest')">Harvest</button>
          <button class="quick-action-btn" onclick="App.navigate('journal')">Journal</button>
          <button class="quick-action-btn" onclick="App.navigate('tasks')">Task</button>
          <button class="quick-action-btn" onclick="App.navigate('plants')">Plants</button>
        </div>
        <div class="stats-grid" style="margin-bottom:1.5rem">
          <div class="stat-card stat-green">
            <div class="stat-icon">H</div>
            <div class="stat-label">Gardens</div>
            <div class="stat-value">${gardenCount}</div>
            <div class="stat-sub">${plantingCount} total plantings</div>
          </div>
          <div class="stat-card stat-blue">
            <div class="stat-icon">P</div>
            <div class="stat-label">Active Plants</div>
            <div class="stat-value">${plantList.length}</div>
            <div class="stat-sub">${soonHarvest.length > 0 ? soonHarvest.length+' nearing harvest' : 'in the ground'}</div>
          </div>
          <div class="stat-card ${overdue.length > 0 ? 'stat-red' : 'stat-yellow'}">
            <div class="stat-icon">T</div>
            <div class="stat-label">Pending Tasks</div>
            <div class="stat-value">${taskList.length}</div>
            <div class="stat-sub">${overdue.length > 0 ? overdue.length+' overdue' : 'all on schedule'}</div>
          </div>
          <div class="stat-card stat-orange">
            <div class="stat-icon">H</div>
            <div class="stat-label">Total Harvest</div>
            <div class="stat-value">${totalDisplay}</div>
            <div class="stat-sub">${harvestList.length} harvest events</div>
          </div>
        </div>
        <div id="smart-recommendations" style="margin-bottom:1.5rem"></div>
        <div class="content-grid">
          <div class="card">
            <div class="card-header">
              <h3 style="margin:0;font-size:1rem">Upcoming Tasks</h3>
              <a href="#" onclick="App.navigate('tasks');return false" style="font-size:0.8rem;color:var(--text-muted)">View all</a>
            </div>
            ${taskList.length === 0
              ? `<div class="empty-state"><span class="empty-state-icon">ok</span><h3>All caught up!</h3><button class="btn btn-secondary btn-sm" onclick="App.navigate('tasks')">Add a task</button></div>`
              : taskList.slice(0,5).map(t => {
                  const od = t.due_date && t.due_date < now;
                  const dt = t.due_date ? (od ? 'Overdue: ' : '') + new Date(t.due_date+'T00:00:00').toLocaleDateString('en-US',{month:'short',day:'numeric'}) : '';
                  return `<div class="task-item">
                    <div class="task-priority priority-${t.priority||'medium'}"></div>
                    <div class="task-checkbox" onclick="Dashboard.completeTask(${t.id},this)"></div>
                    <div class="task-body">
                      <div class="task-title">${t.title}</div>
                      <div class="task-meta" style="color:${od?'var(--red-500)':'var(--text-muted)'}">${dt}${t.plant_name ? ' - '+t.plant_name : ''}</div>
                    </div>
                    <span class="badge badge-${t.priority==='high'?'red':t.priority==='low'?'green':'yellow'}">${t.priority||'medium'}</span>
                  </div>`;}).join('')
            }
          </div>
          <div class="card">
            <div class="card-header">
              <h3 style="margin:0;font-size:1rem">Active Plantings</h3>
              <a href="#" onclick="App.navigate('gardens');return false" style="font-size:0.8rem;color:var(--text-muted)">View all</a>
            </div>
            ${plantList.length === 0
              ? `<div class="empty-state"><span class="empty-state-icon">P</span><h3>Nothing planted yet</h3><button class="btn btn-primary btn-sm" onclick="App.navigate('gardens')">Create Garden</button></div>`
              : plantList.slice(0,6).map(p => {
                  const planted = p.transplant_date || p.seed_date;
                  const ds = planted ? Math.floor((Date.now()-new Date(planted))/86400000) : null;
                  const pct = (p.days_to_maturity && ds !== null) ? Math.min(100,Math.round(ds/p.days_to_maturity*100)) : null;
                  const sc = {active:'green',planted:'blue',germinating:'yellow',harvesting:'green',dormant:'neutral'};
                  return `<div style="display:flex;align-items:center;gap:0.75rem;padding:0.6rem 0;border-bottom:1px solid var(--border-subtle)">
                    <div style="flex:1;min-width:0">
                      <div style="font-weight:600;font-size:0.88rem;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${p.plant_name||p.name||'Plant'}</div>
                      <div style="font-size:0.73rem;color:var(--text-muted)">${p.bed_name||''}${p.expected_harvest_date?' - '+new Date(p.expected_harvest_date+'T00:00:00').toLocaleDateString('en-US',{month:'short',day:'numeric'}):''}</div>
                      ${pct !== null ? `<div class="progress-wrap" style="margin-top:3px"><div class="progress-bar" style="width:${pct}%"></div></div><div style="font-size:0.67rem;color:var(--text-muted)">${pct}% - day ${ds}</div>` : ''}
                    </div>
                    <span class="badge badge-${sc[p.status]||'neutral'}">${p.status||'active'}</span>
                  </div>`;}).join('')
            }
          </div>
          <div class="card">
            <div class="card-header">
              <h3 style="margin:0;font-size:1rem">Recent Harvests</h3>
              <a href="#" onclick="App.navigate('harvest');return false" style="font-size:0.8rem;color:var(--text-muted)">View all</a>
            </div>
            ${harvestList.length === 0
              ? `<div class="empty-state"><span class="empty-state-icon">H</span><h3>No harvests yet</h3></div>`
              : harvestList.slice(0,5).map(h => `
                  <div class="list-item">
                    <div style="flex:1">
                      <div style="font-weight:500;font-size:0.88rem">${h.plant_name||'Harvest'}</div>
                      <div style="font-size:0.73rem;color:var(--text-muted)">${new Date(h.harvest_date+'T00:00:00').toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'})}</div>
                    </div>
                    <div style="text-align:right;font-weight:700;color:var(--green-400)">
                      ${h.quantity} ${h.unit}
                    </div>
                  </div>`).join('')
            }
          </div>
          <div class="card">
            <div class="card-header">
              <h3 style="margin:0;font-size:1rem">${soonHarvest.length > 0 ? 'Upcoming Harvests' : 'Quick Links'}</h3>
            </div>
            ${soonHarvest.length > 0
              ? soonHarvest.map(p => {
                  const dl = Math.max(0,Math.floor((new Date(p.expected_harvest_date)-Date.now())/86400000));
                  return `<div class="list-item">
                    <div style="flex:1">
                      <div style="font-weight:600;font-size:0.88rem">${p.plant_name||p.name}</div>
                      <div style="font-size:0.73rem;color:var(--text-muted)">${p.bed_name||''}</div>
                    </div>
                    <span class="badge badge-${dl<=3?'red':dl<=7?'yellow':'green'}">${dl===0?'Today!':dl+'d left'}</span>
                  </div>`;}).join('')
              : `<div style="display:flex;flex-direction:column;gap:0.5rem">
                  <button class="btn btn-secondary" onclick="App.navigate('gardens')" style="justify-content:flex-start">View Gardens</button>
                  <button class="btn btn-secondary" onclick="App.navigate('plants')" style="justify-content:flex-start">Browse Plants</button>
                  <button class="btn btn-secondary" onclick="App.navigate('sensors')" style="justify-content:flex-start">View Sensors</button>
                  <button class="btn btn-secondary" onclick="App.navigate('calendar')" style="justify-content:flex-start">Garden Calendar</button>
                </div>`
            }
          </div>
        </div>`;
      this.loadSmartTasks();
      this.loadLiveWeather();
    } catch(err) {
      root.innerHTML =
        `<div class="alert alert-danger"><span>Error:</span><span>${err.message}</span></div>`;
      console.error('Dashboard error:', err);
    }
  },

  async loadSmartTasks() {
    const el = document.getElementById('smart-recommendations');
    if (!el) return;
    try {
      const tasks = await App.api('/api/smart-tasks/generate');
      if (tasks.length === 0) return;
      el.innerHTML = `
        <div style="font-size:0.8rem;font-weight:700;color:var(--text-muted);text-transform:uppercase;letter-spacing:0.06em;margin-bottom:0.75rem">Smart Recommendations</div>
        <div style="display:flex;overflow-x:auto;gap:1rem;padding-bottom:0.5rem">
          ${tasks.map(t => `
            <div class="card" style="min-width:280px;flex:0 0 auto;border-left:4px solid var(--green-500)">
              <div style="font-weight:700;font-size:0.9rem;margin-bottom:0.25rem">${t.title}</div>
              <div style="font-size:0.78rem;color:var(--text-muted);margin-bottom:0.75rem">${t.description}</div>
              <div style="display:flex;gap:0.5rem">
                <button class="btn btn-primary btn-sm" onclick="Dashboard.acceptSmartTask(${JSON.stringify(t).replace(/"/g, '&quot;')})">Accept</button>
                <button class="btn btn-secondary btn-sm" onclick="this.closest('.card').remove()">Dismiss</button>
              </div>
            </div>`).join('')}
        </div>`;
    } catch (e) {}
  },

  async acceptSmartTask(t) {
    try {
      await App.api('/api/tasks', { method: 'POST', body: {
        planting_id: t.planting_id,
        title: t.title,
        description: t.description,
        task_type: t.task_type,
        priority: t.priority,
        due_date: new Date().toISOString().split('T')[0]
      }});
      App.toast('Task added to your list!', 'success');
      this.render(); // Refresh dashboard
    } catch (e) {
      App.toast('Error: ' + e.message, 'error');
    }
  },

  async loadLiveWeather() {
    const el = document.getElementById('weather-widget');
    if (!el || !App.user?.zip_code) return;
    try {
      const forecast = await App.api('/api/weather/forecast');
      if (forecast && forecast.periods && forecast.periods.length > 0) {
        const now = forecast.periods[0];
        const today = new Date().toLocaleDateString('en-US',{weekday:'long',month:'long',day:'numeric'});
        el.innerHTML = `
          <div style="display:flex;align-items:center;gap:0.75rem">
            <span>${today}</span>
            <span style="color:var(--border-default)">|</span>
            <span style="display:flex;align-items:center;gap:0.25rem">
              <img src="${now.icon}" style="width:20px;height:20px;border-radius:4px" alt="weather">
              ${now.temperature}°${now.temperatureUnit} - ${now.shortForecast}
            </span>
          </div>`;

        // Trigger smart warnings
        if (now.shortForecast.toLowerCase().includes('frost') || now.temperature < 35) {
          App.toast('❄️ Frost Warning: Protect your tender plants tonight!', 'error');
        } else if (now.temperature > 95) {
          App.toast('🔥 Heat Wave: Extra watering may be needed!', 'error');
        }
      }
    } catch (e) {
      console.warn('Weather load failed:', e.message);
    }
  },

  plantEmoji(category) {
    const m = {vegetable:'V',herb:'H',fruit:'F',flower:'Fl',tree:'T',shrub:'S'};
    return m[category] || 'P';
  },

  async completeTask(id, el) {
    el.classList.add('checked');
    el.innerHTML = 'done';
    try {
      await App.api('/api/tasks/'+id, { method:'PUT', body:{ status:'completed' } });
      App.toast('Task completed!', 'success');
      setTimeout(function(){ const item = el.closest('.task-item'); if(item) item.remove(); }, 500);
    } catch(e) {
      App.toast('Could not update task', 'error');
    }
  }
};
