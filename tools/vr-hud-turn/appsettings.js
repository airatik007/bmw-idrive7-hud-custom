'use strict';
/*
 * appsettings.js - the offsets the driver set in the vr_hud_turn app (iDrive: "Поворотники на HUD"). The kit keeps them
 * in the app's own data folder: /var/opt/public/oap/oap_<uid>/data/settings.json. The app is found by the name in
 * oap_<uid>/source/package.json (as vr-start-sound finds its app). Each value is checked on its own; a missing or
 * wrong one counts as no offset (green, full brightness).
 */
const path = require('path');

const APP_ID = 'vr_hud_turn';
const OAP_ROOT = '/var/opt/public/oap';

const isInt = (lo, hi) => (v) => Number.isInteger(v) && v >= lo && v <= hi;
const COLOR_NAMES = ['green', 'white', 'yellow', 'orange', 'blue'];     // config.js COLORS
const KEYS = {
    hud_enabled: [(v) => typeof v === 'boolean', false],
    gear_enabled: [(v) => typeof v === 'boolean', true],
    gear_x: [isInt(40, 350), 190],
    gear_y: [isInt(80, 400), 220],
    gear_y_sport: [isInt(80, 400), 220],
    gear_size: [isInt(15, 60), 28],
    pair_x: [isInt(0, 640), 500], // 0 legacy; otherwise left arrow tip X, right arrow beside it
    up: [isInt(-200, 200), 0],          // px higher on the HUD
    up_sport: [isInt(-200, 200), 0],    // the same in Sport
    wide: [isInt(-150, 150), 0],        // px further apart (towards the edges)
    scale: [isInt(50, 200), 100],       // % of the size
    color: [(v) => COLOR_NAMES.indexOf(v) >= 0, 'green'],
    brightness: [isInt(10, 100), 100],  // %
};

// Store assigns suffixes 2..99 when multiple sources publish the same id.
// Only accept a renamed client with the known 0.1.5 request implementation.
const CLIENT_HASH = 'b00c94747e4076869377641d049eb63a5514018142b29bbcaa0c935be094f96d';
function findApp(oapRoot, appId, fs, log) {
    const matches = [];
    let names;
    try { names = fs.readdirSync(oapRoot); } catch (e) {
        if (log) log('vr-hud-turn: scan ' + e.code);
        return null;
    }
    for (const n of names.filter((x) => /^oap_\d+$/.test(x)).sort()) {
        const dir = path.join(oapRoot, n);
        try {
            const src = path.join(dir, 'source');
            const pkg = JSON.parse(fs.readFileSync(path.join(src, 'package.json'), 'utf8'));
            if (!pkg || typeof pkg.name !== 'string') continue;
            if (pkg.name !== appId) {
                if (appId !== APP_ID || !/^vr_hud_turn(?:[2-9]|[1-9][0-9])$/.test(pkg.name)) continue;
                if (pkg.version !== '0.1.5' || !pkg.oapAppSettings || pkg.oapAppSettings.loggingId !== 'VRHT') continue;
                const code = fs.readFileSync(path.join(src, 'javascript', 'request.js'), 'utf8');
                if (require('crypto').createHash('sha256').update(code.replace(/\r\n/g, '\n')).digest('hex') !== CLIENT_HASH) {
                    if (log) log('vr-hud-turn: unexpected client ' + pkg.name);
                    continue;
                }
            }
            matches.push({ name: pkg.name, dir, gid: fs.statSync(dir).gid });
        } catch (e) {
            if (log && e.code !== 'ENOENT') log('vr-hud-turn: scan ' + n + ' ' + (e.code || e.name));
        }
    }
    if (matches.length > 1 && log) log('vr-hud-turn: multiple clients, access disabled');
    return matches.length === 1 ? matches[0] : null;
}

/* { up, up_sport, wide, scale, color, brightness } from the app's settings (no app, no file: no offsets) */
function read(appDir, fs) {
    let s = null;
    if (appDir) {
        try { s = JSON.parse(fs.readFileSync(path.join(appDir, 'data', 'settings.json'), 'utf8')); } catch (e) { s = null; }
    }
    const out = {};
    Object.keys(KEYS).forEach((k) => {
        const v = s && typeof s === 'object' ? s[k] : undefined;
        out[k] = KEYS[k][0](v) ? v : KEYS[k][1];
    });
    return out;
}

module.exports = { APP_ID, OAP_ROOT, findApp, read };
