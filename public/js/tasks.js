"use strict";
const Tasks = {
  _filter: 'pending',
  _priority: '',
  _tasks: [],

  async render(container) {
    container.innerHTML = `
      <div class="page-header">
        <h1 class="page-title">Tasks</h1>
        <button class="btn btn-primary" onclick="Tasks.showAddModal()">+ New Task</button>
      </div>
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:0.75rem;margin-bottom:1rem">
        <div class="tabs" style="margin-bottom:0">
          <button class="tab ${this._filter==='pending'?'active':''}" onclick="Tasks.setFilter('pending')">Pending</button>
          <button class="tab ${this._filter==='all'?'active':''}" onclick="Tasks.setFilter('all')">All</button>
          <button class="tab ${this._filter==='completed'?'active':''}" onclick="Tasks.setFilter('completed')">Completed</button>
        </div>
        <div style="display:flex;gap:0.4rem">
          <button class="filter-chip ${this._priority===''?'active':''}" onclick="Tasks.setPriority('')">All</button>
          <button class="filter-chip ${this._priority==='high'?'active':''}" onclick="Tasks.setPriority('high')" style="${this._priority==='high'?'':'border-color:var(--red-700);color:var(--red-400)'}">High</button>
          <button class="filter-chip ${this._priority==='medium'?'active':''}" onclick="Tasks.setPriority('medium')" style="${this._priority==='medium'?'':'border-color:var(--yellow-700);color:var(--yellow-400)'}">Medium</button>
          <button class="filter-chip ${this._priority==='low'?'active':''}" onclick="Tasks.setPriority('low')" style="${this._priority==='low'?'':'border-color:var(--green-700);color:var(--green-400)'}">Low</button>
        </div>
      </div>
      <div id="tasks-summary" style="display:flex;gap:0.75rem;margin-bottom:1rem;flex-wrap:wrap"></div>
      <div id="tasks-list"></div>`;
    await this.loadTasks();
  },

  async setFilter(f) {
    this._filter = f;
    await this.render(document.getElementById('page-content'));
  },

  async setPriority(p) {
    this._priority = p;
    await this.render(document.getElementById('page-content'));
  },

  async loadTasks() {
    const el = document.getElementById('tasks-list');
    el.innerHTML = `<div class="skeleton" style="height:60px;border-radius:10px;margin-bottom:0.5rem"></div>`.repeat(4);

    let url = '/api/tasks?limit=100';
    if (this._filter === 'pending') url += '&status=pending';
    else if (this._filter === 'completed') url += '&status=completed';

    try {
      const data = await App.api(url);
      let tasks = Array.isArray(data) ? data : (data.tasks || []);

      if (this._priority) tasks = tasks.filter(t => t.priority === this._priority);
      this._tasks = tasks;

      const today = new Date().toISOString().split('T')[0];
      const overdue  = tasks.filter(t => t.due_date && t.due_date < today && !t.completed);
      const dueToday = tasks.filter(t => t.due_date === today && !t.completed);
      const upcoming = tasks.filter(t => t.due_date && t.due_date > today && !t.completed);

      // Summary chips
      document.getElementById('tasks-summary').innerHTML = `
        ${overdue.length  ? `<span class="badge badge-red" style="font-size:0.8rem;padding:0.3rem 0.7rem">${overdue.length} overdue</span>` : ''}
        ${dueToday.length ? `<span class="badge badge-yellow" style="font-size:0.8rem;padding:0.3rem 0.7rem">${dueToday.length} due today</span>` : ''}
        ${upcoming.length ? `<span class="badge badge-blue" style="font-size:0.8rem;padding:0.3rem 0.7rem">${upcoming.length} upcoming</span>` : ''}
        <span class="badge badge-neutral" style="font-size:0.8rem;padding:0.3rem 0.7rem">${tasks.length} total</span>`;

      if (tasks.length === 0) {
        el.innerHTML = `<div class="empty-state">
          <span class="empty-state-icon">ok</span>
          <h3>${this._filter==='completed' ? 'No completed tasks yet' : 'All caught up!'}</h3>
          <p>${this._filter==='pending' ? 'No pending tasks. Great job!' : ''}</p>
          <button class="btn btn-primary btn-sm" onclick="Tasks.showAddModal()">+ New Task</button>
        </div>`;
        return;
      }

      // Group by section
      const groups = {};
      const sectionOrder = [];

      for (const t of tasks) {
        let section;
        if (t.completed) {
          section = 'Completed';
        } else if (!t.due_date) {
          section = 'Unscheduled';
        } else if (t.due_date < today) {
          section = 'Overdue';
        } else if (t.due_date === today) {
          section = 'Due Today';
        } else {
          const d = new Date(t.due_date + 'T00:00:00');
          const diff = Math.ceil((d - new Date()) / 86400000);
          section = diff <= 7 ? 'This Week' : 'Upcoming';
        }
        if (!groups[section]) { groups[section] = []; sectionOrder.push(section); }
        groups[section].push(t);
      }

      const sectionBadge = {
        'Overdue': 'badge-red',
        'Due Today': 'badge-yellow',
        'This Week': 'badge-blue',
        'Upcoming': 'badge-neutral',
        'Unscheduled': 'badge-neutral',
        'Completed': 'badge-neutral'
      };

      const ordered = ['Overdue','Due Today','This Week','Upcoming','Unscheduled','Completed'];
      let html = '';

      for (const section of ordered) {
        if (!groups[section]) continue;
        const items = groups[section];
        html += `<div style="margin-bottom:1.25rem">
          <div style="display:flex;align-items:center;gap:0.5rem;margin-bottom:0.6rem">
            <span style="font-size:0.75rem;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;color:var(--text-muted)">${section}</span>
            <span class="badge ${sectionBadge[section]||'badge-neutral'}" style="font-size:0.7rem">${items.length}</span>
          </div>
          <div style="display:flex;flex-direction:column;gap:0.4rem">
            ${items.map(t => Tasks.renderTask(t, today)).join('')}
          </div>
        </div>`;
      }

      el.innerHTML = html;
    } catch(e) {
      el.innerHTML = `<div class="alert alert-danger">Error: ${e.message}</div>`;
    }
  },

  renderTask(t, today) {
    const isOverdue = t.due_date && t.due_date < today && !t.completed;
    const isToday   = t.due_date === today;
    const dueTxt = t.due_date
      ? new Date(t.due_date+'T00:00:00').toLocaleDateString('en-US',{month:'short',day:'numeric'})
      : '';
    const priBadge = {high:'badge-red',medium:'badge-yellow',low:'badge-green'};
    return `<div class="task-item ${t.completed?'task-done':''}" style="border-left:3px solid ${isOverdue?'var(--red-500)':isToday?'var(--yellow-500)':'var(--border-default)'}">
      <div class="task-priority priority-${t.priority||'medium'}"></div>
      <div class="task-checkbox ${t.completed?'checked':''}" onclick="Tasks.toggleTask(${t.id},${t.completed?0:1})">${t.completed?'✓':''}</div>
      <div class="task-body" style="flex:1;min-width:0">
        <div class="task-title ${t.completed?'done':''}" style="font-size:0.9rem">${t.title}</div>
        ${t.description?`<div style="font-size:0.78rem;color:var(--text-muted);margin-top:2px">${t.description}</div>`:''}
        <div class="task-meta" style="margin-top:4px;display:flex;flex-wrap:wrap;gap:0.35rem;align-items:center">
          ${t.garden_name?`<span style="font-size:0.72rem;color:var(--text-muted)">${t.garden_name}</span>`:''}
          ${t.plant_name?`<span style="font-size:0.72rem;color:var(--text-muted)"> - ${t.plant_name}</span>`:''}
          ${t.task_type?`<span class="badge badge-neutral" style="font-size:0.68rem">${t.task_type}</span>`:''}
          ${t.priority?`<span class="badge ${priBadge[t.priority]||'badge-neutral'}" style="font-size:0.68rem">${t.priority}</span>`:''}
          ${dueTxt?`<span style="font-size:0.72rem;color:${isOverdue?'var(--red-400)':isToday?'var(--yellow-400)':'var(--text-muted)'};font-weight:${isOverdue||isToday?'600':'400'}">${isOverdue?'Overdue: ':isToday?'Today: ':''}${dueTxt}</span>`:''}
        </div>
      </div>
      <div style="display:flex;gap:0.3rem;flex-shrink:0">
        <button class="btn btn-secondary btn-sm" style="font-size:0.72rem;padding:0.2rem 0.5rem" onclick="Tasks.showEditModal(${t.id})">Edit</button>
        <button class="btn btn-danger btn-sm" style="font-size:0.72rem;padding:0.2rem 0.5rem" onclick="Tasks.deleteTask(${t.id})">X</button>
      </div>
    </div>`;
  },

  async toggleTask(id, completed) {
    try {
      await App.api('/api/tasks/'+id, {method:'PUT',body:{status: completed ? 'completed' : 'pending'}});
      App.toast(completed ? 'Task completed!' : 'Task reopened', 'success');
      await this.loadTasks();
    } catch(e) { App.toast('Error: '+e.message,'error'); }
  },

  async deleteTask(id) {
    if (!confirm('Delete this task?')) return;
    try {
      await App.api('/api/tasks/'+id, {method:'DELETE'});
      App.toast('Task deleted','success');
      await this.loadTasks();
    } catch(e) { App.toast('Error: '+e.message,'error'); }
  },

  showAddModal() {
    const gardens = App.gardens || [];
    App.showModal('New Task', `
      <div style="display:flex;flex-direction:column;gap:0.75rem">
        <div class="form-group"><label class="form-label">Title *</label>
          <input class="form-control" id="t-title" placeholder="e.g. Water tomatoes"></div>
        <div class="form-group"><label class="form-label">Description</label>
          <textarea class="form-control" id="t-desc" rows="2" placeholder="Optional details"></textarea></div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.75rem">
          <div class="form-group"><label class="form-label">Due Date</label>
            <input class="form-control" id="t-due" type="date"></div>
          <div class="form-group"><label class="form-label">Priority</label>
            <select class="form-control" id="t-priority">
              <option value="low">Low</option>
              <option value="medium" selected>Medium</option>
              <option value="high">High</option>
            </select></div>
        </div>
        <div class="form-group"><label class="form-label">Garden (optional)</label>
          <select class="form-control" id="t-garden">
            <option value="">None</option>
            ${gardens.map(g=>`<option value="${g.id}">${g.name}</option>`).join('')}
          </select></div>
      </div>`,
      [{label:'Create Task',primary:true,action:()=>Tasks.saveTask()}]);
  },

  async saveTask() {
    const title = document.getElementById('t-title').value.trim();
    if (!title) { App.toast('Title is required','error'); return; }
    try {
      await App.api('/api/tasks', {method:'POST',body:{
        title,
        description: document.getElementById('t-desc').value.trim()||null,
        due_date:    document.getElementById('t-due').value||null,
        priority:    document.getElementById('t-priority').value,
        garden_id:   parseInt(document.getElementById('t-garden').value)||null,
        task_type:   'manual',
        status:      'pending'
      }});
      App.closeModal();
      App.toast('Task created!','success');
      await this.loadTasks();
    } catch(e) { App.toast('Error: '+e.message,'error'); }
  },

  showEditModal(id) {
    const t = this._tasks.find(x => x.id===id);
    if (!t) return;
    const gardens = App.gardens || [];
    App.showModal('Edit Task', `
      <div style="display:flex;flex-direction:column;gap:0.75rem">
        <div class="form-group"><label class="form-label">Title *</label>
          <input class="form-control" id="et-title" value="${t.title}"></div>
        <div class="form-group"><label class="form-label">Description</label>
          <textarea class="form-control" id="et-desc" rows="2">${t.description||''}</textarea></div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.75rem">
          <div class="form-group"><label class="form-label">Due Date</label>
            <input class="form-control" id="et-due" type="date" value="${t.due_date||''}"></div>
          <div class="form-group"><label class="form-label">Priority</label>
            <select class="form-control" id="et-priority">
              <option value="low" ${t.priority==='low'?'selected':''}>Low</option>
              <option value="medium" ${t.priority==='medium'?'selected':''}>Medium</option>
              <option value="high" ${t.priority==='high'?'selected':''}>High</option>
            </select></div>
        </div>
        <div class="form-group"><label class="form-label">Garden</label>
          <select class="form-control" id="et-garden">
            <option value="">None</option>
            ${gardens.map(g=>`<option value="${g.id}" ${t.garden_id===g.id?'selected':''}>${g.name}</option>`).join('')}
          </select></div>
        <div class="form-group"><label class="form-label">Status</label>
          <select class="form-control" id="et-status">
            <option value="pending" ${!t.completed?'selected':''}>Pending</option>
            <option value="completed" ${t.completed?'selected':''}>Completed</option>
          </select></div>
      </div>`,
      [{label:'Save',primary:true,action:()=>Tasks.updateTask(id)}]);
  },

  async updateTask(id) {
    const title = document.getElementById('et-title').value.trim();
    if (!title) { App.toast('Title required','error'); return; }
    try {
      await App.api('/api/tasks/'+id, {method:'PUT',body:{
        title,
        description: document.getElementById('et-desc').value.trim()||null,
        due_date:    document.getElementById('et-due').value||null,
        priority:    document.getElementById('et-priority').value,
        garden_id:   parseInt(document.getElementById('et-garden').value)||null,
        status:      document.getElementById('et-status').value
      }});
      App.closeModal();
      App.toast('Task updated!','success');
      await this.loadTasks();
    } catch(e) { App.toast('Error: '+e.message,'error'); }
  }
};
