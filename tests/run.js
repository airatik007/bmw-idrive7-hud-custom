'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const base = '../tools/vr-hud-turn/';
const gear = require(base + 'gear');
const config = require(base + 'config');
const arrow = require(base + 'arrow');
const settings = require(base + 'appsettings');
const gh = require(base + 'gearhud');
const main = require(base + 'main');
const oapgen = require(base + 'oapgen');
const request = require('../apps/vr_hud_turn/request');
const schema = require('../apps/vr_hud_turn/app.json');
const defaults = settings.read(null, {});
const cfg = config.merge(config.DEFAULTS, {});
const app = Object.assign({}, defaults, { hud_enabled: true });
let checks = 0;
function test(name, fn) { fn(); checks++; console.log('ok ' + name); }
function makeClient() {
    const layers = [], uniforms = {}, events = {};
    return { layers, uniforms, events,
        effect(opts) { layers.push(Object.assign({}, opts)); return layers.length; },
        uniform(ref, key, value) { (uniforms[ref] = uniforms[ref] || {})[key] = value[0]; },
        set(ref, patch) { Object.assign(layers[ref - 1], patch); },
        on(name, fn) { events[name] = fn; }, connect() {},
    };
}
test('all app defaults reach service, including paired X and bool switches', () => {
    schema.settings.forEach((s) => assert.deepStrictEqual(defaults[s.key], s.default, s.key));
    schema.settings.forEach((s) => assert(['bool','number','choice'].indexOf(s.type) >= 0));
    const read = settings.read('/app', { readFileSync: () => JSON.stringify({ gear_x: -1, pair_x: 0, gear_enabled: false }) });
    assert.strictEqual(read.gear_x, 190); assert.strictEqual(read.pair_x, 0); assert.strictEqual(read.gear_enabled, false);
});
test('gear enums, wire values, malformed and ambiguous values', () => {
    for (let n = 1; n <= 10; n++) {
        assert.deepStrictEqual(gear.decode({ statusActualStageDrive:'D', statusActualGearDrive:'G'+n }), {stage:'D',number:n});
        assert.deepStrictEqual(gear.decode({ statusActualStageDrive:4, statusActualGearDrive:n+2 }), {stage:'D',number:n});
    }
    ['P','R','N'].forEach((s, i) => assert.deepStrictEqual(gear.decode({statusActualStageDrive:i+1}),{stage:s,number:0}));
    [null, {}, {statusActualStageDrive:'toString'}, {statusActualStageDrive:'D',statusActualGearDrive:3.5}].forEach((p) => assert.strictEqual(gear.decode(p),null));
    for (let n=1;n<=9;n++) assert.deepStrictEqual(gear.decodeSelection({statusGearSelectionDrive:'_'+n}),{stage:'D',number:n});
    [4,'NP',255,'INVALID',null].forEach((v) => assert.strictEqual(gear.decodeSelection({statusGearSelectionDrive:v}),null));
});
test('paired arrows stay right, with a real gap, across UI settings', () => {
    for (let scale=50;scale<=200;scale+=10) for (let wide=-150;wide<=150;wide+=10) for (const x of [400,500,640]) {
        const p = config.placement(cfg,'normal',Object.assign({},app,{scale,wide,pair_x:x}));
        const tris = arrow.triangles(p);
        const xs = (name) => [].concat.apply([], tris[name]).map((v) => v[0]);
        assert(Math.min.apply(null,xs('left')) >= 480);
        assert(Math.max.apply(null,xs('right')) <= 800);
        assert(Math.min.apply(null,xs('right')) - Math.max.apply(null,xs('left')) >= 4);
        assert(arrow.hit(p,'left',p.pair_x+1,p.y));
    }
    const p=config.placement(cfg,'normal',app);
    assert.strictEqual(p.pair_x,500); assert.strictEqual(p.gap,24);
    const legacy=config.placement(cfg,'normal',Object.assign({},app,{pair_x:0}));
    assert(arrow.hit(legacy,'right',610,240));
    assert.strictEqual(config.placement(cfg,'sport',Object.assign({},app,{up:10,up_sport:30})).y,210);
    for (const size of [15,28,60]) {
        const gp=config.gearPlacement('normal',Object.assign({},app,{gear_x:350,gear_size:size}));
        assert(gp.gear_x+17*size/7 <= 350);
    }
    assert.strictEqual(config.gearPlacement('sport',Object.assign({},app,{gear_y_sport:180})).gear_y,180);
});
test('gear layer hides on invalid signal and switch, sends coordinates before visibility', () => {
    const c=makeClient(), h=gh.createGearHud(c,()=>{});h.start();h.update({stage:'D',number:10},app);
    assert.strictEqual(c.uniforms[1].u_g_num,10); assert.strictEqual(c.layers[0].visible,1);
    h.update(null,app);assert.strictEqual(c.layers[0].visible,0);
    h.update({stage:'P',number:0},Object.assign({},app,{hud_enabled:false}));assert.strictEqual(c.layers[0].visible,0);
});
test('versions, SOME/IP generation and all tool package files exist', () => {
    const component=require(base+'component.json');assert.strictEqual(main.VERSION,component.version);
    component.files.forEach((f)=>assert(fs.existsSync(path.join(__dirname,base,f.from)),f.from));
    assert(oapgen.MANIFEST.proxies['de.bmw.infrastructure.VehicleInformation'].attributes.statusGearboxDrive);
    assert(oapgen.MANIFEST.proxies['de.bmw.infrastructure.VehicleInformation'].attributes.DataPowerTrain2);
    assert(fs.existsSync(path.join(__dirname,'../kit/tools/build.py')));
});
test('Store aliases require one matching HUD client', () => {
    const code = fs.readFileSync(path.join(__dirname,'../apps/vr_hud_turn/request.js'),'utf8');
    function resolve(names, body) {
        return settings.findApp('/oap', settings.APP_ID, {
            readdirSync:()=>names.map((_,i)=>'oap_'+i),
            statSync:()=>({gid:13001}),
            readFileSync:(p)=>p.endsWith('/javascript/request.js') ? body :
                JSON.stringify({name:names[Number(p.split('/')[2].slice(4))],version:'0.1.5',oapAppSettings:{loggingId:'VRHT'}})
        });
    }
    const id = settings.APP_ID;
    assert.strictEqual(resolve([id]).gid,13001);
    assert.strictEqual(resolve([id+'2'],code).dir,'/oap/oap_0');
    assert.strictEqual(resolve([id+'99'],code).name,id+'99');
    assert.strictEqual(resolve([id+'2'],'other'),null);
    assert.strictEqual(resolve([id+'1',id+'100','other'],code),null);
    assert.strictEqual(resolve([id,id+'2'],code),null);
});
test('gear proxy generation falls back when one field is absent', () => {
    const written=[], logs=[];
    const n=oapgen.generate('/catalog','/out', {
        readFileSync:()=> '{}', existsSync:()=>true, mkdirSync:()=>{},
        writeFileSync:(p,v)=>written.push({p,v}), log:(x)=>logs.push(x),
        generator:{generate:(db,m)=>{
            const iface=Object.keys(m.proxies)[0], attrs=m.proxies[iface].attributes;
            if (iface==='de.bmw.infrastructure.VehicleInformation') {
                Object.keys(attrs).forEach((key)=>assert.strictEqual(attrs[key],'s'));
                if (attrs.statusGearboxDrive && attrs.DataPowerTrain2) return {};
                if (attrs.statusGearboxDrive) throw new Error('not in catalog');
            }
            const result={};result[iface]={fields:attrs};return result;
        }},
    });
    assert.strictEqual(n,4);
    const gearbox=written.find((x)=>x.p.indexOf('VehicleInformation')>=0);
    assert(JSON.parse(gearbox.v).fields.DataPowerTrain2);
});
async function integration() {
    const client=makeClient(), watches={}, timers=[];let current=Object.assign({},app), now=0;
    const result=await main.run({cfg,client,log:()=>{},now:()=>now,appSettings:()=>current,
        setTimeout:(fn,ms)=>{timers.push({fn,ms});return timers.length;},clearTimeout:()=>{},
        someip:{watch:(iface,instance,handlers,available)=>{watches[iface]={handlers,available};return Promise.resolve({error:null});}}});
    for (const sample of [[1,1,0],[2,0,1],[8,1,1],[0,0,0]]) {
        result.onLight('StatusFunctionsIndicators',{controlIndicateDirection:sample[0]});
        assert.strictEqual(client.uniforms[1].u_left,sample[1]);
        assert.strictEqual(client.uniforms[1].u_right,sample[2]);
    }
    result.onLight('StatusFunctionsIndicators',{controlIndicateDirection:1});
    result.onAvailability(false);assert.strictEqual(client.layers[0].visible,0);
    const w=watches['de.bmw.infrastructure.VehicleInformation'];
    w.handlers.statusGearboxDrive({statusActualStageDrive:'D',statusActualGearDrive:'G3'});
    assert.strictEqual(client.uniforms[2].u_g_num,3);
    result.onMode({actualValueModeDrivingExperience:'SPORT_DYNAMIC'});
    current.gear_y_sport=180;await result.handle('status');assert.strictEqual(client.uniforms[2].u_g_y,180);
    w.handlers.DataPowerTrain2({statusGearSelectionDrive:'_4'});assert.strictEqual(client.uniforms[2].u_g_num,4);
    w.available(false);assert.strictEqual(client.layers[1].visible,0);
    result.onSpeed({speedVehicleCentreOfGravity:0});await result.handle('show');assert.strictEqual(client.layers[0].visible,1);
    result.onSpeed({speedVehicleCentreOfGravity:640});assert.strictEqual(client.layers[0].visible,0);
    result.onSpeed({speedVehicleCentreOfGravity:0});await result.handle('show');
    watches['de.bmw.infotainment.vehicle.Vehicle2'].available(false);assert.strictEqual(client.layers[0].visible,0);
    current.hud_enabled=false;assert.strictEqual(await result.handle('show'),'disabled');
    assert(/0.2.6/.test(request.statusText(await result.handle('status'))));
    console.log('ok integration: subscriptions, settings reload, modes, provider loss, moving preview, disable');
    console.log((checks+1)+' test groups passed on '+process.version);
}
integration().catch((e)=>{console.error(e.stack);process.exitCode=1;});
