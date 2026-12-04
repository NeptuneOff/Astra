"use strict";
function createVisual(){
const N=64;
function hash(s){let h=2166136261;for(const c of String(s)){h^=c.charCodeAt(0);h=Math.imul(h,16777619)}return h>>>0}
function color(s){const n=parseInt(String(s).slice(1),16);return [(n>>16)&255,(n>>8)&255,n&255]}
function noise(x,y,seed){let z=Math.sin(x*12.9898+y*78.233+seed*.000001)*43758.5453;return z-Math.floor(z)}
function shade(b,turn=0,light=0,terrain=null){const data=new Uint8ClampedArray(N*N*4),seed=hash(b.name),base=color(b.color),type=b.matter?.type||"body",star=type==="star",gas=b.matter?.composition?.gas>.4,black=type==="blackhole",isEarth=b.name==="Terre",sea=terrain?.sea??0;const lx=Math.cos(light),ly=Math.sin(light);for(let y=0;y<N;y++)for(let x=0;x<N;x++){const dx=(x+.5-N/2)/(N/2),dy=(y+.5-N/2)/(N/2),r2=dx*dx+dy*dy,i=(y*N+x)*4;if(r2>1)continue;const z=Math.sqrt(1-r2),lat=Math.asin(-dy),lon=Math.atan2(dx,z)+turn,grain=noise(x,y,seed),v=Math.sin(lon*4+seed*.00001)+.58*Math.sin(lat*8+lon*5)+.35*Math.cos(lon*11-lat*9);let c=base.slice();if(black)c=[2,4,8];else if(star){const t=.84+.16*grain+.07*Math.sin(lon*12+lat*16);c=c.map(a=>a*t)}else if(terrain){let tx=((Math.floor((lon/(2*Math.PI)+.5)*terrain.w)%terrain.w)+terrain.w)%terrain.w,ty=Math.max(0,Math.min(terrain.h-1,Math.floor((.5-lat/Math.PI)*terrain.h))),j=ty*terrain.w+tx,h=terrain.height[j],T=terrain.temperature[j];if((terrain.iceWater?.[j]||0)>1||h<sea&&T<273.15)c=[195,221,225];else if(h<sea&&terrain.waterVolume>0)c=[28,75+Math.max(0,24-(sea-h)/300),123];else{let f=Math.max(0,Math.min(1,(h-sea)/8000));c=[66+f*128,116-f*24,73+f*47]}}else if(gas){let band=.82+.17*Math.sin(lat*25+.7*Math.sin(lon*3)+grain*.5)+.09*Math.sin(lat*57);c=c.map(a=>a*band)}else if(isEarth){c=v>.35?[75+grain*35,130+grain*30,77]:[32,82+grain*20,150];if(Math.abs(lat)>1.24)c=[216,228,231]}else{let t=.78+.15*v+.1*grain;c=c.map(a=>a*t)}
const illumination=black?1:star?.7+.3*z:.12+.88*Math.max(0,dx*lx+dy*ly);const limb=black?1:.75+.25*z;for(let k=0;k<3;k++)data[i+k]=Math.max(0,Math.min(255,c[k]*illumination*limb));data[i+3]=255}return {width:N,height:N,data}}
return {shade,hash,N}
}
if(typeof module!=="undefined")module.exports=createVisual();
if(typeof window!=="undefined")window.AstraVisual=createVisual();
