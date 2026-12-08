const express = require('express');
const fs = require('fs');
const app = express();
const http = require('http').createServer(app);
const io = require('socket.io')(http);

app.use(express.static('public'));

// DTSP: notes persist in echoes.json so they survive restarts
const FILE = 'echoes.json';
let echoes;
try {
    echoes = JSON.parse(fs.readFileSync(FILE, 'utf8'));
} catch {
    const now = Date.now();
    echoes = [
        { id: 1, x: 35, y: 45, text: "Look at the detailed line patterns on this Roman bowl!", author: "Sarah", time: now - 20 * 60000, exhibit: "samian", agree: 2 },
        { id: 2, x: 50, y: 30, text: "The details of the tile are so well preserved", author: "Tom", time: now - 60000, exhibit: "Tile", agree: 0 }
    ];
}
const save = () => fs.writeFile(FILE, JSON.stringify(echoes, null, 2), () => {});

// STDP / STSP: rooms = one visiting group (phones + optional gallery screen)
const COLOURS = ['#df5394', '#2563eb', '#f59e0b', '#7c3aed', '#0d9488', '#ef4444'];
const rooms = {};
const presence = code => io.to(code).emit('presence',
    Object.entries(rooms[code] || {}).map(([id, m]) => ({ id, ...m })));

function leave(socket) {
    const code = socket.data.code;
    if (!code || !rooms[code]) return;
    delete rooms[code][socket.id];
    socket.leave(code);
    if (Object.keys(rooms[code]).length === 0) delete rooms[code];
    else presence(code);
    socket.data.code = null;
}

io.on('connection', socket => {
    console.log('User connected:', socket.id);
    socket.emit('init-echoes', echoes);

    const code = () => socket.data.code;
    const me = () => rooms[code()]?.[socket.id];

    socket.on('join', (d, ack) => {
        leave(socket);
        const c = String(d.room || '').toUpperCase().slice(0, 6) || 'MAIN';
        rooms[c] = rooms[c] || {};
        const colour = COLOURS[Object.keys(rooms[c]).length % COLOURS.length];
        rooms[c][socket.id] = {
            name: String(d.name || 'Visitor').slice(0, 20),
            role: d.role === 'screen' ? 'screen' : 'visitor',
            exhibit: d.exhibit || null,
            colour
        };
        socket.data.code = c;
        socket.join(c);
        presence(c);
        if (typeof ack === 'function') ack({ colour, room: c });
    });

    socket.on('exhibit', ex => {
        const m = me();
        if (!m) return;
        m.exhibit = ex;
        presence(code());
        if (m.role !== 'screen') socket.to(code()).emit('exhibit-changed', { exhibit: ex });
    });

    socket.on('pin', d => {
        const m = me();
        if (!m) return;
        socket.to(code()).emit('pin', { x: +d.x, y: +d.y, exhibit: d.exhibit, mode: d.mode, id: socket.id, name: m.name, colour: m.colour });
    });

    socket.on('cursor', d => {
        const m = me();
        if (!m) return;
        socket.to(code()).volatile.emit('cursor', { x: +d.x, y: +d.y, exhibit: d.exhibit, id: socket.id, name: m.name, colour: m.colour });
    });

    socket.on('add-echo', d => {
        const text = String(d.text || '').trim().slice(0, 280);
        if (!text) return;
        const echo = { id: Date.now(), x: +d.x, y: +d.y, text, author: me()?.name || 'Visitor', time: Date.now(), exhibit: d.exhibit, agree: 0 };
        echoes.push(echo);
        save();
        io.emit('echo-added', echo);
    });

    socket.on('agree-echo', id => {
        const e = echoes.find(x => x.id === id);
        if (!e) return;
        e.agree++;
        save();
        io.emit('echo-updated', e);
    });

    socket.on('disconnect', () => {
        console.log('User has been disconnected:', socket.id);
        leave(socket);
    });
});

const port = process.env.PORT || 3000;
http.listen(port, () => console.log(`Museum server is running at http://localhost:${port}`));
