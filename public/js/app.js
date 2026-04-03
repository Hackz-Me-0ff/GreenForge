// ═══════════════════════════════════════════
// GreenForge — Core App Router & Auth
// ═══════════════════════════════════════════

"use strict";
const App = {
  token: null,
  user: null,
  currentPage: 'dashboard',
  gardens: [],
  plants: [],

  // Lightweight in-memory cache to prevent redundant API calls
  _cache: new Map(),

  /**
   * Cached GET fetch — re-uses response for the duration of the session.
   * Pass bust=true to force a refresh.
   */
  async cachedApi(url, { bust = false } = {}) {
    if (!bust && this._cache.has(url)) return this._cache.get(url);
    const data = await this.api(url);
    this._cache.set(url, data);
    return data;
  },

  /** Invalidate a single cache entry (call after any mutation). */
  bustCache(url) {
    this._cache.delete(url);
  },

  async api(url, options = {}) {
    const headers = { ...options.headers };
    if (this.token) headers['Authorization'] = `Bearer ${this.token}`;
    if (options.body && !(options.body instanceof FormData)) {
      headers['Content-Type'] = 'application/json';
      options.body = JSON.stringify(options.body);
    }
    const res = await fetch(url, { ...options, headers });
    if (res.status === 401) {
      this.logout();
      throw new Error('Session expired');
    }
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Request failed');
    return data;
  },

  init() {
    // Check stored token
    const saved = localStorage.getItem('gf_auth');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        this.token = parsed.token;
        this.user = parsed.user;
        this.showApp();
      } catch(e) {
        localStorage.removeItem('gf_auth');
      }
    }

    this.bindEvents();
  },

  bindEvents() {
    // Login form
    document.getElementById('login-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const errEl = document.getElementById('login-error');
      errEl.classList.add('hidden');
      try {
        const data = await this.api('/api/auth/login', {
          method: 'POST',
          body: {
            username: document.getElementById('login-username').value,
            password: document.getElementById('login-password').value
          }
        });
        this.token = data.token;
        this.user = data.user;
        localStorage.setItem('gf_auth', JSON.stringify({ token: data.token, user: data.user }));
        this.showApp();
      } catch (e) {
        errEl.textContent = e.message;
        errEl.classList.remove('hidden');
      }
    });

    // Register form
    document.getElementById('register-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const errEl = document.getElementById('register-error');
      errEl.classList.add('hidden');
      try {
        const data = await this.api('/api/auth/register', {
          method: 'POST',
          body: {
            username: document.getElementById('reg-username').value,
            password: document.getElementById('reg-password').value,
            email: document.getElementById('reg-email').value || undefined
          }
        });
        this.token = data.token;
        this.user = data.user;
        localStorage.setItem('gf_auth', JSON.stringify({ token: data.token, user: data.user }));
        this.showApp();
      } catch (e) {
        errEl.textContent = e.message;
        errEl.classList.remove('hidden');
      }
    });

    // Toggle login/register
    document.getElementById('show-register').addEventListener('click', (e) => {
      e.preventDefault();
      document.getElementById('login-form').classList.add('hidden');
      document.getElementById('register-form').classList.remove('hidden');
    });
    document.getElementById('show-login').addEventListener('click', (e) => {
      e.preventDefault();
      document.getElementById('register-form').classList.add('hidden');
      document.getElementById('login-form').classList.remove('hidden');
    });

    // Navigation
    document.querySelectorAll('.nav-link').forEach(link => {
      link.addEventListener('click', (e) => {
        e.preventDefault();
        const page = link.dataset.page;
        this.navigate(page);
        // Close mobile menu
        document.getElementById('sidebar').classList.remove('open');
      });
    });

    // Mobile menu
    document.getElementById('mobile-menu-btn').addEventListener('click', () => {
      document.getElementById('sidebar').classList.toggle('open');
    });

    // Click outside sidebar on mobile
    document.getElementById('main-content').addEventListener('click', () => {
      document.getElementById('sidebar').classList.remove('open');
    });

    // Logout
    document.getElementById('logout-btn').addEventListener('click', () => this.logout());

    // Settings
    document.getElementById('settings-link').addEventListener('click', (e) => {
      e.preventDefault();
      this.openSettings();
    });
    document.getElementById('settings-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      await this.saveSettings();
    });

    // Modal close
    document.getElementById('modal-close').addEventListener('click', () => this.closeModal());
    document.getElementById('modal-overlay').addEventListener('click', (e) => {
      if (e.target === e.currentTarget) this.closeModal();
    });
  },

  async showApp() {
    document.getElementById('login-screen').classList.add('hidden');
    document.getElementById('app').classList.remove('hidden');
    document.getElementById('sidebar-username').textContent = this.user?.username || 'User';

    // Preload common data (plants are cached for the session)
    try {
      this.plants = await this.cachedApi('/api/plants');
      this.gardens = await this.cachedApi('/api/gardens');
    } catch (e) { console.error('Preload error:', e); }

    this.navigate('dashboard');
  },

  logout() {
    this.token = null;
    this.user = null;
    localStorage.removeItem('gf_auth');
    document.getElementById('app').classList.add('hidden');
    document.getElementById('login-screen').classList.remove('hidden');
  },

  navigate(page) {
    this.currentPage = page;
    // Update active nav
    document.querySelectorAll('.nav-link').forEach(l => l.classList.remove('active'));
    const activeLink = document.querySelector(`[data-page="${page}"]`);
    if (activeLink) activeLink.classList.add('active');

    // Render page
    const container = document.getElementById('page-content');
    container.innerHTML = '<div class="loading-page"><div class="spinner"></div></div>';

    switch (page) {
      case 'dashboard': Dashboard.render(container); break;
      case 'gardens': Gardens.render(container); break;
      case 'calendar': Calendar.render(container); break;
      case 'companions': Companions.render(container); break;
      case 'events': Events.render(container); break;
      case 'tasks': Tasks.render(container); break;
      case 'journal': Journal.render(container); break;
      case 'harvest': Harvest.render(container); break;
      case 'plants': Plants.render(container); break;
      case 'sensors': Sensors.render(container); break;
      default: container.innerHTML = '<p>Page not found</p>';
    }
  },

  openModal(title, html) {
    document.getElementById('modal-title').textContent = title;
    document.getElementById('modal-body').innerHTML = html;
    document.getElementById('modal-overlay').classList.remove('hidden');
  },

  closeModal() {
    document.getElementById('modal-overlay').classList.add('hidden');
  },

  async openSettings() {
    const user = await this.api('/api/auth/me');
    document.getElementById('set-zip').value = user.zip_code || '';
    document.getElementById('set-zone').value = user.zone || '';
    document.getElementById('set-frost-spring').value = user.frost_date_spring || '';
    document.getElementById('set-frost-fall').value = user.frost_date_fall || '';
    document.getElementById('set-email').value = user.email || '';
    document.getElementById('settings-overlay').classList.remove('hidden');
  },

  async saveSettings() {
    const body = {
      zip_code: document.getElementById('set-zip').value,
      zone: document.getElementById('set-zone').value,
      frost_date_spring: document.getElementById('set-frost-spring').value,
      frost_date_fall: document.getElementById('set-frost-fall').value,
      email: document.getElementById('set-email').value
    };
    await this.api('/api/auth/settings', {
      method: 'PUT',
      body: body
    });
    // Update local user object
    this.user = { ...this.user, ...body };
    localStorage.setItem('gf_auth', JSON.stringify({ token: this.token, user: this.user }));
    document.getElementById('settings-overlay').classList.add('hidden');
    this.toast('Settings saved', 'success');
  },

  async autoFillClimate() {
    const zip = document.getElementById('set-zip').value.trim();
    if (!zip) return this.toast('Enter a ZIP code first', 'error');
    try {
      const data = await this.api('/api/climate/lookup?zip=' + zip);
      if (data.zone) document.getElementById('set-zone').value = data.zone;
      if (data.frost_date_spring) document.getElementById('set-frost-spring').value = data.frost_date_spring;
      if (data.frost_date_fall) document.getElementById('set-frost-fall').value = data.frost_date_fall;
      this.toast('Climate data updated from ZIP', 'success');
    } catch (e) {
      this.toast('Error: ' + e.message, 'error');
    }
  },

  toast(msg, type = 'info') {
    const el = document.createElement('div');
    el.style.cssText = `
      position: fixed; bottom: 20px; right: 20px; padding: 10px 20px;
      border-radius: 8px; color: white; z-index: 9999;
      background: ${type === 'success' ? '#10b981' : type === 'error' ? '#ef4444' : '#3b82f6'};
      box-shadow: 0 4px 6px -1px rgba(0,0,0,0.1), 0 2px 4px -1px rgba(0,0,0,0.06);
    `;
    el.textContent = msg;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 3000);
  },

  formatDate(d) {
    if (!d) return '—';
    const normalized = d.replace(' ', 'T');
    const date = new Date(normalized.includes('T') ? normalized : normalized + 'T00:00:00');
    if (isNaN(date.getTime())) return d;
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  },

  formatDateShort(d) {
    if (!d) return '—';
    const normalized = d.replace(' ', 'T');
    const date = new Date(normalized.includes('T') ? normalized : normalized + 'T00:00:00');
    if (isNaN(date.getTime())) return d;
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  },

  relativeTime(d) {
    if (!d) return '';
    const now = new Date();
    const normalized = d.replace(' ', 'T');
    const date = new Date(normalized);
    const diffMs = now - date;
    const diffDays = Math.floor(diffMs / 86400000);
    if (diffDays === 0) return 'Today';
    if (diffDays === 1) return 'Yesterday';
    if (diffDays < 7) return `${diffDays} days ago`;
    if (diffDays < 30) return `${Math.floor(diffDays/7)} weeks ago`;
    return this.formatDateShort(d);
  },

  eventIcon(type) {
    const icons = {
      watering: '💧',
      fertilizing: '🧪',
      pruning: '✂️',
      pest_treatment: '🛡️',
      harvesting: '🧺',
      planting: '🌱',
      other: '📝'
    };
    return icons[type] || '📝';
  },

  plantSelectOptions(selectedId) {
    return this.plants.map(p =>
      `<option value="${p.id}" ${p.id == selectedId ? 'selected' : ''}>${p.name}${p.variety ? ' — ' + p.variety : ''}</option>`
    ).join('');
  },

  gardenSelectOptions(selectedId) {
    return this.gardens.map(g =>
      `<option value="${g.id}" ${g.id == selectedId ? 'selected' : ''}>${g.name}</option>`
    ).join('');
  }
};

// Initialize on load
document.addEventListener('DOMContentLoaded', () => App.init());

// ── Modal w/ Footer ───────────────────────────────────────────────────────
App.showModal = function(title, html, buttons) {
  buttons = buttons || [];
  document.getElementById('modal-title').textContent = title;
  document.getElementById('modal-body').innerHTML = html;
  let footer = document.getElementById('modal-footer');
  if (!footer) {
    footer = document.createElement('div');
    footer.id = 'modal-footer';
    footer.style.cssText = 'display:none;justify-content:flex-end;gap:.5rem;padding:.85rem 1.25rem;border-top:1px solid var(--border-default)';
    document.querySelector('#modal-overlay .modal').appendChild(footer);
  }
  footer.innerHTML = '';
  if (buttons.length) {
    buttons.forEach(function(btn) {
      const el = document.createElement('button');
      el.className = 'btn ' + (btn.primary ? 'btn-primary' : 'btn-secondary');
      el.textContent = btn.label;
      el.onclick = btn.action;
      footer.appendChild(el);
    });
    footer.style.display = 'flex';
  } else { footer.style.display = 'none'; }
  document.getElementById('modal-overlay').classList.remove('hidden');
};
App.closeModal = function() {
  document.getElementById('modal-overlay').classList.add('hidden');
  const f = document.getElementById('modal-footer');
  if (f) { f.innerHTML = ''; f.style.display = 'none'; }
};
App.openModal = function(title, html) { App.showModal(title, html, []); };

// ── Settings Tabs ─────────────────────────────────────────────────────────
App.settingsTab = function(btn, tab) {
  document.querySelectorAll('.settings-tab').forEach(function(b) { b.classList.remove('active'); });
  document.querySelectorAll('.settings-pane').forEach(function(p) { p.classList.add('hidden'); });
  btn.classList.add('active');
  const pane = document.getElementById('stab-' + tab);
  if (pane) pane.classList.remove('hidden');
  if (tab === 'access') App.loadAccessTab();
};

// ── Theme ─────────────────────────────────────────────────────────────────
App.setTheme = function(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  localStorage.setItem('gf_theme', theme);
  document.querySelectorAll('.theme-swatch').forEach(function(s) {
    s.style.outline = s.dataset.themeVal === theme ? '2px solid var(--green-400)' : 'none';
  });
};
App.loadTheme = function() {
  const t = localStorage.getItem('gf_theme') || 'dark';
  App.setTheme(t);
};

// ── Change Password ───────────────────────────────────────────────────────
App.changePassword = async function() {
  const cur  = document.getElementById('set-cur-pw').value;
  const np   = document.getElementById('set-new-pw').value;
  const np2  = document.getElementById('set-new-pw2').value;
  if (!cur || !np) return App.toast('Fill in all password fields', 'error');
  if (np !== np2)  return App.toast('New passwords do not match', 'error');
  if (np.length < 6) return App.toast('Password must be at least 6 characters', 'error');
  try {
    await App.api('/api/auth/password', { method:'PUT', body:{ current_password:cur, new_password:np } });
    App.toast('Password updated!', 'success');
    ['set-cur-pw','set-new-pw','set-new-pw2'].forEach(function(id) { document.getElementById(id).value = ''; });
  } catch(e) { App.toast('Error: ' + e.message, 'error'); }
};

// ── Register User ─────────────────────────────────────────────────────────
App.registerUser = async function() {
  const username = document.getElementById('nu-username').value.trim();
  const password = document.getElementById('nu-password').value;
  const email    = document.getElementById('nu-email').value.trim();
  if (!username || !password) return App.toast('Username and password required', 'error');
  try {
    await App.api('/api/auth/register', { method:'POST', body:{ username, password, email } });
    App.toast('User ' + username + ' created!', 'success');
    ['nu-username','nu-password','nu-email'].forEach(function(id) { document.getElementById(id).value = ''; });
  } catch(e) { App.toast('Error: ' + e.message, 'error'); }
};

// ── Garden Access Tab ─────────────────────────────────────────────────────
App.loadAccessTab = async function() {
  const sel = document.getElementById('sa-garden');
  if (!sel) return;
  if (sel.options.length <= 1) {
    const gardens = await App.api('/api/gardens');
    gardens.forEach(function(g) {
      const opt = document.createElement('option');
      opt.value = g.id; opt.textContent = g.name;
      sel.appendChild(opt);
    });
  }
  sel.onchange = function() { if (sel.value) App.loadMembersList(sel.value); };
};
App.loadMembersList = async function(gardenId) {
  const el = document.getElementById('sa-members-list');
  if (!el) return;
  try {
    const data = await App.api('/api/gardens/' + gardenId + '/members');
    if (!data.length) { el.innerHTML = '<div style="color:var(--text-muted);font-size:.82rem">No members yet.</div>'; return; }
    el.innerHTML = data.map(function(m) {
      return '<div style="display:flex;justify-content:space-between;align-items:center;padding:.4rem 0;border-bottom:1px solid var(--border-subtle)">' +
        '<span style="font-size:.85rem">' + m.username + ' <span style="color:var(--text-muted);font-size:.75rem">(' + m.role + ')</span></span>' +
        (m.role !== 'owner' ? '<button class="btn btn-danger btn-sm" style="padding:.15rem .5rem;font-size:.72rem" onclick="App.removeGardenMember(' + gardenId + ',' + m.user_id + ')">Remove</button>' : '') +
        '</div>';
    }).join('');
  } catch(e) { el.innerHTML = '<div style="color:var(--text-muted)">Could not load members.</div>'; }
};
App.addGardenMember = async function() {
  const gardenId = document.getElementById('sa-garden').value;
  const username = document.getElementById('sa-username').value.trim();
  const role     = document.getElementById('sa-role').value;
  if (!gardenId) return App.toast('Select a garden first', 'error');
  if (!username) return App.toast('Enter a username', 'error');
  try {
    await App.api('/api/gardens/' + gardenId + '/members', { method:'POST', body:{ username, role } });
    App.toast(username + ' added!', 'success');
    document.getElementById('sa-username').value = '';
    App.loadMembersList(gardenId);
  } catch(e) { App.toast('Error: ' + e.message, 'error'); }
};
App.removeGardenMember = async function(gardenId, userId) {
  if (!confirm('Remove this member?')) return;
  try {
    await App.api('/api/gardens/' + gardenId + '/members/' + userId, { method:'DELETE' });
    App.toast('Member removed', 'success');
    App.loadMembersList(gardenId);
  } catch(e) { App.toast('Error: ' + e.message, 'error'); }
};

App.loadTheme();
