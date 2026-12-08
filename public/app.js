const socket = io();
const $ = id => document.getElementById(id);
const port = $('exhibit-viewport'), overlay = $('pin-overlay'), img = $('artefact-img'), select = $('exhibit-select');

let me = { name: '', colour: '#2563eb', room: '' };
let mode = 'STDP', current = 'samian', echoes = [], peers = [], pending = null, selectedEcho = null;
let pins = {}, cursors = {};
const unlocked = new Set();

const MODES = {
    STDP: {
        btn: 'btn-stdp',
        text: 'Click the artefact to drop a <strong>spotlight pin</strong>. Your partner sees it live, and sees where you are pointing as you move.',
        desc: '<strong>Same Time, Different Place</strong> A remote friend and an in-gallery visitor co-inspect details with live pins and pointers.'
    },
    DTSP: {
        btn: 'btn-dtsp',
        text: 'At the display case, click the artefact to leave an <strong>Echo note</strong> for later visitors.',
        desc: '<strong>Different Time, Same Place</strong> Notes are pinned to parts of an artefact and can only be read or left when you are at that display case.'
    },
    STSP: {
        btn: 'btn-stsp',
        text: 'Tap the artefact to <strong>point it out on the shared gallery screen</strong>.',
        desc: '<strong>Same Time, Same Place</strong> Phones act as controllers for a shared screen so people at the case can point out details together.'
    }
};

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function ago(t) {
    const m = Math.round((Date.now() - t) / 60000);
    if (m < 1) return 'just now';
    if (m < 60) return m + ' min ago';
    const h = Math.round(m / 60);
    return h < 24 ? h + ' hr ago' : Math.round(h / 24) + ' days ago';
}
let toastTimer;
function notify(msg, onClick) {
    const t = $('toast');
    t.textContent = msg;
    t.hidden = false;
    t.onclick = () => { t.hidden = true; if (onClick) onClick(); };
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.hidden = true, 4500);
}

// ---------- joining a room ----------
Object.entries(EXHIBITS).forEach(([k, e]) => select.add(new Option(e.title, k)));
$('room-input').value = (new URLSearchParams(location.search).get('room') || '').toUpperCase();

function joinRoom(cb) {
    socket.emit('join', { room: me.room, name: me.name, role: 'visitor', exhibit: current }, res => {
        me.colour = res.colour;
        me.room = res.room;
        setStatus(true);
        if (cb) cb();
    });
}
function enter(room) {
    me.name = $('name-input').value.trim() || 'Visitor';
    me.room = room;
    joinRoom(() => {
        $('join-overlay').hidden = true;
        $('screen-link').href = `/screen.html?room=${me.room}`;
    });
}
$('join-btn').onclick = () => enter($('room-input').value.trim().toUpperCase() || randomCode());
$('new-room-btn').onclick = () => enter(randomCode());
const randomCode = () => Array.from({ length: 4 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ'[Math.floor(Math.random() * 24)]).join('');

function setStatus(on) {
    $('connection-status').className = 'status-badge ' + (on ? 'connected' : 'offline');
    $('status-text').textContent = on ? `Room ${me.room} · Connected` : 'Reconnecting…';
}
socket.on('connect', () => { if (me.room) joinRoom(); });   // rejoin after a server restart
socket.on('disconnect', () => setStatus(false));

// ---------- exhibits & modes ----------
function clearOverlay() { overlay.innerHTML = ''; pins = {}; cursors = {}; }

function setExhibit(key, announce = true) {
    current = key;
    select.value = key;
    const e = EXHIBITS[key];
    img.src = e.image;
    $('meta-period').textContent = e.period;
    $('meta-material').textContent = e.material;
    $('meta-origin').textContent = e.origin;
    $('echo-detail').textContent = 'Tap a green marker to read a note.';
    if (announce) socket.emit('exhibit', key);
    render();
}
select.onchange = e => setExhibit(e.target.value);

function setMode(m) {
    mode = m;
    Object.entries(MODES).forEach(([k, v]) => $(v.btn).classList.toggle('active', k === m));
    $('instructions-text').innerHTML = MODES[m].text;
    $('mode-description').innerHTML = MODES[m].desc;
    $('screen-section').hidden = m !== 'STSP';
    $('echo-section').hidden = m !== 'DTSP';
    render();
}
Object.entries(MODES).forEach(([k, v]) => $(v.btn).onclick = () => setMode(k));

function render() {
    clearOverlay();
    renderGate();
    if (mode === 'DTSP') renderEchoes();
    renderPeers();
}

// ---------- STDP / STSP: pins, pointers, presence ----------
function showPin(id, x, y, name, colour) {
    let el = pins[id];
    if (!el) { el = document.createElement('div'); el.className = 'live-pin'; overlay.appendChild(el); pins[id] = el; }
    el.style.left = x + '%'; el.style.top = y + '%'; el.style.background = colour;
    el.innerHTML = `<span class="pin-label">${esc(name)}</span>`;
    clearTimeout(el._t);
    el._t = setTimeout(() => { el.remove(); delete pins[id]; }, 8000);   // pins fade so the view stays clean
}
function showCursor(id, x, y, name, colour) {
    let el = cursors[id];
    if (!el) { el = document.createElement('div'); el.className = 'cursor-dot'; overlay.appendChild(el); cursors[id] = el; }
    el.style.left = x + '%'; el.style.top = y + '%'; el.style.borderColor = colour;
    el.innerHTML = `<span class="pin-label" style="background:${colour}">${esc(name)}</span>`;
    clearTimeout(el._t);
    el._t = setTimeout(() => { el.remove(); delete cursors[id]; }, 1500);
}

port.addEventListener('click', e => {
    const r = port.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width * 100, y = (e.clientY - r.top) / r.height * 100;
    if (mode === 'DTSP') {
        if (!unlocked.has(current)) return notify('Scan the QR code at this display case first.');
        pending = { x, y };
        $('note-modal').hidden = false;
        $('note-text').focus();
        return;
    }
    if (mode === 'STDP') showPin('me', x, y, 'You', me.colour);
    else notify('Sent to the gallery screen');
    socket.emit('pin', { x, y, exhibit: current, mode });
});

let lastMove = 0;
port.addEventListener('mousemove', e => {
    if (mode !== 'STDP' || Date.now() - lastMove < 80) return;
    lastMove = Date.now();
    const r = port.getBoundingClientRect();
    socket.emit('cursor', { x: (e.clientX - r.left) / r.width * 100, y: (e.clientY - r.top) / r.height * 100, exhibit: current });
});

socket.on('pin', d => {
    if (d.mode !== 'STDP' || mode !== 'STDP') return;
    if (d.exhibit === current) showPin(d.id, d.x, d.y, d.name, d.colour);
    else notify(`${d.name} pinned something on the ${EXHIBITS[d.exhibit].title}. Tap to go there.`, () => setExhibit(d.exhibit));
});
socket.on('cursor', d => { if (mode === 'STDP' && d.exhibit === current) showCursor(d.id, d.x, d.y, d.name, d.colour); });

socket.on('presence', list => { peers = list; renderPeers(); });
function renderPeers() {
    const others = peers.filter(p => p.id !== socket.id);
    let html = `<li><span class="dot" style="background:${me.colour}"></span>You (${esc(me.name)})</li>`;
    others.forEach(p => {
        const ex = EXHIBITS[p.exhibit];
        const where = p.role === 'screen' ? 'gallery screen' : ex ? 'viewing ' + ex.title.split(' (')[0] : '';
        const go = ex && p.exhibit !== current && p.role !== 'screen' ? ` data-ex="${p.exhibit}" class="go"` : '';
        html += `<li${go}><span class="dot" style="background:${p.colour}"></span>${esc(p.name)} <small>${where}</small></li>`;
    });
    if (!others.length) html += `<li class="small">Share room code <strong>${esc(me.room)}</strong> so a partner can join.</li>`;
    $('presence').innerHTML = html;
    $('presence').querySelectorAll('li[data-ex]').forEach(li => li.onclick = () => setExhibit(li.dataset.ex));
}
socket.on('exhibit-changed', () => renderPeers());

// ---------- DTSP: echoes tied to a place ----------
function renderGate() {
    const g = $('echo-gate');
    g.hidden = mode !== 'DTSP';
    if (mode !== 'DTSP') return;
    const n = echoes.filter(e => e.exhibit === current).length;
    if (unlocked.has(current)) g.innerHTML = `✓ You are at this display case. ${n} note${n === 1 ? '' : 's'} from other visitors.`;
    else g.innerHTML = `${n} visitor note${n === 1 ? '' : 's'} left here. <button id="scan-btn" class="mode-btn">📷 Scan QR at this case (simulated)</button>`;
    if ($('scan-btn')) $('scan-btn').onclick = () => { unlocked.add(current); render(); };
}
function renderEchoes() {
    if (!unlocked.has(current)) return;
    echoes.filter(e => e.exhibit === current).forEach(e => {
        const p = document.createElement('div');
        p.className = 'echo-pin';
        p.style.left = e.x + '%'; p.style.top = e.y + '%';
        p.title = `${e.author}, ${ago(e.time)}`;
        p.onclick = ev => { ev.stopPropagation(); showEcho(e); };
        overlay.appendChild(p);
    });
}
function showEcho(e) {
    selectedEcho = e.id;
    $('echo-detail').innerHTML = `<p>"${esc(e.text)}"</p><small>${esc(e.author)} · ${ago(e.time)}</small><br><button id="agree-btn" class="mode-btn">👀 I noticed this too (${e.agree})</button>`;
    $('agree-btn').onclick = () => socket.emit('agree-echo', e.id);
}
$('note-post').onclick = () => {
    const text = $('note-text').value.trim();
    if (text && pending) socket.emit('add-echo', { ...pending, text, exhibit: current });
    $('note-text').value = ''; $('note-modal').hidden = true; pending = null;
};
$('note-cancel').onclick = () => { $('note-modal').hidden = true; pending = null; };

socket.on('init-echoes', d => { echoes = d; render(); });
socket.on('echo-added', e => { echoes.push(e); render(); });
socket.on('echo-updated', u => {
    echoes = echoes.map(e => e.id === u.id ? u : e);
    if (selectedEcho === u.id) showEcho(u);
});

setMode('STDP');
setExhibit('samian', false);
