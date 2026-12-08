"use strict";
// A visual isodensity surface, not a physical capillary force.
(function(){
 const VERT=`#version 300 es
 precision highp float;
 layout(location=0) in vec3 disk;
 layout(location=1) in vec4 tint;
 uniform vec2 viewport;
 out vec2 uv;out vec4 col;
 void main(){vec2 corner=vec2(float((gl_VertexID&1)*2-1),float((gl_VertexID>>1)*2-1));uv=corner;col=tint;vec2 p=disk.xy+corner*disk.z;gl_Position=vec4(p.x/viewport.x*2.0-1.0,1.0-p.y/viewport.y*2.0,0,1);}`;
 const SPLAT=`#version 300 es
 precision highp float;in vec2 uv;in vec4 col;out vec4 outColor;
 void main(){float r2=dot(uv,uv);if(r2>=1.0)discard;float k=1.0-r2;float d=k*k*col.a;outColor=vec4(col.rgb*d,d);}`;
 const QUAD=`#version 300 es
 precision highp float;out vec2 uv;
 void main(){vec2 p=vec2(float((gl_VertexID&1)*2-1),float((gl_VertexID>>1)*2-1));uv=p*.5+.5;gl_Position=vec4(p,0,1);}`;
 const SURFACE=`#version 300 es
 precision highp float;in vec2 uv;out vec4 outColor;uniform sampler2D field;uniform vec2 pixel;uniform float threshold;
 void main(){vec4 s=texture(field,uv);float d=s.a;if(d<.003){outColor=vec4(0);return;}float edge=smoothstep(threshold*.56,threshold*1.35,d);
 float x=texture(field,uv+vec2(pixel.x,0)).a-texture(field,uv-vec2(pixel.x,0)).a;float y=texture(field,uv+vec2(0,pixel.y)).a-texture(field,uv-vec2(0,pixel.y)).a;
 vec3 n=normalize(vec3(-x*8.0,-y*8.0,1.0));float light=.83+.24*dot(n,normalize(vec3(-.5,.65,1.0)));
 vec3 color=clamp(s.rgb/max(d,.003),0.0,1.0)*light;float alpha=max(edge,min(.28,d*1.25));outColor=vec4(color,alpha);}`;
 const materials=window.AstraFluid.materials.map(q=>[1,3,5].map(i=>parseInt(q.color.slice(i,i+2),16)/255));
 function thermal(x){const h=(1-Math.max(0,Math.min(1,x)))*220/60,c=.9*(1-Math.abs(2*.6-1)),z=c*(1-Math.abs(h%2-1)),m=.6-c/2;let rgb=h<1?[c,z,0]:h<2?[z,c,0]:h<3?[0,c,z]:[0,z,c];return rgb.map(v=>v+m)}
 const heat=Array.from({length:64},(_,i)=>thermal(i/63));
 class Surface{
 constructor(){this.canvas=document.createElement("canvas");const g=this.gl=this.canvas.getContext("webgl2",{alpha:true,premultipliedAlpha:false,antialias:false,depth:false,stencil:false,preserveDrawingBuffer:false,powerPreference:"low-power"});if(!g)throw Error("WebGL2 indisponible");const ext=g.getExtension("WEBGL_debug_renderer_info"),name=ext?g.getParameter(ext.UNMASKED_RENDERER_WEBGL):"";this.software=/swiftshader|llvmpipe|software|lavapipe/i.test(name);this.floatField=!!g.getExtension("EXT_color_buffer_float");this.lost=false;this.canvas.addEventListener("webglcontextlost",e=>{e.preventDefault();this.lost=true});this.canvas.addEventListener("webglcontextrestored",()=>{this.lost=true});this.data=new Float32Array(window.AstraFluid.MAX*7);
 const shader=(type,source)=>{const s=g.createShader(type);g.shaderSource(s,source);g.compileShader(s);if(!g.getShaderParameter(s,g.COMPILE_STATUS))throw Error(g.getShaderInfoLog(s));return s};
 const program=(v,f)=>{const p=g.createProgram(),a=shader(g.VERTEX_SHADER,v),b=shader(g.FRAGMENT_SHADER,f);g.attachShader(p,a);g.attachShader(p,b);g.linkProgram(p);g.deleteShader(a);g.deleteShader(b);if(!g.getProgramParameter(p,g.LINK_STATUS))throw Error(g.getProgramInfoLog(p));return p};
 this.splat=program(VERT,SPLAT);this.shade=program(QUAD,SURFACE);this.viewport=g.getUniformLocation(this.splat,"viewport");this.pixel=g.getUniformLocation(this.shade,"pixel");this.threshold=g.getUniformLocation(this.shade,"threshold");this.sampler=g.getUniformLocation(this.shade,"field");this.buf=g.createBuffer();this.vao=g.createVertexArray();g.bindVertexArray(this.vao);g.bindBuffer(g.ARRAY_BUFFER,this.buf);g.bufferData(g.ARRAY_BUFFER,this.data.byteLength,g.DYNAMIC_DRAW);g.enableVertexAttribArray(0);g.vertexAttribPointer(0,3,g.FLOAT,false,28,0);g.vertexAttribDivisor(0,1);g.enableVertexAttribArray(1);g.vertexAttribPointer(1,4,g.FLOAT,false,28,12);g.vertexAttribDivisor(1,1);this.quad=g.createVertexArray();this.texture=g.createTexture();this.fbo=g.createFramebuffer();this.w=0;this.h=0;
 }
 resize(w,h){if(w===this.w&&h===this.h)return;const g=this.gl;this.w=this.canvas.width=w;this.h=this.canvas.height=h;g.bindTexture(g.TEXTURE_2D,this.texture);g.texImage2D(g.TEXTURE_2D,0,this.floatField?g.RGBA16F:g.RGBA8,w,h,0,g.RGBA,this.floatField?g.HALF_FLOAT:g.UNSIGNED_BYTE,null);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.LINEAR);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MAG_FILTER,g.LINEAR);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE);g.bindFramebuffer(g.FRAMEBUFFER,this.fbo);g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0,g.TEXTURE_2D,this.texture,0);if(g.checkFramebufferStatus(g.FRAMEBUFFER)!==g.FRAMEBUFFER_COMPLETE){if(this.floatField){this.floatField=false;this.w=this.h=0;return this.resize(w,h)}throw Error("Surface GPU indisponible")}g.bindFramebuffer(g.FRAMEBUFFER,null)}
 draw(p,cam,w,h,ratio,options){if(this.lost)throw Error("Contexte graphique perdu");const g=this.gl,scale=Math.min(1,ratio)* (options.eco?.65:.85);this.resize(Math.max(1,Math.round(w*scale)),Math.max(1,Math.round(h*scale)));let n=0;const cs=Math.cos(cam.angle)*cam.s,sn=Math.sin(cam.angle)*cam.s,xx=w/2,yy=h/2,join=options.join??1,threshold=.26,visualFrom=options.motion?.from,visualAlpha=options.motion?.alpha??1;
 for(let i=0;i<p.length;i+=10){const j=i/5,wx=visualFrom?visualFrom[j]+(p[i+1]-visualFrom[j])*visualAlpha:p[i+1],wy=visualFrom?visualFrom[j+1]+(p[i+2]-visualFrom[j+1])*visualAlpha:p[i+2],dx=wx-cam.x,dy=wy-cam.y,x=xx+dx*cs+dy*sn,y=yy+dx*sn-dy*cs,r=Math.max(.85,Math.min(120,p[i+6]*cam.s*(.65+.55*join)));if(x+r<0||x-r>w||y+r<0||y-r>h)continue;const c=options.color==="heat"?heat[Math.round(Math.min(1,p[i+5]/p[i+8]*4)*63)]:materials[p[i+9]],k=n*7;this.data[k]=x;this.data[k+1]=y;this.data[k+2]=r;this.data[k+3]=c[0];this.data[k+4]=c[1];this.data[k+5]=c[2];this.data[k+6]=.36;n++}
 g.viewport(0,0,this.w,this.h);g.bindFramebuffer(g.FRAMEBUFFER,this.fbo);g.clearColor(0,0,0,0);g.clear(g.COLOR_BUFFER_BIT);g.enable(g.BLEND);g.blendFunc(g.ONE,g.ONE);g.useProgram(this.splat);g.uniform2f(this.viewport,w,h);g.bindVertexArray(this.vao);g.bindBuffer(g.ARRAY_BUFFER,this.buf);g.bufferSubData(g.ARRAY_BUFFER,0,this.data.subarray(0,n*7));g.drawArraysInstanced(g.TRIANGLE_STRIP,0,4,n);
 g.bindFramebuffer(g.FRAMEBUFFER,null);g.disable(g.BLEND);g.clear(g.COLOR_BUFFER_BIT);g.useProgram(this.shade);g.activeTexture(g.TEXTURE0);g.bindTexture(g.TEXTURE_2D,this.texture);g.uniform1i(this.sampler,0);g.uniform2f(this.pixel,1/this.w,1/this.h);g.uniform1f(this.threshold,threshold);g.bindVertexArray(this.quad);g.drawArrays(g.TRIANGLE_STRIP,0,4);return n
 }
 }
 window.AstraSurface=Surface;
})();