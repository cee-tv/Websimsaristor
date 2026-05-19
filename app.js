/* Sari-Sari Store inventory with Hardened Real-time Sync via WebsimSocket */
const room = new WebsimSocket();

// Persistent inventory collection (records survive code changes)
const itemsCollection = room.collection('inventory_item_v1');
const sukiCollection = room.collection('suki_v1');

const ICONS = {
  edit: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>`,
  delete: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path><line x1="10" y1="11" x2="10" y2="17"></line><line x1="14" y1="11" x2="14" y2="17"></line></svg>`,
  lock: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path></svg>`,
  unlock: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 9.9-1"></path></svg>`,
  plus: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>`,
  minus: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><line x1="5" y1="12" x2="19" y2="12"></line></svg>`
};

function genId(){ return Math.random().toString(36).slice(2,9) }



/* Elements */
const itemsGridEl = document.getElementById('phonesList');
const loadingEl = document.getElementById('loading');
const emptyEl = document.getElementById('empty');
const syncStatusEl = document.getElementById('syncStatus');
const addBtn = document.getElementById('addBtn');
const adminBtn = document.getElementById('adminBtn');
const themeToggle = document.getElementById('themeToggle');
const menuToggle = document.getElementById('menuToggle');
const closeDrawer = document.getElementById('closeDrawer');
const drawerOverlay = document.getElementById('drawerOverlay');
const adminText = document.getElementById('adminText');
const lockIcon = document.getElementById('lockIcon');
const exportBtn = document.getElementById('exportBtn');
const settingsBtn = document.getElementById('settingsBtn');
const settingsPane = document.getElementById('settingsPane');
const settingsClose = document.getElementById('settingsClose');
const categoryForm = document.getElementById('categoryForm');
const categoriesList = document.getElementById('categoriesList');
const staffForm = document.getElementById('staffForm');
const staffList = document.getElementById('staffList');
const sukiForm = document.getElementById('sukiForm');
const sukiList = document.getElementById('sukiList');
const voiceBtn = document.getElementById('voiceBtn');
const voiceStatus = document.getElementById('voiceStatus');
const sukiNotes = document.getElementById('sukiNotes');
const formPane = document.getElementById('formPane');
const itemForm = document.getElementById('phoneForm');
const formTitle = document.getElementById('formTitle');
const cancelBtn = document.getElementById('cancelBtn');
const searchInput = document.getElementById('search');
const categorySelect = document.getElementById('sort');
const sortOrder = document.getElementById('sortOrder');
const itemCategorySelect = document.getElementById('itemCategorySelect');
const viewSwitcher = document.getElementById('viewSwitcher');

/* Admin PIN Elements */
const pinPane = document.getElementById('pinPane');
const pinCancel = document.getElementById('pinCancel');
const pinInput = document.getElementById('adminPinInput');
const pinVerifyBtn = document.getElementById('pinVerifyBtn');

let items = [];
let sukiItems = [];
let editingId = null;
let isAdmin = sessionStorage.getItem('sarisari_admin') === 'true';
let isDarkMode = localStorage.getItem('sarisari_theme') === 'dark';
let currentView = localStorage.getItem('sarisari_view') || 'grid';
let currentSort = localStorage.getItem('sarisari_sort') || 'newest';

const ADMIN_PIN = '09222000';

function updateAdminUI() {
  if (isAdmin) {
    document.body.classList.add('is-admin');
    adminText.textContent = 'Logout';
    lockIcon.innerHTML = ICONS.unlock;
    addBtn.classList.remove('hidden');
    settingsBtn.classList.remove('hidden');
  } else {
    document.body.classList.remove('is-admin');
    adminText.textContent = 'Admin Login';
    lockIcon.innerHTML = ICONS.lock;
    addBtn.classList.add('hidden');
    settingsBtn.classList.add('hidden');
  }
}

function updateThemeUI() {
  const sunIcon = document.querySelector('.sun-icon');
  const moonIcon = document.querySelector('.moon-icon');
  
  if (isDarkMode) {
    document.documentElement.setAttribute('data-theme', 'dark');
    sunIcon.classList.add('hidden');
    moonIcon.classList.remove('hidden');
  } else {
    document.documentElement.setAttribute('data-theme', 'light');
    sunIcon.classList.remove('hidden');
    moonIcon.classList.add('hidden');
  }
}

function setSyncing(isSyncing) {
  const statusText = isSyncing ? 'Syncing...' : 'Connected & Synced';
  const color = isSyncing ? '#fbbf24' : '#10b981';

  syncStatusEl.textContent = statusText;
  syncStatusEl.parentElement.querySelector('.status-dot').style.background = color;

  const drawerSync = document.getElementById('syncStatusDrawer');
  if (drawerSync) drawerSync.textContent = statusText;
}

/* Render Items */
function render(){
  const q = (searchInput.value || '').trim().toLowerCase();
  let list = items.filter(i=>{
    if(!q) return true;
    return i.name.toLowerCase().includes(q) || 
           (i.category||'').toLowerCase().includes(q) || 
           (i.notes||'').toLowerCase().includes(q);
  });

  const selectedCategory = categorySelect.value;
  if(selectedCategory && selectedCategory !== 'all'){
    list = list.filter(i => (i.category || '').toLowerCase() === selectedCategory);
  }
  
  // Sorting logic: respect selected sort option
  switch (currentSort) {
    case 'az':
      list.sort((a,b) => (a.name || '').toLowerCase().localeCompare((b.name || '').toLowerCase()));
      break;
    case 'category':
      list.sort((a,b) => {
        const ca = (a.category || '').toLowerCase();
        const cb = (b.category || '').toLowerCase();
        const cmp = ca.localeCompare(cb);
        return cmp === 0 ? (a.name || '').toLowerCase().localeCompare((b.name || '').toLowerCase()) : cmp;
      });
      break;
    case 'price_asc':
      list.sort((a,b) => (Number(a.price) || 0) - (Number(b.price) || 0));
      break;
    case 'price_desc':
      list.sort((a,b) => (Number(b.price) || 0) - (Number(a.price) || 0));
      break;
    case 'newest':
    default:
      list.sort((a,b)=> (b.created || 0) - (a.created || 0));
  }

  itemsGridEl.innerHTML = '';
  itemsGridEl.className = `inventory-container view-${currentView}`;
  
  if(list.length === 0){
    itemsGridEl.classList.add('hidden');
    emptyEl.style.display = 'block';
    return;
  }

  itemsGridEl.classList.remove('hidden');
  emptyEl.style.display = 'none';

  if (currentView === 'table') {
    const tableWrapper = document.createElement('div');
    tableWrapper.className = 'inventory-table-wrapper';
    const table = document.createElement('table');
    table.className = 'inventory-table';
    table.innerHTML = `
      <thead>
        <tr>
          <th>Product</th>
          <th>Category</th>
          <th>Cost</th>
          <th>Sell</th>
          <th>Profit</th>
          <th>Unit</th>
          <th class="admin-only">Actions</th>
        </tr>
      </thead>
      <tbody></tbody>
    `;
    const tbody = table.querySelector('tbody');
    
    for(const it of list){
      const profit = Number(it.price) - Number(it.cost || 0);
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td><strong>${escapeHtml(it.name)}</strong></td>
        <td><span class="category-badge">${escapeHtml(it.category || 'General')}</span></td>
        <td>₱${Number(it.cost || 0).toFixed(2)}</td>
        <td><span class="table-price">₱${Number(it.price).toFixed(2)}</span></td>
        <td>₱${profit.toFixed(2)}</td>
        <td>
          <span class="table-stock">
            <span class="qty-pill">${it.qty} ${escapeHtml(it.unit || 'pcs')}</span>
          </span>
        </td>
        <td class="admin-only">
          <div style="display:flex;gap:4px">
            <button class="card-action edit icon-inline" data-edit="${it.id}" title="Edit">${ICONS.edit}</button>
            <button class="card-action delete icon-inline" data-delete="${it.id}" title="Delete">${ICONS.delete}</button>
          </div>
        </td>
      `;
      tbody.appendChild(tr);
    }
    tableWrapper.appendChild(table);
    itemsGridEl.appendChild(tableWrapper);
  } else {
    // Grid or List view with cost / sell / profit like the cigarette list screenshot
    for(const it of list){
      const card = document.createElement('div');
      const profit = Number(it.price) - Number(it.cost || 0);
      card.className = 'card';
      card.innerHTML = `
        <div class="card-content">
          <div class="card-header-row">
            <div>
              <div class="card-title">${escapeHtml(it.name)}</div>
            </div>
            <div class="card-qty">
              <span class="qty-pill">${it.qty} ${escapeHtml(it.unit || 'pcs')}</span>
            </div>
          </div>
          <div class="price-row">
            <div class="price-col">
              <span class="price-label">Cost</span>
              <span class="price-value">₱${Number(it.cost || 0).toFixed(2)}</span>
            </div>
            <div class="price-col">
              <span class="price-label">Sell</span>
              <span class="price-value">₱${Number(it.price).toFixed(2)}</span>
            </div>
            <div class="price-col">
              <span class="price-label">Profit</span>
              <span class="price-value profit">₱${profit.toFixed(2)}</span>
            </div>
          </div>
          <div class="card-meta-row">
            <span class="category-badge">${escapeHtml(it.category || 'General')}</span>
          </div>
        </div>
        <div class="card-footer admin-only">
          <button class="card-action edit icon-inline" data-edit="${it.id}" title="Edit">${ICONS.edit}</button>
          <button class="card-action delete icon-inline" data-delete="${it.id}" title="Delete">${ICONS.delete}</button>
        </div>
      `;
      itemsGridEl.appendChild(card);
    }
  }
}

/* Utilities */
function escapeHtml(s){ 
  if(!s) return '';
  return String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
}

/* UI Listeners */
themeToggle.addEventListener('click', () => {
  isDarkMode = !isDarkMode;
  localStorage.setItem('sarisari_theme', isDarkMode ? 'dark' : 'light');
  updateThemeUI();
});

adminBtn.addEventListener('click', () => {
  drawerOverlay.classList.add('hidden');
  if (isAdmin) {
    isAdmin = false;
    sessionStorage.removeItem('sarisari_admin');
    updateAdminUI();
    render();
  } else {
    pinPane.classList.remove('hidden');
    pinInput.value = '';
    pinInput.focus();
  }
});

menuToggle.addEventListener('click', () => {
  drawerOverlay.classList.remove('hidden');
});

closeDrawer.addEventListener('click', () => {
  drawerOverlay.classList.add('hidden');
});

drawerOverlay.addEventListener('click', (e) => {
  if (e.target === drawerOverlay) drawerOverlay.classList.add('hidden');
});

pinCancel.addEventListener('click', () => pinPane.classList.add('hidden'));

pinVerifyBtn.addEventListener('click', () => {
  const enteredPin = pinInput.value;
  const staffPins = room.roomState.staff_pins || {};
  const isStaff = Object.values(staffPins).some(s => s.pin === enteredPin);

  // Accept full 8-digit master PIN, or accept a 4-digit input that matches the last 4 digits of the master PIN.
  const masterMatch = enteredPin === ADMIN_PIN;
  const shortMatch = enteredPin.length === 4 && ADMIN_PIN.endsWith(enteredPin);
  if (masterMatch || shortMatch || isStaff) {
    isAdmin = true;
    sessionStorage.setItem('sarisari_admin', 'true');
    pinPane.classList.add('hidden');
    updateAdminUI();
    render();
  } else {
    alert('Incorrect PIN');
    pinInput.value = '';
  }
});

addBtn.addEventListener('click', () => {
  if (!isAdmin) return;
  drawerOverlay.classList.add('hidden');
  openForm();
});

settingsBtn.addEventListener('click', () => {
  if (!isAdmin) return;
  drawerOverlay.classList.add('hidden');
  settingsPane.classList.remove('hidden');
});

settingsClose.addEventListener('click', () => settingsPane.classList.add('hidden'));

// Tab Switching
document.querySelectorAll('.tab-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    const target = btn.dataset.tab;
    
    // Update buttons
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    
    // Update content
    document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
    document.getElementById(`${target}Tab`).classList.add('active');
  });
});

viewSwitcher.addEventListener('click', (e) => {
  const btn = e.target.closest('.view-btn');
  if (!btn) return;
  
  currentView = btn.dataset.view;
  localStorage.setItem('sarisari_view', currentView);
  
  // Update UI
  document.querySelectorAll('.view-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  
  render();
});

// Initialize active view button
document.querySelector(`.view-btn[data-view="${currentView}"]`)?.classList.add('active');

categoryForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const name = categoryForm.catName.value.trim();
  const tagline = categoryForm.catTagline.value.trim();
  if(!name) return;
  
  const id = genId();
  room.updateRoomState({
    categories: {
      [id]: { id, name, tagline }
    }
  });
  categoryForm.reset();
});

if(exportBtn) exportBtn.addEventListener('click', () => {
  drawerOverlay.classList.add('hidden');
  exportToWord();
});
cancelBtn.addEventListener('click', closeForm);
searchInput.addEventListener('input', () => render());
categorySelect.addEventListener('change', () => render());
if (sortOrder) {
  // Initialize select UI to saved value
  sortOrder.value = currentSort;
  sortOrder.addEventListener('change', (e) => {
    currentSort = e.target.value;
    localStorage.setItem('sarisari_sort', currentSort);
    render();
  });
}

itemsGridEl.addEventListener('click', (e)=>{
  const editId = e.target.getAttribute('data-edit');
  const delId = e.target.getAttribute('data-delete');
  
  if(editId) openForm(editId);
  if(delId) {
    const itm = items.find(x=>x.id===delId);
    if(itm && confirm(`Delete "${itm.name}"?`)) {
      setSyncing(true);
      itemsCollection.delete(delId).catch(err => {
        console.error('Failed to delete item record', err);
        setSyncing(false);
      });
    }
  }
});

/* Form Logic */
function openForm(id){
  editingId = id || null;
  formPane.classList.remove('hidden');
  document.body.style.overflow = 'hidden';
  itemForm.reset();
  
  if(editingId){
    const p = items.find(x=>x.id===editingId);
    if(!p) return;
    formTitle.textContent = 'Edit Product';
    itemForm.name.value = p.name;
    itemForm.category.value = p.category;
    itemForm.price.value = p.price;
    itemForm.qty.value = p.qty;
    itemForm.unit.value = p.unit || 'pcs';
  } else {
    formTitle.textContent = 'Add New Product';
    itemForm.qty.value = 1;
  }
  
  setTimeout(() => itemForm.name.focus(), 100);
}

function closeForm(){
  editingId = null;
  formPane.classList.add('hidden');
  itemForm.reset();
  document.body.style.overflow = '';
}

formPane.addEventListener('click', (e) => {
  if(e.target === formPane) closeForm();
});

document.getElementById('cancelBtnFallback').addEventListener('click', closeForm);

itemForm.addEventListener('submit', async (ev)=>{
  ev.preventDefault();
  const fd = new FormData(itemForm);
  const now = Date.now();

  const basePayload = {
    name: fd.get('name').trim(),
    category: fd.get('category').trim(),
    cost: parseFloat(fd.get('cost')) || 0,
    price: parseFloat(fd.get('price')) || 0,
    qty: parseInt(fd.get('qty'), 10) || 0,
    unit: fd.get('unit')
  };

  // Preserve existing created timestamp when editing
  const existing = editingId ? items.find(i => i.id === editingId) : null;
  const payload = {
    ...basePayload,
    created: existing?.created ?? now
  };

  try {
    setSyncing(true);
    if (editingId) {
      await itemsCollection.update(editingId, payload);
    } else {
      await itemsCollection.create(payload);
    }
  } catch (err) {
    console.error('Failed to save item record', err);
  } finally {
    setSyncing(false);
  }

  closeForm();
});

/* Export logic */
function exportToWord(){
  const header = `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
    body{font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; padding: 40px; color: #111827;}
    h1{color: #0f766e; border-bottom: 2px solid #0f766e; padding-bottom: 8px; margin-bottom: 8px;}
    h2{font-size: 0.9rem; font-weight: 500; color:#6b7280; margin:0 0 16px;}
    .meta{font-size:0.8rem;color:#6b7280;margin-bottom:8px;}
    .two-col-wrapper{width:100%; margin-top:12px;}
    .col-table{border-collapse:collapse;width:48%;margin-top:8px;font-size:0.85rem;}
    .col-left{float:left; margin-right:4%;}
    .col-right{float:left;}
    th,td{border:1px solid #e5e7eb;padding:6px 8px;text-align:left;}
    th{background:#f3f4f6;font-weight:700;font-size:0.75rem;text-transform:uppercase;}
    td{vertical-align:top;}
    .price{font-weight:700;color:#111827;text-align:right;}
    .no-col{width:10%;text-align:center;}
    .name-col{width:50%;}
    .unit-col{width:20%;}
    .footer{clear:both;margin-top:24px;font-size:0.75rem;color:#6b7280;font-style:italic;}
  </style></head><body>`;
  
  const footer = '</body></html>';
  
  let list = [...items];
  const q = (searchInput.value || '').trim().toLowerCase();
  if(q) {
    list = list.filter(i => 
      i.name.toLowerCase().includes(q) || 
      (i.category||'').toLowerCase().includes(q)
    );
  }
  const selectedCategory = categorySelect.value;
  if(selectedCategory && selectedCategory !== 'all'){
    list = list.filter(i => (i.category || '').toLowerCase() === selectedCategory);
  }
  list.sort((a,b) => {
    const na = (a.name || '').toLowerCase();
    const nb = (b.name || '').toLowerCase();
    return na.localeCompare(nb);
  });

  let content = `<h1>Sari-Sari Store Product Price List</h1>`;
  content += `<div class="meta">Generated on ${new Date().toLocaleDateString()} ${new Date().toLocaleTimeString()}</div>`;
  content += `<h2>Price list (${list.length} items)</h2>`;
  content += `<div class="two-col-wrapper">`;

  const mid = Math.ceil(list.length / 2);

  function buildColumnTable(slice, offset, extraClass){
    let html = `<table class="col-table ${extraClass}"><thead><tr>
      <th class="no-col">No.</th>
      <th class="name-col">Product Name</th>
      <th class="unit-col">Unit / Size</th>
      <th>Price (₱)</th>
    </tr></thead><tbody>`;
    slice.forEach((it, idx) => {
      const rowNo = offset + idx + 1;
      const unitDisplay = `${it.qty} ${it.unit || 'pcs'}`;
      html += `<tr>
        <td class="no-col">${rowNo}</td>
        <td class="name-col">${escapeHtml(it.name)}</td>
        <td class="unit-col">${escapeHtml(unitDisplay)}</td>
        <td class="price">₱${Number(it.price || 0).toFixed(2)}</td>
      </tr>`;
    });
    html += '</tbody></table>';
    return html;
  }

  const leftSlice = list.slice(0, mid);
  const rightSlice = list.slice(mid);

  content += buildColumnTable(leftSlice, 0, 'col-left');
  if (rightSlice.length > 0) {
    content += buildColumnTable(rightSlice, mid, 'col-right');
  }

  content += `</div>`;
  content += `<p class="footer">This document was automatically generated by the Sari-Sari Store Inventory Manager.</p>`;

  const html = header + content + footer;
  const blob = new Blob([html], { type: 'application/msword' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `sari-sari-price-list-${new Date().getTime()}.doc`;
  a.click();
  URL.revokeObjectURL(url);
}

/* Categories Utility */
/* Suki & Utang Logic */
let recognition;
if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  recognition = new SpeechRecognition();
  recognition.continuous = false;
  recognition.interimResults = false;
  recognition.lang = 'en-US'; // You can change this to 'fil-PH' for better Tagalog support

  recognition.onstart = () => {
    voiceBtn.classList.add('recording');
    voiceStatus.textContent = 'Listening... Speak now.';
  };

  recognition.onresult = (event) => {
    const transcript = event.results[0][0].transcript;
    sukiNotes.value += (sukiNotes.value ? ' ' : '') + transcript;
    voiceStatus.textContent = 'Transcribed: ' + transcript;
    setTimeout(() => voiceStatus.textContent = '', 3000);
  };

  recognition.onerror = (event) => {
    console.error('Speech recognition error', event.error);
    voiceStatus.textContent = 'Error: ' + event.error;
    voiceBtn.classList.remove('recording');
  };

  recognition.onend = () => {
    voiceBtn.classList.remove('recording');
  };
}

voiceBtn.addEventListener('click', () => {
  if (!recognition) {
    alert('Voice recognition not supported in this browser.');
    return;
  }
  try {
    recognition.start();
  } catch(e) {
    recognition.stop();
  }
});

sukiForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const name = sukiForm.sukiName.value.trim();
  const balance = parseFloat(sukiForm.sukiUtang.value) || 0;
  const notes = sukiForm.sukiNotes.value.trim();
  if(!name) return;

  try {
    setSyncing(true);
    await sukiCollection.create({
      name,
      balance,
      notes,
      last_updated: Date.now()
    });
    sukiForm.reset();
    voiceStatus.textContent = 'Suki registered!';
    setTimeout(() => voiceStatus.textContent = '', 3000);
  } catch (err) {
    console.error('Failed to create suki', err);
  } finally {
    setSyncing(false);
  }
});

function populateSuki() {
  sukiList.innerHTML = '';
  const sortedSuki = [...sukiItems].sort((a,b) => b.balance - a.balance);
  
  if (sortedSuki.length === 0) {
    sukiList.innerHTML = '<p style="text-align:center;padding:20px;color:var(--text-muted)">No suki registered yet.</p>';
    return;
  }

  sortedSuki.forEach(suki => {
    const item = document.createElement('div');
    item.className = 'settings-list-item';
    item.style.marginBottom = '8px';
    const hasBalance = suki.balance > 0;
    
    item.innerHTML = `
      <div class="cat-info">
        <span class="cat-name">${escapeHtml(suki.name)}</span>
        <span class="cat-tagline">${escapeHtml(suki.notes || 'No notes')}</span>
      </div>
      <div class="suki-actions">
        <span class="utang-badge ${hasBalance ? 'utang-positive' : 'utang-zero'}">
          ₱${Number(suki.balance).toFixed(2)}
        </span>
        <button class="btn-sm-circle adjust-utang icon-inline" data-id="${suki.id}" data-action="add" title="Add Utang">${ICONS.plus}</button>
        <button class="btn-sm-circle adjust-utang icon-inline" data-id="${suki.id}" data-action="sub" title="Subtract Utang">${ICONS.minus}</button>
        <button class="delete-cat-btn delete-suki icon-inline" data-id="${suki.id}">
          ${ICONS.delete}
        </button>
      </div>
    `;
    sukiList.appendChild(item);
  });
}

sukiList.addEventListener('click', async (e) => {
  const adjustBtn = e.target.closest('.adjust-utang');
  const delBtn = e.target.closest('.delete-suki');

  if (adjustBtn) {
    const id = adjustBtn.dataset.id;
    const action = adjustBtn.dataset.action;
    const amountStr = prompt(`Enter amount to ${action === 'add' ? 'add to' : 'deduct from'} utang:`);
    const amount = parseFloat(amountStr);
    
    if (!isNaN(amount) && amount > 0) {
      const suki = sukiItems.find(s => s.id === id);
      const newBalance = action === 'add' ? suki.balance + amount : Math.max(0, suki.balance - amount);
      setSyncing(true);
      await sukiCollection.update(id, { 
        balance: newBalance,
        last_updated: Date.now() 
      });
      setSyncing(false);
    }
  }

  if (delBtn) {
    const id = delBtn.dataset.id;
    const suki = sukiItems.find(s => s.id === id);
    if (confirm(`Remove "${suki.name}" from Suki Book?`)) {
      setSyncing(true);
      await sukiCollection.delete(id);
      setSyncing(false);
    }
  }
});

/* Staff PIN Logic */
staffForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const name = staffForm.staffName.value.trim();
  const pin = staffForm.staffPin.value.trim();
  // Validate presence
  if (!name) {
    alert('Please enter staff name.');
    return;
  }
  // Ensure pin is 4-8 digits
  const pinDigitsOnly = /^\d{4,8}$/.test(pin);
  if (!pinDigitsOnly) {
    alert('PIN must be numeric and between 4 and 8 digits.');
    return;
  }

  const id = genId();
  room.updateRoomState({
    staff_pins: {
      [id]: { id, name, pin }
    }
  });
  staffForm.reset();
});

function populateStaff() {
  const managedStaff = room.roomState.staff_pins || {};
  const staffArr = Object.values(managedStaff).sort((a,b) => a.name.localeCompare(b.name));
  
  staffList.innerHTML = '';
  staffArr.forEach(staff => {
    const item = document.createElement('div');
    item.className = 'settings-list-item';
    item.style.marginTop = '8px';
    item.innerHTML = `
      <div class="cat-info">
        <span class="cat-name">${escapeHtml(staff.name)}</span>
        <span class="cat-tagline">PIN: ${escapeHtml(staff.pin)}</span>
      </div>
      <button class="delete-staff-btn" data-staff-id="${staff.id}">
        <svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/></svg>
      </button>
    `;
    staffList.appendChild(item);
  });
}

staffList.addEventListener('click', (e) => {
  const btn = e.target.closest('.delete-staff-btn');
  if(!btn) return;
  const id = btn.dataset.staffId;
  const staff = room.roomState.staff_pins[id];
  if(confirm(`Remove PIN access for "${staff.name}"?`)) {
    room.updateRoomState({
      staff_pins: {
        [id]: null
      }
    });
  }
});

function populateCategories(){
  const curFilter = categorySelect.value;
  const curItemCat = itemCategorySelect.value;
  
  const managedCats = room.roomState.categories || {};
  const managedCatsList = Object.values(managedCats).sort((a,b) => a.name.localeCompare(b.name));
  
  // Also collect dynamic ones from items that might not be in managed list
  const itemCats = Array.from(new Set(items.map(i => (i.category || '').trim()).filter(Boolean)));
  // Merge managed categories with item-derived categories so settings shows both
  const managedNames = managedCatsList.map(c => c.name.toLowerCase());
  const mergedCats = [...managedCatsList];
  itemCats.forEach(name => {
    if (!managedNames.includes(name.toLowerCase())) {
      mergedCats.push({ id: null, name });
    }
  });
  const allCatNames = Array.from(new Set(mergedCats.map(c => c.name))).sort();
  
  // Update Filter Dropdown
  categorySelect.innerHTML = '<option value="all">All Categories</option>';
  allCatNames.forEach(c => {
    const opt = document.createElement('option');
    opt.value = c.toLowerCase();
    opt.textContent = c;
    categorySelect.appendChild(opt);
  });
  
  if(Array.from(categorySelect.options).some(o => o.value === curFilter)) {
    categorySelect.value = curFilter;
  }
  
  // Update Add Product Form Dropdown
  itemCategorySelect.innerHTML = '<option value="" disabled selected>Select a category</option>';
  allCatNames.forEach(c => {
    const opt = document.createElement('option');
    opt.value = c;
    opt.textContent = c;
    itemCategorySelect.appendChild(opt);
  });

  if(curItemCat && Array.from(itemCategorySelect.options).some(o => o.value === curItemCat)) {
    itemCategorySelect.value = curItemCat;
  }

  // Render the list in settings
  categoriesList.innerHTML = '';
  // Use mergedCats for rendering so both managed and dynamic categories appear
  mergedCats
    .sort((a,b) => a.name.localeCompare(b.name))
    .forEach(cat => {
      const itemCount = items.filter(i => (i.category || '').toLowerCase() === cat.name.toLowerCase()).length;
      const item = document.createElement('div');
      item.className = 'settings-list-item';
      // If category is dynamic (no id) we won't show a delete button that attempts to remove roomState entry
      // Show delete button for managed categories (with id) and allow deleting suggestion for dynamic categories (by name)
      let deleteBtnHtml = '';
      if (cat.id) {
        deleteBtnHtml = `<button class="delete-cat-btn" data-cat-id="${cat.id}">
          <svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/></svg>
        </button>`;
      } else {
        // allow deleting a dynamic category suggestion by name (will find matching roomState entry and remove it)
        deleteBtnHtml = `<button class="delete-cat-btn" data-cat-name="${escapeHtml(cat.name)}">
          <svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/></svg>
        </button>`;
      }
      item.innerHTML = `
        <div class="cat-info">
          <span class="cat-name">${escapeHtml(cat.name)} <span class="cat-count">(${itemCount} items)</span></span>
          ${cat.tagline ? `<span class="cat-tagline">${escapeHtml(cat.tagline)}</span>` : ''}
        </div>
        ${deleteBtnHtml}
      `;
      categoriesList.appendChild(item);
    });
}

categoriesList.addEventListener('click', (e) => {
  const btn = e.target.closest('.delete-cat-btn');
  if(!btn) return;

  const catId = btn.dataset.catId;
  const catName = btn.dataset.catName;

  // If we have a managed category id, remove it directly.
  if (catId) {
    const cat = room.roomState.categories?.[catId];
    if (!cat) return;
    if (confirm(`Delete category "${cat.name}"? Items will remain but category suggestion will be removed.`)) {
      room.updateRoomState({
        categories: {
          [catId]: null
        }
      });
    }
    return;
  }

  // Otherwise attempt to find a roomState entry that matches the category name and remove it.
  if (catName) {
    const managed = room.roomState.categories || {};
    const entry = Object.values(managed).find(c => c && c.name && c.name.toLowerCase() === catName.toLowerCase());
    if (entry && entry.id) {
      if (confirm(`Delete category "${entry.name}"? Items will remain but category suggestion will be removed.`)) {
        room.updateRoomState({
          categories: {
            [entry.id]: null
          }
        });
      }
    } else {
      // If there's no matching managed entry, inform user (nothing to remove from room state)
      alert(`No managed category entry found for "${catName}".`);
    }
  }
});

/* ROOM INITIALIZATION (The "Database Sync") */
async function init() {
  // 1. Hardened connection start
  try {
    await room.initialize();
    console.log('WebsimSocket initialized successfully');
  } catch (err) {
    console.error('Failed to initialize WebsimSocket:', err);
    loadingEl.innerHTML = `<p style="color:var(--danger)">Connection Error. Please refresh.</p>`;
    return;
  }
  
  loadingEl.classList.add('hidden');
  updateAdminUI();
  updateThemeUI();

  // 2. Subscribe to persistent inventory records (authoritative source of items)
  itemsCollection.subscribe((records) => {
    // records are newest-first; we'll just store as-is and rely on render() sort
    items = records.map(r => ({
      ...r,
      // Ensure we always have a numeric created field for sorting
      created: typeof r.created === 'number'
        ? r.created
        : (r.created_at ? Date.parse(r.created_at) : 0)
    }));
    populateCategories();
    render();
    setSyncing(false);
  });

  // 3. Subscribe to Suki records
  sukiCollection.subscribe((records) => {
    sukiItems = records;
    populateSuki();
    populateCategories(); // Update item counts in category list if needed
  });

  // 4. Subscribe to room-wide state for categories & staff PINs only
  room.subscribeRoomState((state) => {
    // categories and staff_pins stay in roomState
    populateCategories();
    populateStaff();
  });
}

// Start app
init().catch(console.error);