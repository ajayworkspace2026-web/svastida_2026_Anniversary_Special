// Renderer for the bundled single-mesh GLB, with float attributes and ushort indices.
export async function mountCrimson(canvas: HTMLCanvasElement, signal: AbortSignal) {
  const gl = canvas.getContext("webgl2", { alpha: true, antialias: true });
  if (!gl) return;
  const response = await fetch("/atelier/crimson.glb", {signal});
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
  let rotation=0;
  const draw=()=>{
    const ratio=Math.min(devicePixelRatio,2);
    const w=Math.round(canvas.clientWidth*ratio), h=Math.round(canvas.clientHeight*ratio);
    if(!w||!h)return;
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
    gl.viewport(0,0,w,h);
    const fit=Math.min(1.23*h,1.61*w);
    gl.uniform2f(scale,fit/w,fit/h);
    gl.uniform1f(angle,rotation);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.drawElements(gl.TRIANGLES,model.accessors[3].count,gl.UNSIGNED_SHORT,0);
  };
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
    rotation=e.key==="Home"?0:rotation+(e.key==="ArrowLeft"?-1:1)*Math.PI/12;
    draw();
  },{signal});
  canvas.addEventListener("dblclick",()=>{rotation=0;draw();},{signal});
  canvas.addEventListener("webglcontextlost",()=>delete canvas.dataset.ready,{signal});
  signal.addEventListener("abort",()=>{
    resize.disconnect();
    buffers.forEach(buffer=>gl.deleteBuffer(buffer));
    gl.deleteTexture(texture);
    gl.deleteProgram(program);
    delete canvas.dataset.ready;
  },{once:true});
  draw();
  canvas.dataset.ready="true";
}
