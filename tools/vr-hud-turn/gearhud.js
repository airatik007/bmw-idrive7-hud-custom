'use strict';
// 5x7 bitmap glyphs compiled into GLSL ES 1.00; y=0 is the canvas top.
const GLYPHS = {
    D: ['11110','10001','10001','10001','10001','10001','11110'],
    P: ['11110','10001','10001','11110','10000','10000','10000'],
    N: ['10001','11001','11001','10101','10011','10011','10001'],
    R: ['11110','10001','10001','11110','10100','10010','10001'],
    0: ['01110','10001','10011','10101','11001','10001','01110'],
    1: ['00100','01100','00100','00100','00100','00100','01110'],
    2: ['01110','10001','00001','00010','00100','01000','11111'],
    3: ['11110','00001','00001','01110','00001','00001','11110'],
    4: ['00010','00110','01010','10010','11111','00010','00010'],
    5: ['11111','10000','10000','11110','00001','00001','11110'],
    6: ['01110','10000','10000','11110','10001','10001','01110'],
    7: ['11111','00001','00010','00100','01000','01000','01000'],
    8: ['01110','10001','10001','01110','10001','10001','01110'],
    9: ['01110','10001','10001','01111','00001','00001','01110'],
};
function glyphFunction(key) {
    const rows = GLYPHS[key].map((row, y) => {
        const cols = row.split('').map((bit, x) => bit === '1' ? 'c.x==' + x + '.0' : null).filter(Boolean);
        return 'if(c.y==' + y + '.0)return ' + cols.join('||') + ';';
    });
    return 'bool glyph' + key + '(vec2 p){vec2 c=floor(p*7.0);' + rows.join('') + 'return false;}';
}
const fs = [
    '#version 100', 'precision mediump float;',
    'uniform float u_g_on,u_g_stage,u_g_num,u_g_x,u_g_y,u_g_size;',
    'varying vec2 v_uv;',
    Object.keys(GLYPHS).map(glyphFunction).join('\n'),
    'bool digit(vec2 p,float n){' + Array.from({ length: 10 }, (_, n) =>
        'if(n==' + n + '.0)return glyph' + n + '(p);').join('') + 'return false;}',
    'void main(){',
    'vec2 p=(v_uv*vec2(800.0,480.0)-vec2(u_g_x,u_g_y))/u_g_size;',
    'bool hit=false;',
    'if(u_g_stage==0.0){hit=glyphD(p);',
    'if(u_g_num>=10.0){hit=hit||digit(p-vec2(6.0/7.0,0.0),1.0)||digit(p-vec2(12.0/7.0,0.0),0.0);}',
    'else{hit=hit||digit(p-vec2(6.0/7.0,0.0),u_g_num);}}',
    'else if(u_g_stage==1.0){hit=glyphP(p);}',
    'else if(u_g_stage==2.0){hit=glyphN(p);}',
    'else if(u_g_stage==3.0){hit=glyphR(p);}',
    'gl_FragColor=(u_g_on>0.5&&hit)?vec4(1.0):vec4(0.0);}',
].join('\n');
function createGearHud(client, log) {
    let ref = 0, last = '';
    return {
        start() {
            ref = client.effect({ target: 'hud', klass: 'overlay', fs, visible: 0 });
            if (!ref) log('gear HUD: refused');
            return !!ref;
        },
        update(gear, settings) {
            if (!ref) return;
            const enabled = settings.hud_enabled === true && settings.gear_enabled !== false && gear;
            const state = JSON.stringify([enabled, gear, settings.gear_x, settings.gear_y, settings.gear_size]);
            if (state === last) return;
            last = state;
            if (!enabled) { client.set(ref, { visible: 0 }); return; }
            const values = { u_g_on: 1, u_g_stage: { D: 0, P: 1, N: 2, R: 3 }[gear.stage],
                u_g_num: gear.number, u_g_x: settings.gear_x, u_g_y: settings.gear_y, u_g_size: settings.gear_size };
            Object.keys(values).forEach((k) => client.uniform(ref, k, [values[k]]));
            // Populate uniforms before showing a previously hidden layer.
            client.set(ref, { visible: 1 });
        },
    };
}
module.exports = { createGearHud, fs, GLYPHS };
