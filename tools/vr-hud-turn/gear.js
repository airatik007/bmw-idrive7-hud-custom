'use strict';
// Enum mapping matches asloocod/bmw-mgu-apps-public kit/runtime/car.js.
// Validate against this car's catalog/log before calling it vehicle-tested.
const owns = (map, key) => Object.prototype.hasOwnProperty.call(map, key);
const GEARS = { R: -1, N_OR_P: 0 };
for (let i = 1; i <= 10; i++) GEARS['G' + i] = i;
const STAGES = { P: 'P', R: 'R', N: 'N', D: 'D', 1: 'P', 2: 'R', 3: 'N', 4: 'D' };
function decode(p) {
    if (!p || typeof p !== 'object') return null;
    const raw = p.statusActualGearDrive, st = p.statusActualStageDrive;
    const stage = owns(STAGES, st) ? STAGES[st] : null;
    const g = typeof raw === 'number' ? (Number.isInteger(raw) && raw >= 3 && raw <= 12 ? raw - 2 : null) :
        owns(GEARS, raw) ? GEARS[raw] : null;
    if (!stage) return null;
    if (stage !== 'D') return { stage, number: 0 };
    return Number.isInteger(g) && g >= 1 && g <= 10 ? { stage: 'D', number: g } : null;
}
function decodeSelection(p) {
    if (!p || typeof p !== 'object') return null;
    const x = p.statusGearSelectionDrive;
    const names = { N: 1, R: 2, P: 3, NP: 4 };
    const n = typeof x === 'number' ? x : owns(names, x) ? names[x] :
        /^_[1-9]$/.test(x) ? 4 + Number(x.slice(1)) : null;
    if (!Number.isInteger(n)) return null;
    if (n === 1) return { stage: 'N', number: 0 };
    if (n === 2) return { stage: 'R', number: 0 };
    if (n === 3) return { stage: 'P', number: 0 };
    // NP is ambiguous: do not claim P or N.
    return n >= 5 && n <= 13 ? { stage: 'D', number: n - 4 } : null;
}
module.exports = { decode, decodeSelection };
