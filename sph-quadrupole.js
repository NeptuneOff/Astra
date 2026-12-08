"use strict";
(function(){
// Experimental conservative symmetric quadrupole tree. Not a live backend.
// Expand the softened pair potential about both mass centres. Forces are
// derivatives of that same potential, including covariance derivatives.
// Tree acceptance remains the existing monopole criterion. The topology
// changes discretely, so long-run energy conservation still needs testing.
function quadrupole(root,p,G,theta=.45,ax=null,ay=null){
 let E=0,exact=0,approx=0;if(!root)return {E,exact,approx};
 if(!Number.isFinite(theta)||theta<0)throw Error("Invalid theta");
 if((ax===null)!==(ay===null))throw Error("Both acceleration arrays required");
 const {particleIds:ids,data:d,ranges:r,children:c,degree:g,used}=root;
 const cov=new Float64Array(used*3),local=ax?new Float64Array(used*5):null;
 // Central mass-weighted covariance; positive-semidefinite by construction.
 for(let a=used-1;a>=0;a--){
  const k=a*12,q=a*3,M=d[k],X=d[k+1],Y=d[k+2];let xx=0,xy=0,yy=0;
  if(g[a])for(let j=0;j<g[a];j++){const b=c[a*4+j],l=b*12,t=b*3,m=d[l],dx=d[l+1]-X,dy=d[l+2]-Y;xx+=m*(cov[t]+dx*dx);xy+=m*(cov[t+1]+dx*dy);yy+=m*(cov[t+2]+dy*dy)}
  else for(let j=r[a*2];j<r[a*2+1];j++){const b=p[ids[j]],dx=b[1]-X,dy=b[2]-Y;xx+=b[0]*dx*dx;xy+=b[0]*dx*dy;yy+=b[0]*dy*dy}
  cov[q]=xx/M;cov[q+1]=xy/M;cov[q+2]=yy/M
 }
 function pair(i,j){const a=p[i],b=p[j],dx=b[1]-a[1],dy=b[2]-a[2],soft=.2*(a[6]+b[6]),d2=dx*dx+dy*dy+soft*soft,rr=Math.sqrt(d2);E-=G*a[0]*b[0]/rr;exact++;if(ax){const f=G/(d2*rr);ax[i]+=f*b[0]*dx;ay[i]+=f*b[0]*dy;ax[j]-=f*a[0]*dx;ay[j]-=f*a[0]*dy}}
 function visit(a,b){
  const ak=a*12,bk=b*12,ac=a*4,bc=b*4,ar=a*2,br=b*2;
  if(a===b){if(!g[a]){for(let i=r[ar];i<r[ar+1];i++)for(let j=i+1;j<r[ar+1];j++)pair(ids[i],ids[j])}else for(let i=0;i<g[a];i++)for(let j=i;j<g[a];j++)visit(c[ac+i],c[ac+j]);return}
  const dx=d[bk+1]-d[ak+1],dy=d[bk+2]-d[ak+2],d2=dx*dx+dy*dy,size=d[ak+9]+d[bk+9];
  if(theta>0&&d2>0&&size*size<theta*theta*d2&&d2>4*(d[ak+4]+d[bk+4])**2){
   const M=d[ak],N=d[bk],soft=.2*(d[ak+3]+d[bk+3]),s2=d2+soft*soft,R=Math.sqrt(s2),i3=1/(s2*R),i5=i3/s2,i7=i5/s2,aq=a*3,bq=b*3;
   const xx=cov[aq]+cov[bq],xy=cov[aq+1]+cov[bq+1],yy=cov[aq+2]+cov[bq+2],trace=xx+yy,cx=xx*dx+xy*dy,cy=xy*dx+yy*dy,Q=dx*cx+dy*cy;
   E+=G*M*N*(-1/R+.5*(trace*i3-3*Q*i5));approx++;
   if(local){
    // Gradient w.r.t. separation; opposite net forces on the two nodes.
    const fx=G*(dx*i3+.5*(-3*trace*dx*i5-6*cx*i5+15*Q*dx*i7)),fy=G*(dy*i3+.5*(-3*trace*dy*i5-6*cy*i5+15*Q*dy*i7));
    // Covariance gradient supplies the reciprocal tidal torques. Each
    // node's field is affine about its mass centre, propagated below.
    const txx=-G*(i3-3*dx*dx*i5),txy=G*3*dx*dy*i5,tyy=-G*(i3-3*dy*dy*i5),al=a*5,bl=b*5;
    local[al]+=N*fx;local[al+1]+=N*fy;local[al+2]+=N*txx;local[al+3]+=N*txy;local[al+4]+=N*tyy;
    local[bl]-=M*fx;local[bl+1]-=M*fy;local[bl+2]+=M*txx;local[bl+3]+=M*txy;local[bl+4]+=M*tyy
   }
   return
  }
  if(!g[a]&&!g[b]){for(let i=r[ar];i<r[ar+1];i++)for(let j=r[br];j<r[br+1];j++)pair(ids[i],ids[j])}else if(g[a]&&(!g[b]||d[ak+9]>=d[bk+9]))for(let k=0;k<g[a];k++)visit(c[ac+k],b);else for(let k=0;k<g[b];k++)visit(a,c[bc+k])
 }
 visit(0,0);
 if(local){
  function spread(a,x,y,xx,xy,yy){
   const k=a*12,l=a*5,X=d[k+1],Y=d[k+2];x+=local[l];y+=local[l+1];xx+=local[l+2];xy+=local[l+3];yy+=local[l+4];
   if(g[a])for(let j=0;j<g[a];j++){const b=c[a*4+j],dx=d[b*12+1]-X,dy=d[b*12+2]-Y;spread(b,x+xx*dx+xy*dy,y+xy*dx+yy*dy,xx,xy,yy)}
   else for(let j=r[a*2];j<r[a*2+1];j++){const i=ids[j],dx=p[i][1]-X,dy=p[i][2]-Y;ax[i]+=x+xx*dx+xy*dy;ay[i]+=y+xy*dx+yy*dy}
  }
  spread(0,0,0,0,0,0)
 }
 return {E,exact,approx}
}


// Embedded strict Float64 binary, built from tools/sph-quadrupole.c with clang 17, -ffreestanding and -ffp-contract=off.
const BINARY="AGFzbQEAAAABJgNgEn9/f39/f39/f39/f39/f3x8fwBgA39/fwBgB39/fHx8fHwAAwQDAAECBQMBAAMGDwJ/AUGAiAgLfwBBgIgICwcqAwZtZW1vcnkCAA9xdWFkcnVwb2xlX2ZsYXQAAAtfX2hlYXBfYmFzZQMBCrwfA4MIAgN/B3wjgICAgABB8ABrIhIkgICAgAAgEiARNgJoIBJCADcDYCASQgA3A1ggEkIANwNQIBIgEDkDSCASIA85A0AgEiAONgI4IBIgDTYCNCASIAs2AjAgEiAKNgIsIBIgCTYCKCASIAg2AiQgEiAHNgIgIBIgBjYCHCASIAI2AhggEiAFNgIUIBIgBDYCECASIAM2AgwgEiABNgIIAkACQAJAAkAgAEUNACAAQQR0IARqQXBqIRMgACEUA0AgAiAUQX9qIhRB4ABsaiIEKwMAIRUgBEEQaisDACEWIARBCGorAwAhFwJAAkAgBSAUai0AACIJRQ0ARAAAAAAAAAAAIRggEyEERAAAAAAAAAAAIRlEAAAAAAAAAAAhGgNAIBogAiAEKAIAIgpB4ABsaiILKwMAIhAgC0EQaisDACAWoSIPIA+iIA0gCkEYbGoiCkEQaisDAKCioCEaIBkgECALQQhqKwMAIBehIhsgD6IgCkEIaisDAKCioCEZIBggECAbIBuiIAorAwCgoqAhGCAEQQRqIQQgCUF/aiIJDQAMAgsLRAAAAAAAAAAAIRpEAAAAAAAAAAAhGUQAAAAAAAAAACEYIAMgFEEDdGoiBEEEaigCACILIAQoAgAiBE0NACALIARrIQogASAEQQJ0aiEERAAAAAAAAAAAIRhEAAAAAAAAAAAhGUQAAAAAAAAAACEaA0AgGiAIIAQoAgBBA3QiC2orAwAgFqEiECAQIAYgC2orAwAiD6KioCEaIBkgECAHIAtqKwMAIBehIhsgD6IiD6KgIRkgGCAbIA+ioCEYIARBBGohBCAKQX9qIgoNAAsLIA0gFEEYbGoiBCAYIBWjOQMAIARBEGogGiAVozkDACAEQQhqIBkgFaM5AwAgE0FwaiETIBQNAAsgEUUNASAARQ0CIABBBWwiBEEBIARBAUsbIglBB3EhC0EAIQoCQCAEQQhJDQAgCUF4cSEJQQAhCiAOIQQDQCAEQgA3AwAgBEE4akIANwMAIARBMGpCADcDACAEQShqQgA3AwAgBEEgakIANwMAIARBGGpCADcDACAEQRBqQgA3AwAgBEEIakIANwMAIARBwABqIQQgCSAKQQhqIgpHDQALCyALRQ0CIA4gCkEDdGohBANAIARCADcDACAEQQhqIQQgC0F/aiILDQAMAwsLIBENAQsgEkEIakEAQQAQgYCAgAAMAQsgEkEIakEAQQAQgYCAgAAgEkEIakEARAAAAAAAAAAARAAAAAAAAAAARAAAAAAAAAAARAAAAAAAAAAARAAAAAAAAAAAEIKAgIAACyAMIBIrA1A5AwAgDCASKQNYujkDCCAMIBIpA2C6OQMQIBJB8ABqJICAgIAAC+wTBg9/AX4DfAJ/DHwCfyABQQF0IQMgACgCDCIEIAFqLQAAIQUCQAJAIAEgAkcNAAJAIAVFDQAgAUEEdCEDQQAhAiABQQJ0QQJ0IQYDQCADIQQgAiEBA0AgACAAKAIIIgcgBmogAkECdGooAgAgByAEaigCABCBgICAACAEQQRqIQQgAUEBaiIBIAVJDQALIANBBGohAyACQQFqIgIgBUcNAAwDCwsgACgCBCADQQJ0aiIEKAIAIgggBEEEaigCACIDTw0BIAhBAnRBBGohCQNAAkAgCCIEQQFqIgggA08NACAAKAIUIgogACgCACIBIARBAnRqKAIAQQN0IgRqIQsgACgCICIMIARqIQ0gACgCHCIOIARqIQ8gACgCGCIQIARqIREgACkDUCESAkACQCAAKAJgDQAgASAJaiEBIAArA0ghEyAAKwM4IRQgCCEHA0AgACATIAogASgCAEEDdCIEaisDACALKwMAIBSioiAQIARqKwMAIBErAwChIhUgFaIgDiAEaisDACAPKwMAoSIVIBWioCANKwMAIAwgBGorAwCgRJqZmZmZmck/oiIVIBWioJ+joSITOQNIIAFBBGohASASQgF8IRIgB0EBaiIHIANJDQAMAgsLIAEgCWohASAAKAIoIhYgBGohByAAKAIkIhcgBGohAiAIIQUDQCAAIAArA0ggCiABKAIAQQN0IgRqKwMAIhQgCysDACIYIAArAzgiGaKiIBAgBGorAwAgESsDAKEiEyAToiAOIARqKwMAIA8rAwChIhUgFaKgIA0rAwAgDCAEaisDAKBEmpmZmZmZyT+iIhogGqKgIhqfIhujoTkDSCACIBMgFCAZIBogG6KjIhmiIhSiIAIrAwCgOQMAIAcgFSAUoiAHKwMAoDkDACAXIARqIgYgBisDACATIBggGaIiFKKhOQMAIBYgBGoiBCAEKwMAIBUgFKKhOQMAIAFBBGohASASQgF8IRIgBUEBaiIFIANJDQALCyAAIBI3A1ALIAlBBGohCSAIIANGDQIMAAsLIAQgAmotAAAhByAAKAIQIgogAUEMbCILQQN0aiEEIAogAkEMbCIMQQN0aiEGAkAgACsDQCIURAAAAAAAAAAAZEUNACAGQQhqKwMAIARBCGorAwChIhMgE6IgBkEQaisDACAEQRBqKwMAoSIVIBWioCIYRAAAAAAAAAAAZEUNACAEQcgAaisDACAGQcgAaisDAKAiGSAZoiAYIBQgFKKiY0UNACAYIARBIGorAwAgBkEgaisDAKAiFCAUokQAAAAAAAAQQKJkRQ0AIAAgACkDWEIBfDcDWCAAIAArA0ggBisDACIZIAQrAwAiGiAAKwM4IhyiokQAAAAAAADwPyAYIAogC0EDdGpBGGorAwAgCiAMQQN0akEYaisDAKBEmpmZmZmZyT+iIhQgFKKgIhsgG58iHaKjIhggACgCLCIHIAFBGGxqIgQrAwAgByACQRhsaiIHKwMAoCIeIARBEGorAwAgB0EQaisDAKAiH6AiIKIgGCAboyIUIBMgEyAeoiAVIARBCGorAwAgB0EIaisDAKAiHqKgIiGiIBUgEyAeoiAVIB+ioCIeoqAiH0QAAAAAAAAIwKKioEQAAAAAAADgP6JEAAAAAAAA8D8gHaOhoqA5A0ggACgCYEUNASAAKAIwIgAgAUEobGoiBEEYaiIBIBkgFCAVIBMgHEQAAAAAAAAIQKKioqIiHaIgASsDAKA5AwAgBEEQaiIBIBkgGCATIBNEAAAAAAAACMCioiAUoqAgHJoiIqIiI6IgASsDAKA5AwAgBEEgaiIBIBkgGCAVIBVEAAAAAAAACMCioiAUoqAgIqIiIqIgASsDAKA5AwAgBCAZIBwgEyAYoiAUIBMgIEQAAAAAAAAIwKIiIKKiIBQgIUQAAAAAAAAYQKKioSAUIBujIhsgEyAfRAAAAAAAAC5AoiIfoqKgRAAAAAAAAOA/oqCiIhOiIAQrAwCgOQMAIARBCGoiBCAZIBwgFSAYoiAUIBUgIKKiIBQgHkQAAAAAAAAYQKKioSAbIBUgH6KioEQAAAAAAADgP6KgoiIVoiAEKwMAoDkDACAAIAJBKGxqIgRBCGoiACAAKwMAIBogFaKhOQMAIARBEGoiACAaICOiIAArAwCgOQMAIARBGGoiACAaIB2iIAArAwCgOQMAIARBIGoiACAaICKiIAArAwCgOQMAIAQgBCsDACAaIBOioTkDAA8LAkAgBSAHckH/AXENACAAKAIEIgEgA0ECdGoiBCgCACIXIARBBGooAgAiCE8NASABIAJBAXRBAnRqIgRBBGooAgAiASAEKAIAIgRNDQEgACkDUCESIAAoAhQhAyAAKAIgIQogACgCHCELIAAoAhghDCAAKAIAIQkCQAJAIAAoAmANACABIARrIQ4gCSAEQQJ0aiEPIAArA0ghEyAAKwM4IRQDQCADIAkgF0ECdGooAgBBA3QiBGohAiAKIARqIQUgCyAEaiEGIAwgBGohDSAPIQEgDiEHA0AgACATIAMgASgCAEEDdCIEaisDACACKwMAIBSioiAMIARqKwMAIA0rAwChIhUgFaIgCyAEaisDACAGKwMAoSIVIBWioCAFKwMAIAogBGorAwCgRJqZmZmZmck/oiIVIBWioJ+joSITOQNIIAFBBGohASASQgF8IRIgB0F/aiIHDQALIBdBAWoiFyAIRw0ADAILCyABIARrISQgCSAEQQJ0aiElIAAoAighDSAAKAIkIQ4DQCANIAkgF0ECdGooAgBBA3QiBGohByAOIARqIQIgAyAEaiEPIAogBGohECALIARqIREgDCAEaiEWICUhASAkIQUDQCAAIAArA0ggAyABKAIAQQN0IgRqKwMAIhQgDysDACIYIAArAzgiGaKiIAwgBGorAwAgFisDAKEiEyAToiALIARqKwMAIBErAwChIhUgFaKgIBArAwAgCiAEaisDAKBEmpmZmZmZyT+iIhogGqKgIhqfIhujoTkDSCACIBMgFCAZIBogG6KjIhmiIhSiIAIrAwCgOQMAIAcgFSAUoiAHKwMAoDkDACAOIARqIgYgBisDACATIBggGaIiFKKhOQMAIA0gBGoiBCAEKwMAIBUgFKKhOQMAIAFBBGohASASQgF8IRIgBUF/aiIFDQALIBdBAWoiFyAIRw0ACwsgACASNwNQDwsCQAJAIAVFDQACQCAHRQ0AIARByABqKwMAIAZByABqKwMAZkUNAgsgAUEEdCEEA0AgACAAKAIIIARqKAIAIAIQgYCAgAAgBEEEaiEEIAVBf2oiBQ0ADAMLCyAHRQ0BCyACQQR0IQQDQCAAIAEgACgCCCAEaigCABCBgICAACAEQQRqIQQgB0F/aiIHDQALCwvGAwMBfwR8BX8gACgCMCABQShsaiIHKwMAIAKgIQggB0EgaisDACAGoCEGIAdBGGorAwAgBaAhAiAHQRBqKwMAIASgIQUgB0EIaisDACADoCEJIAAoAhAgAUHgAGxqIgdBEGorAwAhCiAHQQhqKwMAIQsCQAJAIAAoAgwgAWotAABFDQAgAUEEdCEHQQAhDANAIAAgACgCCCAHaigCACINIAggBSAAKAIQIA1B4ABsaiINQQhqKwMAIAuhIgSioCACIA1BEGorAwAgCqEiA6KgIAkgAiAEoqAgBiADoqAgBSACIAYQgoCAgAAgB0EEaiEHIAxBAWoiDCAAKAIMIAFqLQAASQ0ADAILCyAAKAIEIAFBA3RqIgdBBGooAgAiDCAHKAIAIgdNDQAgDCAHayEMIAAoAgAgB0ECdGohByAAKAIoIQEgACgCJCEOIAAoAhwhDyAAKAIYIRADQCAOIAcoAgBBA3QiAGoiDSANKwMAIAggBSAQIABqKwMAIAuhIgSioCACIA8gAGorAwAgCqEiA6KgoDkDACABIABqIgAgCSACIASioCAGIAOioCAAKwMAoDkDACAHQQRqIQcgDEF/aiIMDQALCws=";
function createQuadrupoleFromBytes(bytes){
 const {memory,__heap_base,quadrupole_flat}=new WebAssembly.Instance(new WebAssembly.Module(bytes)).exports;
 const stats=new Float64Array(3);
 function run(root,columns,ax,ay,G,theta=.45){
  if(!root)return {E:0,exact:0,approx:0};const n=columns.m.length,used=root.used,force=ax!==null;
  if(n>131072||!Number.isFinite(theta)||theta<0||(ax===null)!==(ay===null)||root.particleIds.length!==n||[columns.x,columns.y,columns.h].some(a=>a.length!==n)||(force&&(ax.length!==n||ay.length!==n)))throw Error("Invalid quadrupole layout");
  let cursor=Number(__heap_base.value),off=[];
  const arr=[root.particleIds,root.data.subarray(0,used*12),root.ranges.subarray(0,used*2),root.children.subarray(0,used*4),root.degree.subarray(0,used),columns.m,columns.x,columns.y,columns.h,ax||new Float64Array(0),ay||new Float64Array(0),stats];
  const reserve=bytes=>{cursor=Math.ceil(cursor/8)*8;const ptr=cursor;cursor+=bytes;return ptr};
  for(const a of arr)off.push(reserve(a.byteLength));const cov=reserve(used*3*8),local=reserve(force?used*5*8:0),pages=Math.ceil(cursor/65536);
  if(pages>memory.buffer.byteLength/65536)memory.grow(pages-memory.buffer.byteLength/65536);
  const views=arr.map((a,i)=>new a.constructor(memory.buffer,off[i],a.length));for(let i=0;i<arr.length;i++)views[i].set(arr[i]);
  quadrupole_flat(used,...off,cov,local,G,theta,Number(force));
  const [E,exact,approx]=views[11];if(!Number.isFinite(E)||!Number.isSafeInteger(exact)||!Number.isSafeInteger(approx)||exact<0||approx<0||!views[9].every(Number.isFinite)||!views[10].every(Number.isFinite))throw Error("Nonfinite compiled quadrupole");
  if(force){ax.set(views[9]);ay.set(views[10])}return {E,exact,approx}
 }
 return {run}
}

function createQuadrupole(){return createQuadrupoleFromBytes(Uint8Array.from(atob(BINARY),c=>c.charCodeAt(0)))}
const api={quadrupole,createQuadrupole,createQuadrupoleFromBytes};if(typeof module!=="undefined")module.exports=api;if(typeof window!=="undefined")window.AstraQuadrupole=api;
})();
