'use strict';
/*
 * config.js - vr-hud-turn's settings: the defaults, and /var/opt/vr-hud-turn/config.json over them (kept over
 * updates). A key with a value of the wrong kind or out of range is ignored, the previous value stays.
 */

const DEFAULTS = Object.freeze({
    period_ms: 640,             // one flash cycle, lit + dark (measured on the car, 2026-11-07)
    duty: 0.5,                  // the lit share of a cycle (measured: 320 ms of 640)
    phase: 'light2',            // 'light2': Light.StatusFunctionsIndicators2, sent at every flash start, re-syncs each flash;
                                // 'timer': the flash runs from the moment the indicator goes on
    stale_ms: 1500,             // no indicator event this long during a turn: the arrows go off (0: never)
    size: 40,                   // arrow height, px of the 800x480 HUD canvas (chosen on the car)
    margin: 190,                // from the canvas edge to the arrow tip, px (the HUD shows less than the canvas; 150 was too far out)
    y: 240,                     // the arrows' vertical centre, px (0 at the top)
    y_sport: 240,               // the same in Sport / Sport+, where the HUD shows its rev counter
    show_ms: 15000,             // "Показать стрелки" from the app: both arrows this long
    show_max_kmh: 5,            // and only below this speed (no speed signal: allowed)
    color: Object.freeze([0, 0.85, 0.3]),
    test_pattern: false,        // both arrows on all the time (to place them on the HUD)
});

const isInt = (lo, hi) => (v) => Number.isInteger(v) && v >= lo && v <= hi;
const isNum = (lo, hi) => (v) => typeof v === 'number' && isFinite(v) && v >= lo && v <= hi;
const RULES = {
    period_ms: isInt(300, 1500),
    duty: isNum(0.2, 0.8),
    phase: (v) => v === 'light2' || v === 'timer',
    stale_ms: (v) => v === 0 || isInt(700, 10000)(v),
    size: isInt(20, 400),
    margin: isInt(0, 300),
    y: isInt(0, 480),
    y_sport: isInt(0, 480),
    show_ms: isInt(1000, 60000),
    show_max_kmh: isInt(0, 50),
    color: (v) => Array.isArray(v) && v.length === 3 && v.every(isNum(0, 1)),
    test_pattern: (v) => typeof v === 'boolean',
};

/* base with the valid keys of patch over it; a new object, the colour array copied */
function merge(base, patch) {
    const out = {};
    Object.keys(DEFAULTS).forEach((k) => {
        const p = patch && typeof patch === 'object' ? patch[k] : undefined;
        const v = p !== undefined && RULES[k](p) ? p : base[k];
        out[k] = k === 'color' ? v.slice() : v;
    });
    return out;
}

/* the settings from file (readFileSync injected); a missing file is no warning */
function load(file, readFileSync) {
    let text;
    try {
        text = readFileSync(file, 'utf8');
    } catch (e) {
        if (e && e.code === 'ENOENT') return { config: merge(DEFAULTS, {}), warning: null };
        return { config: merge(DEFAULTS, {}), warning: 'config ' + file + ': ' + (e && e.code ? e.code : e) };
    }
    try {
        return { config: merge(DEFAULTS, JSON.parse(text)), warning: null };
    } catch (e) {
        return { config: merge(DEFAULTS, {}), warning: 'config ' + file + ': ' + e.message };
    }
}

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const offset = (o, k, dflt) => (o && Number.isInteger(o[k]) ? o[k] : dflt);

/* where the arrows go: { y, margin, size }. mode 'sport' takes y_sport (anything else y); app: the offsets from the
 * vr_hud_turn app (appsettings.js): up / up_sport px higher, wide px further apart, scale % of size. Kept on the canvas. */
function placement(cfg, mode, app) {
    const sport = mode === 'sport';
    const up = offset(app, sport ? 'up_sport' : 'up', 0);
    const requested = offset(app, 'pair_x', 500);
    const size = clamp(Math.round(cfg.size * offset(app, 'scale', 100) / 100), 20, requested === 0 ? 400 : 80);
    const extent = Math.round(size * 0.55) + Math.round(size * 0.5);
    const gap = clamp(Math.round(size * 0.6) + 2 * offset(app, 'wide', 0), 4, requested === 0 ? 800 : 320 - 2 * extent);
    const span = 2 * extent + gap;
    return {
        y: clamp((sport ? cfg.y_sport : cfg.y) - up, size / 2, 480 - size / 2),
        margin: clamp(cfg.margin - offset(app, 'wide', 0), 0, 300),
        size, gap,
        pair_x: requested === 0 ? 0 : clamp(requested, 480, 800 - span),
    };
}

/* the app's colours; green is config.json's `color` (the default [0, 0.85, 0.3]) */
const COLORS = Object.freeze({
    green: null,
    white: Object.freeze([1, 1, 1]),
    yellow: Object.freeze([1, 0.85, 0]),
    orange: Object.freeze([1, 0.55, 0]),
    blue: Object.freeze([0.2, 0.6, 1]),
});

/* the arrows' colour, [r, g, b] 0-1: the app's colour (else `color`) times its brightness (% , else 100) */
function look(cfg, app) {
    const name = app && typeof app.color === 'string' && Object.prototype.hasOwnProperty.call(COLORS, app.color) ? app.color : 'green';
    const base = COLORS[name] || cfg.color;
    const k = offset(app, 'brightness', 100) / 100;
    return base.map((v) => Math.round(clamp(v * k, 0, 1) * 1000) / 1000);
}

// Separate gear heights; all values have already been validated by appsettings.
function gearPlacement(mode, app) {
    const size = offset(app, 'gear_size', 28);
    return Object.assign({ gear_x: 190, gear_y: 220, gear_size: 28 }, app, {
        gear_x: Math.min(offset(app, 'gear_x', 190), Math.floor(350 - 17 * size / 7)),
        gear_y: offset(app, mode === 'sport' ? 'gear_y_sport' : 'gear_y', 220),
    });
}

module.exports = { gearPlacement, DEFAULTS, COLORS, merge, load, placement, look };
