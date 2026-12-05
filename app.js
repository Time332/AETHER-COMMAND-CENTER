const STORAGE_KEY = 'aether_command_center_state_v2';

const DEFAULT_LOCATIONS = [
  { id: 'brackenfell', name: 'Brackenfell, Cape Town', lat: -33.88, lon: 18.70 },
  { id: 'cape-town-cbd', name: 'Cape Town CBD', lat: -33.9258, lon: 18.4232 },
  { id: 'johannesburg', name: 'Johannesburg, GP', lat: -26.2041, lon: 28.0473 }
];

const DEFAULT_STATE = {
  userName: 'Mzamo',
  activeView: 'all',
  savedLocations: JSON.parse(JSON.stringify(DEFAULT_LOCATIONS)),
  activeLocationId: 'brackenfell',
  activities: [
    { id: 1, title: 'Morning Routine & Walk', tag: 'Health', status: 'done' },
    { id: 2, title: 'ArtVault UI Sprint', tag: 'Workspace', status: 'active' },
    { id: 3, title: 'Evening Strength Session', tag: 'Fitness', status: 'upcoming' }
  ],
  connections: [[1, 2], [2, 3]],
  calEvents: {
    5: 'Dec 5: Personal Command Center Build & Geolocation Weather',
    8: 'Dec 8: ArtVault Studios Prototype Review',
    15: 'Dec 15: Cape Town Coastal Trail Run',
    25: 'Dec 25: Family Lunch with Mum & Olu'
  },
  selectedDay: 5,
  tasks: [
    { text: 'Review ArtVault Studios image upload flow', done: false },
    { text: 'Deploy multi-file bundle to Netlify', done: false },
    { text: 'Sync dashboard assets to Google Drive', done: true }
  ],
  reminders: [
    { text: 'Call Mum on WhatsApp', time: '22:00' },
    { text: 'Drink 500ml water before sleep', time: '22:30' }
  ],
  steps: 7420,
  water: 1750,
  playerMode: 'spotify',
  trackIdx: 0,
  tvOn: true,
  tvApp: 'YouTube 4K',
  tvNow: 'UI Design Systems & AI Prototyping 2026',
  msgs: [
    { platform: 'WhatsApp', sender: 'Mum', text: 'Are you coming over for Sunday lunch tomorrow?' },
    { platform: 'Discord', sender: 'Hermes Bot', text: 'Build check passed for ArtVault Studios UI.' },
    { platform: 'Gmail', sender: 'Netlify', text: 'mzamo-buildshiftza.netlify.app deployment active.' }
  ]
};

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return JSON.parse(JSON.stringify(DEFAULT_STATE));
    const parsed = JSON.parse(raw);
    const merged = Object.assign(JSON.parse(JSON.stringify(DEFAULT_STATE)), parsed);
    if (!Array.isArray(merged.savedLocations) || merged.savedLocations.length === 0) {
      merged.savedLocations = JSON.parse(JSON.stringify(DEFAULT_LOCATIONS));
    }
    return merged;
  } catch (e) {
    return JSON.parse(JSON.stringify(DEFAULT_STATE));
  }
}

let state = loadState();
let saveTimer = null;

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    const badge = document.getElementById('saveIndicator');
    badge.textContent = 'Saved ✓';
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => { badge.textContent = 'Auto-Saved'; }, 1400);
  } catch (e) {
    document.getElementById('saveIndicator').textContent = 'Save Error';
  }
}

function exportState() {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `aether-command-center-backup-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

function importState(event) {
  const file = event.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (e) => {
    try {
      const imported = JSON.parse(e.target.result);
      state = Object.assign(JSON.parse(JSON.stringify(DEFAULT_STATE)), imported);
      saveState();
      renderAll();
      fetchLiveWeather();
      alert('Dashboard state restored from JSON backup.');
    } catch (err) {
      alert('Invalid JSON backup file.');
    }
    event.target.value = '';
  };
  reader.readAsText(file);
}

function resetDefaults() {
  if (!confirm('Reset all dashboard tasks, locations, activities, health logs, and messages to defaults?')) return;
  localStorage.removeItem(STORAGE_KEY);
  state = JSON.parse(JSON.stringify(DEFAULT_STATE));
  saveState();
  renderAll();
  fetchLiveWeather();
}

// Workspace View Switcher + Mobile Bottom Nav Sync
function switchView(viewName) {
  state.activeView = viewName;
  saveState();
  applyActiveView();
}

function applyActiveView() {
  const view = state.activeView || 'all';
  document.querySelectorAll('.view-tab, .mob-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.view === view);
  });
  document.querySelectorAll('#dashboardGrid .card').forEach(card => {
    const matches = view === 'all' || card.dataset.group === view;
    card.classList.toggle('hidden-by-view', !matches);
  });
}

function toggleCardCollapse(btn) {
  const card = btn.closest('.card');
  if (card) card.classList.toggle('collapsed');
}

// Weather Locations Management + Browser Geolocation + Open-Meteo Geocoding
function getActiveLocation() {
  return state.savedLocations.find(l => l.id === state.activeLocationId) || state.savedLocations[0];
}

function renderLocationControls() {
  const sel = document.getElementById('locationSelect');
  sel.innerHTML = '';
  state.savedLocations.forEach(loc => {
    const opt = document.createElement('option');
    opt.value = loc.id;
    opt.textContent = loc.name;
    opt.selected = loc.id === state.activeLocationId;
    sel.appendChild(opt);
  });

  const active = getActiveLocation();
  if (active) {
    document.getElementById('headerLocationLabel').textContent = active.name;
  }

  const savedList = document.getElementById('savedLocationsList');
  if (savedList) {
    savedList.innerHTML = '';
    state.savedLocations.forEach(loc => {
      const row = document.createElement('div');
      row.className = 'list-item';
      const isCurrent = loc.id === state.activeLocationId;
      row.innerHTML = `
        <div style="cursor:pointer; flex:1;" onclick="selectSavedLocation('${loc.id}'); closeLocationModal();">
          <strong>${loc.name}</strong> ${isCurrent ? '<span class="badge">Active</span>' : ''}
          <div class="muted-sm">${loc.lat.toFixed(2)}, ${loc.lon.toFixed(2)}</div>
        </div>
        ${state.savedLocations.length > 1 ? `<button class="btn" onclick="deleteSavedLocation('${loc.id}')">✕</button>` : ''}
      `;
      savedList.appendChild(row);
    });
  }
}

function selectSavedLocation(id) {
  state.activeLocationId = id;
  saveState();
  renderLocationControls();
  fetchLiveWeather();
}

function deleteSavedLocation(id) {
  if (state.savedLocations.length <= 1) return;
  state.savedLocations = state.savedLocations.filter(l => l.id !== id);
  if (state.activeLocationId === id) {
    state.activeLocationId = state.savedLocations[0].id;
  }
  saveState();
  renderLocationControls();
  fetchLiveWeather();
}

function addOrSelectLocation(locObj) {
  const existing = state.savedLocations.find(
    l => Math.abs(l.lat - locObj.lat) < 0.02 && Math.abs(l.lon - locObj.lon) < 0.02
  );
  if (existing) {
    existing.name = locObj.name;
    state.activeLocationId = existing.id;
  } else {
    state.savedLocations.unshift(locObj);
    state.activeLocationId = locObj.id;
  }
  saveState();
  renderLocationControls();
  fetchLiveWeather();
}

function openLocationModal() {
  document.getElementById('locSearchResults').innerHTML = '';
  document.getElementById('locSearchInput').value = '';
  renderLocationControls();
  document.getElementById('locationModal').hidden = false;
  document.getElementById('locSearchInput').focus();
}

function closeLocationModal() {
  document.getElementById('locationModal').hidden = true;
}

async function searchLocations() {
  const query = document.getElementById('locSearchInput').value.trim();
  const resultsEl = document.getElementById('locSearchResults');
  if (!query) return;
  resultsEl.innerHTML = '<div class="muted-sm">Searching locations...</div>';
  try {
    const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=5&language=en&format=json`;
    const res = await fetch(url);
    if (!res.ok) throw new Error('Geocoding unavailable');
    const data = await res.json();
    resultsEl.innerHTML = '';
    if (!data.results || data.results.length === 0) {
      resultsEl.innerHTML = '<div class="muted-sm">No matching locations found.</div>';
      return;
    }
    data.results.forEach(item => {
      const label = [item.name, item.admin1, item.country].filter(Boolean).join(', ');
      const row = document.createElement('div');
      row.className = 'list-item';
      row.innerHTML = `
        <div>
          <strong>${label}</strong>
          <div class="muted-sm">Lat ${item.latitude.toFixed(2)}, Lon ${item.longitude.toFixed(2)}</div>
        </div>
        <button class="btn btn-primary">Select</button>
      `;
      row.querySelector('button').onclick = () => {
        addOrSelectLocation({
          id: 'loc-' + Date.now(),
          name: item.name + (item.admin1 ? `, ${item.admin1}` : ''),
          lat: item.latitude,
          lon: item.longitude
        });
        closeLocationModal();
      };
      resultsEl.appendChild(row);
    });
  } catch (err) {
    resultsEl.innerHTML = '<div class="muted-sm">Could not reach location search API. Check internet connection.</div>';
  }
}

function useCurrentGpsLocation(fromModal = false) {
  const subEl = document.getElementById('weatherSub');
  if (!navigator.geolocation) {
    alert('Geolocation is not supported by this browser.');
    return;
  }
  subEl.textContent = 'Requesting device GPS location...';
  navigator.geolocation.getCurrentPosition(
    async (pos) => {
      const lat = pos.coords.latitude;
      const lon = pos.coords.longitude;
      let placeName = `Current Location (${lat.toFixed(2)}, ${lon.toFixed(2)})`;
      try {
        const revUrl = `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=en`;
        const revRes = await fetch(revUrl);
        if (revRes.ok) {
          const revData = await revRes.json();
          const area = revData.locality || revData.city;
          const city = revData.city && revData.city !== area ? revData.city : revData.principalSubdivision;
          if (area) placeName = city ? `${area}, ${city}` : area;
        }
      } catch (e) {}

      addOrSelectLocation({
        id: 'gps-current',
        name: `📍 ${placeName}`,
        lat,
        lon
      });
      if (fromModal) closeLocationModal();
    },
    (err) => {
      subEl.textContent = 'Location permission denied • Using saved location';
      alert('Unable to access device location. Please allow location permissions in your browser or search manually.');
    },
    { enableHighAccuracy: false, timeout: 8000 }
  );
}

// Live Weather API (Open-Meteo)
const WMO_CODES = {
  0: 'Clear', 1: 'Mainly Clear', 2: 'Partly Cloudy', 3: 'Overcast',
  45: 'Fog', 48: 'Rime Fog', 51: 'Light Drizzle', 53: 'Drizzle',
  61: 'Light Rain', 63: 'Moderate Rain', 65: 'Heavy Rain',
  80: 'Rain Showers', 95: 'Thunderstorm'
};

function degToCompass(num) {
  const val = Math.floor((num / 22.5) + 0.5);
  const arr = ['N','NNE','NE','ENE','E','ESE','SE','SSE','S','SSW','SW','WSW','W','WNW','NW','NNW'];
  return arr[(val % 16)];
}

async function fetchLiveWeather() {
  const mainEl = document.getElementById('weatherMain');
  const subEl = document.getElementById('weatherSub');
  const loc = getActiveLocation();
  if (!loc) return;
  try {
    subEl.textContent = `Syncing ${loc.name}...`;
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${loc.lat}&longitude=${loc.lon}&current=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m,wind_direction_10m&wind_speed_unit=mph&timezone=auto`;
    const res = await fetch(url);
    if (!res.ok) throw new Error('Weather API unavailable');
    const data = await res.json();
    const cur = data.current;
    const temp = Math.round(cur.temperature_2m);
    const cond = WMO_CODES[cur.weather_code] || 'Clear';
    const hum = cur.relative_humidity_2m;
    const wind = Math.round(cur.wind_speed_10m);
    const dir = degToCompass(cur.wind_direction_10m);
    mainEl.textContent = `${temp}°C • ${cond}`;
    subEl.textContent = `${loc.name} • Humidity ${hum}% • Wind ${wind} mph ${dir}`;
  } catch (err) {
    mainEl.textContent = '17°C • Clear';
    subEl.textContent = `${loc.name} • Humidity 59% • Wind 10 mph S (Cached)`;
  }
}

// Live News Feed
let currentNewsCat = 'All';
let newsItems = [
  {
    cat: 'Tech & AI',
    title: 'South Africa announces R200M National AI Investment Fund to boost local startups',
    source: 'MyBroadband',
    time: 'Dec 2026',
    url: 'https://mybroadband.co.za'
  },
  {
    cat: 'Tech & AI',
    title: 'FSCA, PA & SARB invite stakeholder input on AI governance in SA financial sector',
    source: 'TechAfrica News',
    time: 'Dec 2026',
    url: 'https://techafricanews.com'
  },
  {
    cat: 'South Africa',
    title: 'SARS accelerates responsible AI rollout to streamline public digital services',
    source: 'Engineering News',
    time: 'Dec 2026',
    url: 'https://www.engineeringnews.co.za'
  },
  {
    cat: 'South Africa',
    title: '800 traffic officers deployed nationwide ahead of peak December holiday travel',
    source: 'MyBroadband',
    time: 'Today',
    url: 'https://mybroadband.co.za'
  }
];

async function fetchLiveNews() {
  const btn = document.getElementById('refreshNewsBtn');
  btn.textContent = 'Syncing...';
  try {
    const feeds = [
      { cat: 'Tech & AI', url: 'https://api.rss2json.com/v1/api.json?rss_url=https://mybroadband.co.za/news/feed' },
      { cat: 'South Africa', url: 'https://api.rss2json.com/v1/api.json?rss_url=https://www.news24.com/news24/rss' }
    ];
    const fetched = [];
    for (const f of feeds) {
      try {
        const res = await fetch(f.url);
        if (!res.ok) continue;
        const json = await res.json();
        if (json && Array.isArray(json.items)) {
          json.items.slice(0, 3).forEach(item => {
            fetched.push({
              cat: f.cat,
              title: item.title,
              source: json.feed && json.feed.title ? json.feed.title.split(' ')[0] : f.cat,
              time: item.pubDate ? item.pubDate.slice(5, 16) : 'Live',
              url: item.link || '#'
            });
          });
        }
      } catch (inner) {}
    }
    if (fetched.length > 0) newsItems = fetched;
  } finally {
    btn.textContent = 'Refresh Live Feed';
    renderNews(currentNewsCat);
  }
}

function filterNews(cat, btn) {
  currentNewsCat = cat;
  btn.parentElement.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
  btn.classList.add('active');
  renderNews(cat);
}

function renderNews(cat = 'All') {
  const grid = document.getElementById('newsGrid');
  grid.innerHTML = '';
  newsItems.filter(n => cat === 'All' || n.cat === cat).forEach(n => {
    const div = document.createElement('div');
    div.className = 'node';
    div.innerHTML = `<div>
        <div class="node-tag">${n.cat} • ${n.source} • ${n.time}</div>
        <div class="node-name">${n.title}</div>
      </div>
      <a class="node-link" href="${n.url}" target="_blank" rel="noopener noreferrer">Read headline ↗</a>`;
    grid.appendChild(div);
  });
}

// Clock
function updateClock() {
  const now = new Date();
  document.getElementById('liveTime').textContent = now.toLocaleTimeString('en-ZA', { hour12: false });
  document.getElementById('liveDate').textContent = now.toLocaleDateString('en-ZA', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
  });
}
setInterval(updateClock, 1000);
updateClock();

function editName() {
  const next = prompt('Enter display name:', state.userName);
  if (next && next.trim()) {
    state.userName = next.trim();
    document.getElementById('userName').textContent = state.userName;
    saveState();
  }
}

// Created Activities + Connect & Organize
let connectMode = false;
let selectedNodeId = null;

function toggleConnectMode() {
  connectMode = !connectMode;
  selectedNodeId = null;
  document.getElementById('connectToggle').textContent = `Connect: ${connectMode ? 'ON (Pick 2)' : 'OFF'}`;
  renderActivities();
}

function handleNodeClick(id) {
  if (connectMode) {
    if (selectedNodeId === null) {
      selectedNodeId = id;
    } else if (selectedNodeId !== id) {
      const exists = state.connections.findIndex(c => (c[0] === selectedNodeId && c[1] === id) || (c[0] === id && c[1] === selectedNodeId));
      if (exists >= 0) state.connections.splice(exists, 1);
      else state.connections.push([selectedNodeId, id]);
      selectedNodeId = null;
      saveState();
    }
  } else {
    const act = state.activities.find(a => a.id === id);
    if (act) {
      act.status = act.status === 'upcoming' ? 'active' : act.status === 'active' ? 'done' : 'upcoming';
      saveState();
    }
  }
  renderActivities();
}

function addActivityPrompt() {
  const title = prompt('New activity name:');
  if (!title || !title.trim()) return;
  const tag = prompt('Category (Workspace, Health, Personal):', 'Workspace') || 'General';
  const newId = Date.now();
  if (state.activities.length) state.connections.push([state.activities[state.activities.length - 1].id, newId]);
  state.activities.push({ id: newId, title: title.trim(), tag: tag.trim(), status: 'upcoming' });
  saveState();
  renderActivities();
}

function removeActivity(e, id) {
  e.stopPropagation();
  state.activities = state.activities.filter(a => a.id !== id);
  state.connections = state.connections.filter(([from, to]) => from !== id && to !== id);
  saveState();
  renderActivities();
}

function renderActivities() {
  const wrap = document.getElementById('activityNodes');
  wrap.innerHTML = '';
  state.activities.forEach(a => {
    const div = document.createElement('div');
    div.className = `node ${a.status} ${selectedNodeId === a.id ? 'selected' : ''}`;
    div.onclick = () => handleNodeClick(a.id);
    div.innerHTML = `<div class="row space-between">
        <div class="node-tag">${a.tag} • ${a.status.toUpperCase()}</div>
        <button class="btn" style="padding:2px 7px; min-height:24px; font-size:0.7rem;" onclick="removeActivity(event, ${a.id})">✕</button>
      </div>
      <div class="node-name">${a.title}</div>
      <div style="font-size:0.72rem; color:var(--muted);">${connectMode ? 'Tap to link/unlink' : 'Tap to cycle status'}</div>`;
    wrap.appendChild(div);
  });
  const doneCount = state.activities.filter(a => a.status === 'done').length;
  const pct = state.activities.length ? Math.round((doneCount / state.activities.length) * 100) : 0;
  document.getElementById('activityProgress').style.width = pct + '%';
  document.getElementById('progressLabel').textContent = `Overall Progress: ${pct}% (${doneCount} of ${state.activities.length} completed)`;
  const linkNames = state.connections.map(([from, to]) => {
    const a = state.activities.find(x => x.id === from);
    const b = state.activities.find(x => x.id === to);
    return a && b ? `${a.title} → ${b.title}` : null;
  }).filter(Boolean);
  document.getElementById('connectionsSummary').textContent = linkNames.length ? 'Links: ' + linkNames.join(' | ') : 'No active links';
}

// Calendar
function editCalendarNote() {
  const current = state.calEvents[state.selectedDay] || '';
  const next = prompt(`Event note for December ${state.selectedDay}:`, current);
  if (next !== null) {
    if (next.trim()) state.calEvents[state.selectedDay] = next.trim();
    else delete state.calEvents[state.selectedDay];
    saveState();
    renderCalendar();
  }
}

function renderCalendar() {
  const grid = document.getElementById('calendarGrid');
  grid.innerHTML = ['M','T','W','T','F','S','S'].map(d => `<div class="cal-day-hdr">${d}</div>`).join('');
  grid.innerHTML += `<div></div>`;
  for (let d = 1; d <= 31; d++) {
    const cell = document.createElement('div');
    const hasEv = Boolean(state.calEvents[d]);
    cell.className = `cal-cell ${d === 5 ? 'today' : ''} ${d === state.selectedDay ? 'selected' : ''} ${hasEv ? 'has-event' : ''}`;
    cell.textContent = d;
    cell.onclick = () => {
      state.selectedDay = d;
      saveState();
      renderCalendar();
    };
    grid.appendChild(cell);
  }
  document.getElementById('calEventDetail').textContent = state.calEvents[state.selectedDay] || `Dec ${state.selectedDay}: No scheduled events`;
}

// Daily Tasks
function renderTasks() {
  const list = document.getElementById('taskList');
  list.innerHTML = '';
  state.tasks.forEach((t, i) => {
    const item = document.createElement('div');
    item.className = `list-item ${t.done ? 'checked' : ''}`;
    item.innerHTML = `<label class="row" style="cursor:pointer;"><input type="checkbox" ${t.done ? 'checked' : ''} onchange="toggleTask(${i})" /><span>${t.text}</span></label>
      <button class="btn" onclick="removeTask(${i})">✕</button>`;
    list.appendChild(item);
  });
  document.getElementById('taskCount').textContent = `${state.tasks.filter(t => !t.done).length} Open`;
}
function addTask() {
  const inp = document.getElementById('newTaskInput');
  if (!inp.value.trim()) return;
  state.tasks.unshift({ text: inp.value.trim(), done: false });
  inp.value = '';
  saveState();
  renderTasks();
}
function toggleTask(i) { state.tasks[i].done = !state.tasks[i].done; saveState(); renderTasks(); }
function removeTask(i) { state.tasks.splice(i, 1); saveState(); renderTasks(); }

// Reminders
function renderReminders() {
  const list = document.getElementById('reminderList');
  list.innerHTML = '';
  state.reminders.forEach((r, i) => {
    const item = document.createElement('div');
    item.className = 'list-item';
    item.innerHTML = `<span>${r.text}</span><div class="row"><span class="badge mono">${r.time}</span><button class="btn" onclick="removeReminder(${i})">✕</button></div>`;
    list.appendChild(item);
  });
}
function addReminder() {
  const txt = document.getElementById('newRemText');
  const tm = document.getElementById('newRemTime');
  if (!txt.value.trim()) return;
  state.reminders.push({ text: txt.value.trim(), time: tm.value || '22:00' });
  txt.value = '';
  saveState();
  renderReminders();
}
function removeReminder(i) { state.reminders.splice(i, 1); saveState(); renderReminders(); }

// Samsung Health
function renderHealth() {
  document.getElementById('stepsVal').textContent = state.steps.toLocaleString();
  document.getElementById('waterVal').textContent = state.water.toLocaleString() + ' ml';
}
function logSteps() { state.steps += 500; saveState(); renderHealth(); }
function addWater() { state.water += 250; saveState(); renderHealth(); }

// Music Player
const tracks = [
  { title: 'Mayday (Late Night Mix)', artist: 'R&B Essentials' },
  { title: 'Cape Town Rain & Synth', artist: 'Ambient Focus' },
  { title: 'Midnight Drive N1', artist: 'Soulful Sessions' }
];
let playing = false;
function switchPlayer(mode) {
  state.playerMode = mode;
  saveState();
  renderPlayer();
}
function renderPlayer() {
  const mode = state.playerMode;
  document.getElementById('tabSpotify').classList.toggle('active', mode === 'spotify');
  document.getElementById('tabSamsung').classList.toggle('active', mode === 'samsung');
  const box = document.getElementById('playerBox');
  box.classList.toggle('samsung', mode === 'samsung');
  document.getElementById('playerSource').textContent = mode === 'spotify' ? 'SPOTIFY CONNECT • R&B CHILL' : 'SAMSUNG MUSIC • LOCAL FLAC';
  document.getElementById('playerSource').style.color = mode === 'spotify' ? 'var(--emerald)' : 'var(--samsung)';
  document.getElementById('trackTitle').textContent = tracks[state.trackIdx].title;
  document.getElementById('trackArtist').textContent = tracks[state.trackIdx].artist;
}
function togglePlay() {
  playing = !playing;
  document.getElementById('playBtn').textContent = playing ? 'Pause' : 'Play';
}
function nextTrack() { state.trackIdx = (state.trackIdx + 1) % tracks.length; saveState(); renderPlayer(); }
function prevTrack() { state.trackIdx = (state.trackIdx - 1 + tracks.length) % tracks.length; saveState(); renderPlayer(); }

// Smart TV
function toggleTvPower() {
  state.tvOn = !state.tvOn;
  saveState();
  renderTv();
}
function setTvApp(app, show) {
  state.tvApp = app;
  state.tvNow = show;
  saveState();
  renderTv();
}
function renderTv() {
  document.getElementById('tvPowerBtn').textContent = `Power: ${state.tvOn ? 'ON' : 'OFF'}`;
  document.getElementById('tvNow').style.opacity = state.tvOn ? '1' : '0.35';
  document.getElementById('tvAppBadge').textContent = state.tvApp;
  document.getElementById('tvNow').textContent = state.tvNow;
  document.getElementById('tvYt').classList.toggle('active', state.tvApp.includes('YouTube'));
  document.getElementById('tvNf').classList.toggle('active', state.tvApp.includes('Netflix'));
}
function tvAction(cmd) {
  document.getElementById('tvStatus').textContent = `Sent: ${cmd}`;
}

// Messages
let currentMsgFilter = 'All';
function filterMsgs(filter, btn) {
  currentMsgFilter = filter;
  btn.parentElement.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
  btn.classList.add('active');
  renderMsgs();
}
function renderMsgs() {
  const list = document.getElementById('msgList');
  list.innerHTML = '';
  state.msgs.filter(m => currentMsgFilter === 'All' || m.platform === currentMsgFilter).forEach(m => {
    const div = document.createElement('div');
    div.className = 'list-item';
    div.innerHTML = `<div><strong>${m.sender}</strong> <span class="badge">${m.platform}</span><div style="color:var(--muted); margin-top:2px;">${m.text}</div></div>`;
    list.appendChild(div);
  });
}
function sendQuickReply() {
  const inp = document.getElementById('quickReplyInput');
  if (!inp.value.trim()) return;
  state.msgs.unshift({
    platform: currentMsgFilter === 'All' ? 'WhatsApp' : currentMsgFilter,
    sender: `You (${state.userName})`,
    text: inp.value.trim()
  });
  inp.value = '';
  saveState();
  renderMsgs();
}

function renderAll() {
  document.getElementById('userName').textContent = state.userName;
  renderLocationControls();
  applyActiveView();
  renderActivities();
  renderCalendar();
  renderTasks();
  renderReminders();
  renderHealth();
  renderPlayer();
  renderTv();
  renderMsgs();
  renderNews(currentNewsCat);
}

renderAll();
fetchLiveWeather();
fetchLiveNews();
