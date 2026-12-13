'use strict';
// Independent HUD overlay: a 7-segment-style D + numeral to the left of speed.
const fs = [
'#version 100','precision mediump float;',
'uniform float u_g_on;','uniform float u_g_stage;','uniform float u_g_num;',
'uniform float u_g_x;','uniform float u_g_y;','uniform float u_g_size;',
'varying vec2 v_uv;',
'bool rect(vec2 p,float x,float y,float w,float h){return p.x>=x&&p.x<=x+w&&p.y>=y&&p.y<=y+h;}',
'bool digit(vec2 p,float n){',
' bool a=n!=1.0&&n!=4.0; bool b=n!=5.0&&n!=6.0; bool c=n!=2.0; bool d=n!=1.0&&n!=4.0&&n!=7.0;',
' bool e=n==0.0||n==2.0||n==6.0||n==8.0; bool f=n!=1.0&&n!=2.0&&n!=3.0&&n!=7.0;',
' bool g=n!=0.0&&n!=1.0&&n!=7.0;',
' return (a&&rect(p,0.12,0.0,0.76,0.12))||(b&&rect(p,0.84,0.08,0.12,0.43))||(c&&rect(p,0.84,0.49,0.12,0.43))||',
' (d&&rect(p,0.12,0.88,0.76,0.12))||(e&&rect(p,0.04,0.49,0.12,0.43))||(f&&rect(p,0.04,0.08,0.12,0.43))||(g&&rect(p,0.12,0.44,0.76,0.12));}',
'bool letter(vec2 p,float s){',
' if(s<0.5) return rect(p,0.06,0.0,0.14,1.0)||rect(p,0.18,0.0,0.5,0.13)||rect(p,0.18,0.87,0.5,0.13)||rect(p,0.76,0.15,0.14,0.7);', // D
' if(s<1.5) return rect(p,0.06,0.0,0.14,1.0)||rect(p,0.06,0.0,0.82,0.13)||rect(p,0.06,0.87,0.82,0.13);', // P approximation
' if(s<2.5) return rect(p,0.06,0.0,0.14,1.0)||rect(p,0.8,0.0,0.14,1.0)||rect(p,0.12,0.0,0.15,0.15)||rect(p,0.7,0.85,0.15,0.15);', // N approximation
' return rect(p,0.06,0.0,0.14,1.0)||rect(p,0.18,0.0,0.62,0.13)||rect(p,0.8,0.1,0.14,0.4)||rect(p,0.18,0.44,0.62,0.13)||rect(p,0.55,0.5,0.15,0.12)||rect(p,0.75,0.62,0.15,0.38);', // R approximation
'}',
'void main(){',
' vec2 p=(v_uv*vec2(800.0,480.0)-vec2(u_g_x,u_g_y))/u_g_size;',
' bool hit=letter(p,u_g_stage);',
' if(u_g_stage<0.5){ vec2 q=p-vec2(1.25,0.0); hit=hit||digit(q,mod(u_g_num,10.0));',
' if(u_g_num>9.5){vec2 t=p-vec2(2.5,0.0); hit=hit||digit(t,1.0);} }',
' gl_FragColor=(u_g_on>0.5&&hit)?vec4(1.0,1.0,1.0,1.0):vec4(0.0);','}'
].join('\n');
function createGearHud(client,log){
 let ref=0,last='';
 return {start(){ref=client.effect({target:'hud',klass:'overlay',fs,visible:0}); if(!ref)log('gear HUD: refused');},
 update(gear,settings){if(!ref)return; const enabled=settings.gear_enabled!==false&&gear;
 const state=JSON.stringify([enabled,gear,settings.gear_x,settings.gear_y,settings.gear_size]);if(state===last)return;last=state;
 client.set(ref,{visible:enabled?1:0});if(!enabled)return;
 const stage={D:0,P:1,N:2,R:3}[gear.stage];
 for(const [k,v] of Object.entries({u_g_on:1,u_g_stage:stage,u_g_num:gear.number,u_g_x:settings.gear_x||190,u_g_y:settings.gear_y||220,u_g_size:settings.gear_size||28}))client.uniform(ref,k,[v]);
 }};
}
module.exports={createGearHud};
