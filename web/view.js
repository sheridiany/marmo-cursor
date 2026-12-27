// WebGL 2 renderer: skinned mesh -> resolved silhouette -> sticker outline.
(function(g){
'use strict'
const vs=`#version 300 es
layout(location=0) in vec3 pos;layout(location=1) in vec3 normal;
layout(location=2) in vec4 bones;layout(location=3) in vec4 weights;
layout(location=4) in float slot;layout(location=5) in vec4 fields;
uniform mat4 J[60];uniform vec4 view;
out vec3 N;out vec4 F;out float height;flat out int S;
void main(){
  mat4 m=J[int(bones.x)]; // most accessories and props are rigid
  if(weights.x!=1.)m=m*weights.x+J[int(bones.y)]*weights.y+J[int(bones.z)]*weights.z+J[int(bones.w)]*weights.w;
  vec3 p=(m*vec4(pos,1.)).xyz;
  gl_Position=vec4(p.x*view.x,((p.y-view.z)*view.w-p.z*view.y)*view.x,-.16*(p.z*view.w+p.y*view.y),1.);
  N=mat3(m)*normal;F=fields;S=int(slot+.5);height=p.y;
}`
const fs=`#version 300 es
precision highp float;
in vec3 N;in vec4 F;in float height;flat in int S;
uniform vec4 palette[20];uniform vec4 view;out vec4 result;
float edge(float f){float w=max(fwidth(f)*.8,.0015);return smoothstep(-w,w,f);}
void main(){
  if(height<-.035&&S!=13&&S!=14)discard;
  vec3 c=palette[S].rgb,n=normalize(N);
  if(S==0){
    c=mix(c,palette[2].rgb,edge(F.y));c=mix(c,palette[3].rgb,edge(F.z));
    c=mix(c,palette[1].rgb,smoothstep(-.035,.045,F.x));c=mix(c,palette[4].rgb,smoothstep(-.055,.065,F.w));
  }
  if(S<5||S==11||S==12||S==13){
    float k=clamp(dot(n,vec3(-.42,.76,.5))*.6+.5,0.,1.);
    float facing=abs(dot(n,vec3(0.,view.y,view.w)));
    c*=mix(vec3(.90,.865,.875),vec3(1.025,1.02,1.01),smoothstep(.12,.62,k));
    c*=mix(vec3(.89,.81,.77),vec3(1.),smoothstep(.03,.27,facing));
    float rim=(1.-smoothstep(.06,.54,facing))*smoothstep(-.3,.75,n.y);
    c=mix(c,vec3(1.,.965,.91),.18*rim);
    c*=.92+.08*smoothstep(.0,.26,height);
  }
  result=vec4(min(c,1.),1.);
}`
const quad=`#version 300 es
out vec2 uv;void main(){vec2 p=vec2(gl_VertexID==1?2.:0.,gl_VertexID==2?2.:0.);uv=p;gl_Position=vec4(p*2.-1.,0.,1.);}`
const cut=`#version 300 es
precision highp float;in vec2 uv;uniform sampler2D shape;uniform float r;uniform vec4 g;uniform float a;out vec4 result;
void main(){
  vec4 f=texture(shape,uv);float rim=f.a;
  if(f.a<.998&&r>0.)for(int i=0;i<16;i++){float a=6.2831853*float(i)/16.;vec2 d=vec2(cos(a),sin(a))*r;rim=max(rim,max(texture(shape,uv+d).a,texture(shape,uv+d*.55).a));}
  result=f+vec4(1.,.992,.965,1.)*rim*(1.-f.a);
  vec2 q=(uv-g.xy)/g.zw;result+=vec4(.10,.09,.08,1.)*a*exp(-1.9*dot(q,q))*(1.-result.a);
}`
g.marmotRenderer=function(cv=document.createElement('canvas')){
  const gl=cv.getContext('webgl2',{alpha:true,antialias:false,premultipliedAlpha:true,preserveDrawingBuffer:true})
  if(!gl)throw Error('WebGL 2 unavailable')
  function program(a,b){
    const p=gl.createProgram()
    for(const [t,s] of [[gl.VERTEX_SHADER,a],[gl.FRAGMENT_SHADER,b]]){const o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(o));gl.attachShader(p,o)}
    gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));return p
  }
  const main=program(vs,fs),post=program(quad,cut),u=(p,n)=>gl.getUniformLocation(p,n)
  const none=gl.createVertexArray(),ready=[]
  function load(k){ // an animal goes to the GPU the first time it is drawn
  const mesh=(g.MarmoMeshes[k]||g.marmoArrived(k)[k]);if(!mesh)return null
  const vao=gl.createVertexArray();gl.bindVertexArray(vao)
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,mesh.vertices,gl.STATIC_DRAW)
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(mesh.indices),gl.STATIC_DRAW)
  let off=0;[3,3,4,4,1,4].forEach((n,i)=>{gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,gl.FLOAT,false,76,off);off+=n*4})
  return ready[k]={vao,parts:mesh.parts,reach:mesh.reach,binds:g.MarmoRig.pets[k].binds}}
  // Pixels the picture can touch: every visible joint's reach, the outline and the shadow. The outline pass reads 33 texels a pixel.
  function box(pet,m,n,span,center,tilt,rim,shadow){
    const S=Math.sin(tilt),C=Math.cos(tilt);let x0=9,x1=-9,y0=9,y1=-9
    for(let i=0;i<pet.binds.length;i++){
      const o=i*16,r=pet.reach[i],long=Math.max(m[o]**2+m[o+1]**2+m[o+2]**2,m[o+4]**2+m[o+5]**2+m[o+6]**2,m[o+8]**2+m[o+9]**2+m[o+10]**2);if(!r||!long)continue
      const [a,b,c]=pet.binds[i],y=m[o+1]*a+m[o+5]*b+m[o+9]*c+m[o+13],z=m[o+2]*a+m[o+6]*b+m[o+10]*c+m[o+14],X=m[o]*a+m[o+4]*b+m[o+8]*c+m[o+12],Y=(y-center)*C-z*S,R=r*Math.sqrt(long)*1.02+rim*1.15
      x0=min(x0,X-R);x1=Math.max(x1,X+R);y0=min(y0,Y-R);y1=Math.max(y1,Y+R)
    }
    if(shadow){const [x,z,rx,rz]=shadow,y=-(center*C+z*S),h=rz*Math.max(.3,S/.286)*1.75;x0=min(x0,x-rx*1.75);x1=Math.max(x1,x+rx*1.75);y0=min(y0,y-h);y1=Math.max(y1,y+h)}
    const at=v=>Math.max(0,min(n,(v/span+.5)*n)),l=Math.floor(at(x0)),b=Math.floor(at(y0));return [l,b,Math.max(0,Math.ceil(at(x1))-l),Math.max(0,Math.ceil(at(y1))-b)]
  }
  const J=u(main,'J[0]'),P=u(main,'palette[0]'),V=u(main,'view'),R=u(post,'r'),G=u(post,'g'),A=u(post,'a')
  const colors=g.MarmoRig.palettes.map(p=>new Float32Array(p.flatMap(s=>[...s.match(/../g).map(c=>parseInt(c,16)/255),1])))
  const buffers=[]
  let size=0,ms,out,tex
  function resize(n){
    size=cv.width=cv.height=n
    if(ms){gl.deleteFramebuffer(ms);gl.deleteFramebuffer(out);gl.deleteTexture(tex);for(const b of buffers)gl.deleteRenderbuffer(b);buffers.length=0}
    ms=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,ms)
    const samples=min(4,gl.getParameter(gl.MAX_SAMPLES))
    for(const [f,a] of [[gl.RGBA8,gl.COLOR_ATTACHMENT0],[gl.DEPTH_COMPONENT24,gl.DEPTH_ATTACHMENT]]){const b=gl.createRenderbuffer();buffers.push(b);gl.bindRenderbuffer(gl.RENDERBUFFER,b);gl.renderbufferStorageMultisample(gl.RENDERBUFFER,samples,f,n,n);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,a,gl.RENDERBUFFER,b)}
    out=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,out);tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex)
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,n,n,0,gl.RGBA,gl.UNSIGNED_BYTE,null)
    for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.LINEAR)
    for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE)
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0)
  }
  const min=Math.min
  // matrices: 60 column-major mat4. Returns a canvas reused by the next call.
  return function(matrices,{size:n=512,span=4,center=1.25,tilt=.29,coat=0,outline=.062,shadow}={}){
    if(n!==size)resize(n)
    gl.bindFramebuffer(gl.FRAMEBUFFER,ms);gl.viewport(0,0,n,n);gl.enable(gl.DEPTH_TEST);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
    const k=g.MarmoRig.pet[coat],pet=ready[k]||load(k);if(pet){
    gl.useProgram(main);gl.bindVertexArray(pet.vao);gl.uniform4f(V,2/span,Math.sin(tilt),center,Math.cos(tilt))
    gl.uniformMatrix4fv(J,false,matrices);gl.uniform4fv(P,colors[coat]);
    let from=0,to=0;const flush=()=>{if(to>from)gl.drawElements(gl.TRIANGLES,to-from,gl.UNSIGNED_SHORT,from*2)}
    for(const [start,count,worn,joint] of pet.parts){ // neighbouring visible parts share one draw call
      if(worn&&worn!==coat+1)continue
      const o=joint*16;if(joint>=0&&!matrices[o]&&!matrices[o+1]&&!matrices[o+2])continue
      if(start!==to){flush();from=start}
      to=start+count
    }
    flush()}
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER,ms);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,out);gl.blitFramebuffer(0,0,n,n,0,0,n,n,gl.COLOR_BUFFER_BIT,gl.NEAREST)
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.disable(gl.DEPTH_TEST);gl.clear(gl.COLOR_BUFFER_BIT);if(pet){gl.enable(gl.SCISSOR_TEST);gl.scissor(...box(pet,matrices,n,span,center,tilt,outline,shadow))}
    gl.useProgram(post);gl.bindVertexArray(none);gl.bindTexture(gl.TEXTURE_2D,tex);gl.uniform1f(R,outline/span);
    if(shadow&&pet){const [x,z,rx,rz,a]=shadow;gl.uniform4f(G,.5+x/span,.5-(center*Math.cos(tilt)+z*Math.sin(tilt))/span,rx/span,rz/span*Math.max(.3,Math.sin(tilt)/.286));gl.uniform1f(A,a)}else{gl.uniform4f(G,0,0,1,1);gl.uniform1f(A,0)}gl.drawArrays(gl.TRIANGLES,0,3);gl.disable(gl.SCISSOR_TEST)
    return cv
  }
}
})(globalThis)
