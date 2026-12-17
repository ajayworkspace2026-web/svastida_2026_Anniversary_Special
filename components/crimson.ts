// Renderer for the bundled single-mesh GLB, with float attributes and ushort indices.
export async function mountCrimson(canvas: HTMLCanvasElement, signal: AbortSignal, look = "crimson") {
  const gl = canvas.getContext("webgl2", { alpha: true, antialias: true });

  const response = await fetch(`/atelier/${look}.glb`, {signal});
  if (!response.ok) return;
  const file = await response.arrayBuffer();
  const size = new DataView(file).getUint32(12, true);
  const model = JSON.parse(new TextDecoder().decode(new Uint8Array(file,20,size)));
  function bytes(index: number) {
    const view = model.bufferViews[index];
    return new Uint8Array(file,28+size+view.byteOffset,view.byteLength);
  }
  const bitmap = await createImageBitmap(new Blob([bytes(4)],{type:"image/jpeg"}));
  if (signal.aborted) { bitmap.close(); return; }
  // The exported morph basis has a neutral weight of 0.2 per fabric panel.
  const floats=(i:number)=>new Float32Array(bytes(i).slice().buffer);
  const base=floats(0), pos=base.slice();
  const [skirt,front,back]=[5,6,7].map(floats);
  // Eight coupled torsion springs per panel. Pin the waist and shoulder,
  // interpolate along the cloth and let the hem lag behind the upper folds.
  const bands=8, count=3*bands;
  const q=new Float32Array(count), velocity=new Float32Array(count);
  const stiffness=look==="Neelambari"?1.18:look==="Radha" ? .88:1;
  const masks=[skirt,front,back];
  const band=new Int16Array(pos.length/3).fill(-1);
  const fraction=new Float32Array(band.length);
  for(let j=0;j<band.length;j++){
    const i=j*3;
    for(let panel=0;panel<3;panel++){
      const delta=masks[panel];
      if(!(delta[i]||delta[i+1]||delta[i+2]))continue;
      const t=Math.max(0,Math.min(1,((panel ? .686:.347)-base[i+1])/(panel?1.2:1.11)));
      const k=Math.min(bands-2,Math.floor(t*(bands-1)));
      band[j]=panel*bands+k;
      fraction[j]=t*(bands-1)-k;
      for(let a=i;a<i+3;a++)base[a]+=.2*delta[a];
    }
  }
  pos.set(base);
  let flare=0;
  function integrate(step:number, acceleration:number, speed:number){
    flare+=(Math.min(.042,speed*speed*.0018)-flare)*step*6;
    for(let i=0;i<count;i++){
      const k=i%bands;
      if(!k)continue;
      const w=(i<bands?11:i<2*bands?8:7)*stiffness;
      const coupling=145*(q[i-1]+(k===bands-1?q[i]:q[i+1])-2*q[i]);
      velocity[i]+=step*(coupling-.54*acceleration*k/7-w*w*q[i]-.83*w*velocity[i]);
    }
    for(let i=0;i<count;i++){
      q[i]=Math.max(-.16,Math.min(.16,q[i]+step*velocity[i]));
      if(Math.abs(q[i])>=.16)velocity[i]=0;
    }
  }
  function deform(){
    for(let j=0;j<band.length;j++){
      const b=band[j];
      if(b<0)continue;
      const i=j*3, d=masks[Math.floor(b/bands)];
      const twist=q[b]+fraction[j]*(q[b+1]-q[b]);
      const lift=flare*((b%bands+fraction[j])/7)**2;
      pos[i]=base[i]*(1+lift)+twist*d[i];
      pos[i+1]=base[i+1]+twist*d[i+1]+.22*lift;
      pos[i+2]=base[i+2]*(1+lift)+twist*d[i+2];
    }
  }
  let render: (angle:number) => void;
  if (!gl) {
    render = softwareViewer(canvas,bytes,bitmap,pos);
  } else {
    const program = gl.createProgram()!;
    for (const [type,source] of [
      [gl.VERTEX_SHADER, `#version 300 es
      layout(location=0) in vec3 pos;
      layout(location=1) in vec3 normal;
      layout(location=2) in vec2 uv;
      uniform vec2 scale;
      uniform float angle;
      out vec2 tex;
      out float light;
      void main(){
        float c=cos(angle),s=sin(angle);
        mat3 rot=mat3(c,0.,-s,0.,1.,0.,s,0.,c);
        vec3 p=rot*pos;
        gl_Position=vec4(p.xy*scale,-p.z,1.);
        tex=uv;
        light=.79+.24*max(0.,dot(rot*normal,normalize(vec3(-.32,.4,1.))));
      }`],
      [gl.FRAGMENT_SHADER, `#version 300 es
      precision mediump float;
      uniform sampler2D fabric;
      in vec2 tex;
      in float light;
      out vec4 color;
      void main(){color=vec4(texture(fabric,tex).rgb*light,1.);}`]
    ] as const) {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader,source);
      gl.compileShader(shader);
      gl.attachShader(program,shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program,gl.LINK_STATUS)) {bitmap.close();gl.deleteProgram(program);return;}
    gl.useProgram(program);
    const buffers=[3,3,2,0].map((width,i)=>{
      const buffer=gl.createBuffer();
      const target=width?gl.ARRAY_BUFFER:gl.ELEMENT_ARRAY_BUFFER;
      gl.bindBuffer(target,buffer);
      gl.bufferData(target,bytes(i),gl.STATIC_DRAW);
      if(width){
        gl.enableVertexAttribArray(i);
        gl.vertexAttribPointer(i,width,gl.FLOAT,false,0,0);
      }
      return buffer;
    });
    const texture=gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D,texture);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,bitmap);
    bitmap.close();
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.enable(gl.DEPTH_TEST);
    const angle=gl.getUniformLocation(program,"angle");
    const scale=gl.getUniformLocation(program,"scale");
  
    render=(rotation:number)=>{
      const ratio=Math.min(devicePixelRatio,2);
      const w=Math.round(canvas.clientWidth*ratio), h=Math.round(canvas.clientHeight*ratio);
      if(!w||!h)return;
      if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
      gl.bindBuffer(gl.ARRAY_BUFFER,buffers[0]);
      gl.bufferSubData(gl.ARRAY_BUFFER,0,pos);
      gl.viewport(0,0,w,h);
      const fit=Math.min(1.23*h,1.61*w);
      gl.uniform2f(scale,fit/w,fit/h);
      gl.uniform1f(angle,rotation);
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      gl.drawElements(gl.TRIANGLES,model.accessors[3].count,gl.UNSIGNED_SHORT,0);
    };
    signal.addEventListener("abort",()=>{
    buffers.forEach(buffer=>gl.deleteBuffer(buffer));
    gl.deleteTexture(texture);
    gl.deleteProgram(program);
    },{once:true});
  }
  let rotation=0, actual=0, speed=0, last=0, frame=0;
  const reduced=window.matchMedia("(prefers-reduced-motion: reduce)");
  function draw(){
    if(!frame) frame=requestAnimationFrame(tick);
  }
  function tick(now:number){
    frame=0;
    let dt=Math.min(.06,(now-last)/1000);
    last=now;
    while(dt>0){
      const step=Math.min(1/120,dt);
      dt-=step;
      const acceleration=Math.min(48,Math.max(-48,130*(rotation-actual)-22*speed));
      speed+=acceleration*step;
      actual+=speed*step;
      integrate(step,acceleration,speed);
    }
    if(!reduced.matches && (Math.abs(rotation-actual)+Math.abs(speed)>.0002 ||
       flare>.0001 || q.some((v,i)=>Math.abs(v)+Math.abs(velocity[i])>.0004))) draw();
    else {
      actual=rotation;
      speed=0;
      flare=0; q.fill(0);
      velocity.fill(0);
    }
    deform();
    render(actual);
  }
  function reset(){
    if(look!=="crimson"){rotation=Math.round(actual/(2*Math.PI))*2*Math.PI;draw();return;}
    rotation=actual=speed=0;
    flare=0; q.fill(0);
    velocity.fill(0);
    draw();
  }
  canvas.addEventListener("atelier-back",()=>{
    rotation=Math.PI+Math.round((actual-Math.PI)/(2*Math.PI))*2*Math.PI;
    draw();
  },{signal});
  canvas.addEventListener("atelier-front",reset,{signal});
  const resize=new ResizeObserver(draw);
  resize.observe(canvas);
  let start=0;
  canvas.addEventListener("pointerdown",e=>{
    start=e.clientX;
    canvas.setPointerCapture(e.pointerId);
  },{signal});
  canvas.addEventListener("pointermove",e=>{
    if(!canvas.hasPointerCapture(e.pointerId))return;
    rotation+=(e.clientX-start)*5/canvas.clientWidth;
    start=e.clientX;
    draw();
  },{signal});
  canvas.addEventListener("keydown",e=>{
    if(!["ArrowLeft","ArrowRight","Home"].includes(e.key))return;
    e.preventDefault();
    if(e.key==="Home")return reset();
    rotation+=(e.key==="ArrowLeft"?-1:1)*Math.PI/12;
    draw();
  },{signal});
  canvas.addEventListener("dblclick",reset,{signal});
  canvas.addEventListener("webglcontextlost",()=>delete canvas.dataset.ready,{signal});
  signal.addEventListener("abort",()=>{
    resize.disconnect();
    cancelAnimationFrame(frame);
    delete canvas.dataset.ready;
  },{once:true});
  deform();
  render(rotation);
  canvas.dataset.ready="true";
}

// Rasterize the same mesh on demand on devices without WebGL2.
function softwareViewer(canvas: HTMLCanvasElement, bytes: (i: number) => Uint8Array, bitmap: ImageBitmap,pos: Float32Array) {
  const ctx = canvas.getContext("2d")!;
  const source = document.createElement("canvas");
  source.width = bitmap.width;
  source.height = bitmap.height;
  const paint = source.getContext("2d")!;
  paint.drawImage(bitmap,0,0);
  const pixels = paint.getImageData(0,0,source.width,source.height).data;
  bitmap.close();
  const floats = (i:number) => new Float32Array(bytes(i).slice().buffer);
  const normals = floats(1), uv = floats(2);
  const faces = new Uint16Array(bytes(3).slice().buffer);
  const points = new Float32Array(pos.length);
  const light = new Float32Array(pos.length/3);
  return (angle:number) => {
    const ratio=Math.min(devicePixelRatio,850/canvas.clientHeight,850/canvas.clientWidth);
    const w=Math.round(canvas.clientWidth*ratio), h=Math.round(canvas.clientHeight*ratio);
    if(!w||!h)return;
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
    const frame=ctx.createImageData(w,h), out=frame.data;
    const depth=new Float32Array(w*h).fill(-2);
    const scale=Math.min(.615*h,.805*w);
    const c=Math.cos(angle),s=Math.sin(angle);
    for(let i=0;i<pos.length;i+=3){
      points[i]=w/2+scale*(c*pos[i]+s*pos[i+2]);
      points[i+1]=h/2-scale*pos[i+1];
      points[i+2]=c*pos[i+2]-s*pos[i];
      light[i/3]=.79+.24*Math.max(0,(-.28*c-.89*s)*normals[i]+.36*normals[i+1]+(.89*c-.28*s)*normals[i+2]);
    }
    for(let i=0;i<faces.length;i+=3){
      const a=faces[i],b=faces[i+1],d=faces[i+2];
      const x=points[a*3],y=points[a*3+1];
      const bx=points[b*3],by=points[b*3+1],dx=points[d*3],dy=points[d*3+1];
      const det=(bx-x)*(dy-y)-(by-y)*(dx-x);
      if(Math.abs(det)<.0001)continue;
      const right=Math.floor(Math.max(x,bx,dx)),bottom=Math.floor(Math.max(y,by,dy));
      const left=Math.ceil(Math.min(x,bx,dx));
      for(let row=Math.ceil(Math.min(y,by,dy));row<=bottom;row++){
        for(let col=left;col<=right;col++){
          const v=((col-x)*(dy-y)-(row-y)*(dx-x))/det;
          const t=((row-y)*(bx-x)-(col-x)*(by-y))/det;
          const u=1-v-t;
          if(u<0||v<0||t<0)continue;
          const index=row*w+col;
          const z=u*points[3*a+2]+v*points[3*b+2]+t*points[3*d+2];
          if(z<depth[index])continue;
          depth[index]=z;
          const tx=Math.floor(source.width*(u*uv[2*a]+v*uv[2*b]+t*uv[2*d]));
          const ty=Math.floor(source.height*(u*uv[2*a+1]+v*uv[2*b+1]+t*uv[2*d+1]));
          const p=4*(ty*source.width+tx);
          const shade=u*light[a]+v*light[b]+t*light[d];
          for(let channel=0;channel<3;channel++)out[4*index+channel]=pixels[p+channel]*shade;
          out[4*index+3]=255;
        }
      }
    }
    ctx.putImageData(frame,0,0);
  };
}
