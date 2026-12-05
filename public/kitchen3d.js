/* Food Plan Virtual Kitchen — dependency-free WebGL first-person scene. */
(() => {
  'use strict';
  const lessons = {
    wash: { title: 'Wash & prepare', icon: '🚰', station: 'Sink', text: 'Learn clean preparation habits before handling food.', steps: ['Wash hands with soap and water.', 'Rinse fruit and vegetables under clean running water.', 'Use a clean towel or salad spinner to dry produce.', 'Keep raw meat and its utensils away from ready-to-eat food.'], real: 'At home: wash your hands first, rinse produce, and use separate boards for raw meat and ready-to-eat ingredients.', safety: 'Do not wash raw chicken; splashes can spread germs around the sink.' },
    prep: { title: 'Prepare ingredients', icon: '🔪', station: 'Prep island', text: 'Practise an organised and safe preparation routine.', steps: ['Place a stable, non-slip board on the counter.', 'Gather and measure the ingredients before starting.', 'Keep fingertips tucked back when cutting.', 'Put knives down safely and clean the board after use.'], real: 'At home: ask an adult to supervise knife work. Younger learners can measure, tear herbs, or use a child-safe tool with supervision.', safety: 'Never reach for a falling knife. Let it fall, step back, and tell an adult.' },
    stove: { title: 'Cook on the hob', icon: '🍲', station: 'Stove', text: 'Understand the order of cooking and how to work safely around heat.', steps: ['Read the recipe and prepare everything before heating.', 'Ask the supervising adult to handle the hob and boiling water.', 'Stir food carefully and follow the recipe or packet timing.', 'Switch the hob off and check that it has cooled before cleaning.'], real: 'At home: an adult should supervise all hob, oven and boiling-water work. Use dry oven gloves for hot cookware.', safety: 'Turn handles inward, keep sleeves and towels away from heat, and never leave cooking unattended.' },
    oven: { title: 'Use the oven safely', icon: '♨️', station: 'Oven', text: 'Learn how oven cooking is planned and why heat needs careful supervision.', steps: ['Read the recipe and preheat only when ready.', 'Use the correct oven temperature and cooking time.', 'A supervising adult should handle hot trays and oven doors.', 'Switch the oven off when cooking is finished.'], real: 'At home: ask an adult to handle the oven, hot trays and checking that food is fully cooked.', safety: 'Use dry oven gloves, keep the door path clear, and never touch hot trays or racks.' },
    fridge: { title: 'Store food safely', icon: '🧊', station: 'Fridge', text: 'Learn how to organise a fridge and reduce food waste.', steps: ['Check the use-by date and storage instructions.', 'Keep chilled food in the refrigerator promptly.', 'Store raw meat covered on the lowest shelf.', 'Label leftovers with the date and use them safely.'], real: 'At home: put chilled food away promptly, keep raw meat sealed below ready-to-eat food, and ask an adult before using leftovers.', safety: 'Do not taste food to decide whether it is safe. Follow dates and storage guidance.' },
    cupboard: { title: 'Organise kitchen storage', icon: '🗄️', station: 'Cupboards', text: 'Keep ingredients organised and reduce food waste.', steps: ['Group dry ingredients by type.', 'Keep packets closed and use clean, dry containers.', 'Place new items behind older items.', 'Check best-before dates and storage instructions.'], real: 'At home: ask an adult to help organise pantry items and check labels before cooking.', safety: 'Keep cleaning products and household chemicals away from food.' },
    plate: { title: 'Plate & serve', icon: '🍽️', station: 'Serving island', text: 'Finish a meal neatly and build a balanced plate.', steps: ['Choose a clean plate and serving utensils.', 'Add vegetables or fruit, a protein food, and a grain or potato.', 'Use sensible portions and serve hot food promptly.', 'Clear the area and wash up safely.'], real: 'At home: make a colourful plate, check food is ready to serve, and invite the family to help clear the table.', safety: 'Use clean serving spoons and never put cooked food back on a plate that held raw meat.' }
  };
  const textures = {
    oak: '/assets/textures/oak-floor.jpg', cabinet: '/assets/textures/sage-cabinet.jpg', quartz: '/assets/textures/cream-quartz.jpg',
    tile: '/assets/textures/sage-backsplash.jpg', steel: '/assets/textures/brushed-steel.jpg', plaster: '/assets/textures/warm-plaster.jpg', butcher: '/assets/textures/maple-butcher-block.jpg', stone: '/assets/textures/charcoal-stone.jpg', linen: '/assets/textures/sage-linen.jpg', ceramic: '/assets/textures/warm-ceramic.jpg',
    walnut: '/assets/textures/walnut-grain.jpg', marble: '/assets/textures/veined-marble.jpg', terrazzo: '/assets/textures/light-terrazzo.jpg', copper: '/assets/textures/brushed-copper.jpg', subway: '/assets/textures/subway-tile.jpg', naturalLinen: '/assets/textures/natural-linen.jpg', granite: '/assets/textures/dark-granite.jpg', sageCeramic: '/assets/textures/sage-ceramic.jpg', concrete: '/assets/textures/chalk-concrete.jpg', ash: '/assets/textures/pale-ash-wood.jpg', jute: '/assets/textures/woven-jute.jpg', stoneware: '/assets/textures/speckled-stoneware.jpg', deepSage: '/assets/textures/deep-sage-lacquer.jpg', limestone: '/assets/textures/blush-limestone.jpg',
    woodHoney:'/assets/textures/wood-honey.jpg',woodSmoked:'/assets/textures/wood-smoked.jpg',woodWhite:'/assets/textures/wood-white.jpg',marbleCarrara:'/assets/textures/marble-carrara.jpg',marbleForest:'/assets/textures/marble-forest.jpg',graniteObsidian:'/assets/textures/granite-obsidian.jpg',terrazzoSand:'/assets/textures/terrazzo-sand.jpg',terrazzoCharcoal:'/assets/textures/terrazzo-charcoal.jpg',tileSage:'/assets/textures/tile-sage.jpg',tileTerracotta:'/assets/textures/tile-terracotta.jpg',linenOcean:'/assets/textures/linen-ocean.jpg',concreteSand:'/assets/textures/concrete-sand.jpg',marketFloor:'/assets/textures/premium/marketFloor.jpg',marketCabinet:'/assets/textures/premium/marketCabinet.jpg',marketIsland:'/assets/textures/premium/marketIsland.jpg',marketCounter:'/assets/textures/premium/marketCounter.jpg',marketTile:'/assets/textures/premium/marketTile.jpg',marketTextile:'/assets/textures/premium/marketTextile.jpg',atelierFloor:'/assets/textures/premium/atelierFloor.jpg',atelierCabinet:'/assets/textures/premium/atelierCabinet.jpg',atelierIsland:'/assets/textures/premium/atelierIsland.jpg',atelierCounter:'/assets/textures/premium/atelierCounter.jpg',atelierTile:'/assets/textures/premium/atelierTile.jpg',atelierTextile:'/assets/textures/premium/atelierTextile.jpg',nordicFloor:'/assets/textures/premium/nordicFloor.jpg',nordicCabinet:'/assets/textures/premium/nordicCabinet.jpg',nordicIsland:'/assets/textures/premium/nordicIsland.jpg',nordicCounter:'/assets/textures/premium/nordicCounter.jpg',nordicTile:'/assets/textures/premium/nordicTile.jpg',nordicTextile:'/assets/textures/premium/nordicTextile.jpg',bistroFloor:'/assets/textures/premium/bistroFloor.jpg',bistroCabinet:'/assets/textures/premium/bistroCabinet.jpg',bistroIsland:'/assets/textures/premium/bistroIsland.jpg',bistroCounter:'/assets/textures/premium/bistroCounter.jpg',bistroTile:'/assets/textures/premium/bistroTile.jpg',bistroTextile:'/assets/textures/premium/bistroTextile.jpg',medFloor:'/assets/textures/premium/medFloor.jpg',medCabinet:'/assets/textures/premium/medCabinet.jpg',medIsland:'/assets/textures/premium/medIsland.jpg',medCounter:'/assets/textures/premium/medCounter.jpg',medTile:'/assets/textures/premium/medTile.jpg',medTextile:'/assets/textures/premium/medTextile.jpg',seasideFloor:'/assets/textures/premium/seasideFloor.jpg',seasideCabinet:'/assets/textures/premium/seasideCabinet.jpg',seasideIsland:'/assets/textures/premium/seasideIsland.jpg',seasideCounter:'/assets/textures/premium/seasideCounter.jpg',seasideTile:'/assets/textures/premium/seasideTile.jpg',seasideTextile:'/assets/textures/premium/seasideTextile.jpg'
  };
  const VERT = `attribute vec3 aPosition; attribute vec3 aNormal; attribute vec2 aUV;
    uniform mat4 uVP; uniform mat4 uModel; uniform vec2 uUVScale;
    varying vec3 vNormal; varying vec2 vUV; varying vec3 vWorld;
    void main(){ vec4 world=uModel*vec4(aPosition,1.0); vWorld=world.xyz; vNormal=normalize(mat3(uModel)*aNormal); vUV=aUV*uUVScale; gl_Position=uVP*world; }`;
  const FRAG = `precision mediump float; uniform vec3 uColor; uniform sampler2D uTexture; uniform float uUseTexture;
    varying vec3 vNormal; varying vec2 vUV; varying vec3 vWorld;
    void main(){ vec3 n=normalize(vNormal); vec3 light=normalize(vec3(-0.45,0.82,0.35)); float d=max(dot(n,light),0.0); float shade=0.48+d*0.58; vec3 base=uColor;
    if(uUseTexture>0.5){ vec3 tex=texture2D(uTexture,fract(vUV)).rgb; base*=tex*1.35; }
    float hemi=0.08*max(vNormal.y,0.0); gl_FragColor=vec4(base*(shade+hemi),1.0); }`;
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const norm=v=>{const l=Math.hypot(v[0],v[1],v[2])||1;return [v[0]/l,v[1]/l,v[2]/l]};
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  function perspective(fovy,aspect,near,far){const f=1/Math.tan(fovy/2),nf=1/(near-far),o=new Float32Array(16);o[0]=f/aspect;o[5]=f;o[10]=(far+near)*nf;o[11]=-1;o[14]=2*far*near*nf;return o;}
  function lookAt(eye,target,up){const z=norm([eye[0]-target[0],eye[1]-target[1],eye[2]-target[2]]),x=norm(cross(up,z)),y=cross(z,x),o=new Float32Array(16);o[0]=x[0];o[1]=y[0];o[2]=z[0];o[4]=x[1];o[5]=y[1];o[6]=z[1];o[8]=x[2];o[9]=y[2];o[10]=z[2];o[12]=-dot(x,eye);o[13]=-dot(y,eye);o[14]=-dot(z,eye);o[15]=1;return o;}
  function multiply(a,b){const o=new Float32Array(16);for(let c=0;c<4;c++)for(let r=0;r<4;r++)o[c*4+r]=a[r]*b[c*4]+a[4+r]*b[c*4+1]+a[8+r]*b[c*4+2]+a[12+r]*b[c*4+3];return o;}
  function modelMatrix(p,s,rot=0,rotX=0){const c=Math.cos(rot),q=Math.sin(rot),cx=Math.cos(rotX),sx=Math.sin(rotX),o=new Float32Array(16);o[0]=c*s[0];o[1]=0;o[2]=-q*s[0];o[4]=q*sx*s[1];o[5]=cx*s[1];o[6]=c*sx*s[1];o[8]=q*cx*s[2];o[9]=-sx*s[2];o[10]=c*cx*s[2];o[12]=p[0];o[13]=p[1];o[14]=p[2];o[15]=1;return o;}
  function shader(gl,type,src){const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s;}
  function cubeData(){const p=[],n=[],uv=[],idx=[];const faces=[
    [[0,0,1],[-.5,-.5,.5],[.5,-.5,.5],[.5,.5,.5],[-.5,.5,.5]],[[0,0,-1],[.5,-.5,-.5],[-.5,-.5,-.5],[-.5,.5,-.5],[.5,.5,-.5]],
    [[1,0,0],[.5,-.5,.5],[.5,-.5,-.5],[.5,.5,-.5],[.5,.5,.5]],[[-1,0,0],[-.5,-.5,-.5],[-.5,-.5,.5],[-.5,.5,.5],[-.5,.5,-.5]],
    [[0,1,0],[-.5,.5,.5],[.5,.5,.5],[.5,.5,-.5],[-.5,.5,-.5]],[[0,-1,0],[-.5,-.5,-.5],[.5,-.5,-.5],[.5,-.5,.5],[-.5,-.5,.5]]];
    for(let f=0;f<6;f++){const start=f*4;for(let i=0;i<4;i++){p.push(...faces[f][i+1]);n.push(...faces[f][0]);}uv.push(0,0,1,0,1,1,0,1);idx.push(start,start+1,start+2,start,start+2,start+3);}return {p:new Float32Array(p),n:new Float32Array(n),uv:new Float32Array(uv),idx:new Uint16Array(idx)};}
  function cylinderData(seg=24){const p=[],n=[],uv=[],idx=[];for(let i=0;i<=seg;i++){const a=i/seg*Math.PI*2,x=Math.cos(a)*.5,z=Math.sin(a)*.5;for(const y of [-.5,.5]){p.push(x,y,z);n.push(Math.cos(a),0,Math.sin(a));uv.push(i/seg,y+.5);}}for(let i=0;i<seg;i++){let a=i*2,b=a+1,c=a+2,d=a+3;idx.push(a,c,b,b,c,d);}const side=idx.length;for(let i=0;i<seg;i++){const a=i/seg*Math.PI*2,b=(i+1)/seg*Math.PI*2;const top=p.length/3;p.push(0,.5,0,.5*Math.cos(a),.5,.5*Math.sin(a),.5*Math.cos(b),.5,.5*Math.sin(b));n.push(0,1,0,0,1,0,0,1,0);uv.push(.5,.5,Math.cos(a)*.5+.5,Math.sin(a)*.5+.5,Math.cos(b)*.5+.5,Math.sin(b)*.5+.5);idx.push(top,top+1,top+2);const bot=p.length/3;p.push(0,-.5,0,.5*Math.cos(b),-.5,.5*Math.sin(b),.5*Math.cos(a),-.5,.5*Math.sin(a));n.push(0,-1,0,0,-1,0,0,-1,0);uv.push(.5,.5,Math.cos(b)*.5+.5,Math.sin(b)*.5+.5,Math.cos(a)*.5+.5,Math.sin(a)*.5+.5);idx.push(bot,bot+1,bot+2);}return {p:new Float32Array(p),n:new Float32Array(n),uv:new Float32Array(uv),idx:new Uint16Array(idx)};}
  function sphereData(lat=12,lon=18){const p=[],n=[],uv=[],idx=[];for(let y=0;y<=lat;y++){const v=y/lat,phi=v*Math.PI;for(let x=0;x<=lon;x++){const u=x/lon,theta=u*Math.PI*2,px=Math.sin(phi)*Math.cos(theta),py=Math.cos(phi),pz=Math.sin(phi)*Math.sin(theta);p.push(px*.5,py*.5,pz*.5);n.push(px,py,pz);uv.push(u,v);}}for(let y=0;y<lat;y++)for(let x=0;x<lon;x++){const a=y*(lon+1)+x,b=a+lon+1;idx.push(a,b,a+1,b,b+1,a+1);}return {p:new Float32Array(p),n:new Float32Array(n),uv:new Float32Array(uv),idx:new Uint16Array(idx)};}
  function createMesh(gl,data){const mesh={};for(const [key,arr] of [['p',data.p],['n',data.n],['uv',data.uv]]){mesh[key]=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,mesh[key]);gl.bufferData(gl.ARRAY_BUFFER,arr,gl.STATIC_DRAW);}mesh.i=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,mesh.i);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,data.idx,gl.STATIC_DRAW);mesh.count=data.idx.length;return mesh;}
  function init(root,options={}){
    const canvas=root.querySelector('#kitchenCanvas');if(!canvas)return null;
    let gl=canvas.getContext('webgl',{antialias:true,alpha:false})||canvas.getContext('experimental-webgl');
    if(!gl){root.querySelector('#kitchenFallback').hidden=false;return null;}
    let program,meshes,textureMap={},raf=0,destroyed=false,last=0,locked=false;
    try{program=gl.createProgram();gl.attachShader(program,shader(gl,gl.VERTEX_SHADER,VERT));gl.attachShader(program,shader(gl,gl.FRAGMENT_SHADER,FRAG));gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));}catch(e){root.querySelector('#kitchenFallback').hidden=false;console.error('WebGL kitchen:',e);return null;}
    gl.useProgram(program);const loc={pos:gl.getAttribLocation(program,'aPosition'),normal:gl.getAttribLocation(program,'aNormal'),uv:gl.getAttribLocation(program,'aUV'),vp:gl.getUniformLocation(program,'uVP'),model:gl.getUniformLocation(program,'uModel'),color:gl.getUniformLocation(program,'uColor'),sampler:gl.getUniformLocation(program,'uTexture'),use:gl.getUniformLocation(program,'uUseTexture'),uvScale:gl.getUniformLocation(program,'uUVScale')};
    meshes={cube:createMesh(gl,cubeData()),cyl:createMesh(gl,cylinderData()),sphere:createMesh(gl,sphereData())};
    const textureLoading=new Set();
    function ensureTexture(key){if(!key||textureMap[key]||!textures[key]||textureLoading.has(key))return;const tex=gl.createTexture();textureMap[key]=tex;textureLoading.add(key);gl.bindTexture(gl.TEXTURE_2D,tex);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([190,190,190,255]));const img=new Image();img.onload=()=>{textureLoading.delete(key);if(destroyed||!textureMap[key])return;gl.bindTexture(gl.TEXTURE_2D,tex);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,img);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.REPEAT);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.generateMipmap(gl.TEXTURE_2D);};img.onerror=()=>textureLoading.delete(key);img.src=url;}
    const objects=[],themeGroups={floor:[],cabinets:[],islands:[],counters:[],tiles:[],textile:[]};const add=(m,p,s,c,tex=null,rot=0,til=[1,1])=>{const obj={m,p,s,c,tex,rot,til,rotX:0};objects.push(obj);return obj};
    const box=(p,s,c,tex=null,rot=0,til=[1,1])=>add('cube',p,s,c,tex,rot,til), cyl=(p,s,c,tex=null,rot=0)=>add('cyl',p,s,c,tex,rot), sph=(p,s,c)=>add('sphere',p,s,c);
    const themeTrack=(group,obj)=>{themeGroups[group].push(obj);return obj};
    // Architecture: room shell and a warm, textured floor.
    themeTrack('floor',box([0,-.16,0],[12,.28,16],[1,1,1],'oak',0,[9,12]));box([0,3,-7.95],[12,6,.25],[1,1,1],'plaster');box([-5.95,3,0],[.22,6,16],[1,1,1],'plaster');box([5.95,3,0],[.22,6,16],[1,1,1],'plaster');box([0,6.08,0],[12,.18,16],[.92,.91,.85]);
    // Back wall tile and cabinets.
    themeTrack('tiles',box([0,2.1,-7.78],[10.6,1.55,.055],[1,1,1],'tile',0,[8,1]));
    // Secondary glazed subway-tile panel adds a contrasting finish beside the main prep zone.
    themeTrack('tiles',box([5.78,2.68,-3.15],[.06,1.48,2.15],[1,1,1],'subway',0,[1,2]));
    for(let i=0;i<6;i++){const x=-4.35+i*1.74;themeTrack('cabinets',box([x,.72,-7.45],[1.68,1.35,.8],[1,1,1],'cabinet'));box([x,.76,-7.02],[.055,.43,.045],[.69,.75,.66]);box([x,1.34,-7.03],[1.65,.08,.07],[.28,.34,.29]);}
    themeTrack('counters',box([0,1.48,-7.25],[10.7,.16,1.05],[1,1,1],'quartz',0,[5,1]));
    // Soft limestone trim along the counter edge.
    box([0,1.38,-6.69],[10.65,.08,.08],[1,1,1],'limestone',0,[6,1]);
    box([0,2.94,-7.55],[4.9,.12,.48],[.35,.25,.17]);box([-3.8,3.23,-7.52],[.12,.52,.52],[.33,.25,.17]);box([-1.9,3.23,-7.52],[.12,.52,.52],[.33,.25,.17]);
    // Window on left wall, view, sill and mullions.
    box([-5.79,3.45,-1.55],[.08,2.0,3.1],[.23,.38,.43]);box([-5.72,3.45,-1.55],[.09,1.82,2.9],[.35,.57,.62]);box([-5.63,3.45,-1.55],[.09,1.66,2.72],[.28,.57,.69]);box([-5.55,3.45,-1.55],[.12,.11,2.82],[.9,.88,.79]);box([-5.55,3.45,-1.55],[.12,1.72,.1],[.9,.88,.79]);
    // Sink station.
    box([-4.15,1.59,-7.16],[1.5,.13,.86],[.8,.85,.82],'steel');box([-4.15,1.68,-7.16],[.93,.035,.56],[.13,.18,.18]);box([-4.15,1.7,-7.16],[.72,.035,.4],[.26,.31,.3]);cyl([-4.15,1.94,-7.48],[.07,.62,.07],[1,1,1],'copper');cyl([-4.15,2.24,-7.34],[.07,.07,.35],[1,1,1],'copper');
    // Prep counter: board, tomato, carrot and a safe training knife prop.
    box([-.8,1.59,-7.1],[1.65,.13,.85],[1,1,1],'quartz');box([-.8,1.72,-7.06],[.96,.07,.59],[1,1,1],'butcher',0,[2,1]);const tomatoObject=sph([-.95,1.87,-7.03],[.24,.23,.24],[.79,.15,.13]);const knifeBlade=box([-.7,1.84,-6.83],[.48,.045,.12],[.79,.81,.76],null,-.22);const knifeHandle=box([-.42,1.84,-6.83],[.2,.06,.15],[.35,.22,.12],null,-.22);const tomatoSlices=[0,1,2,3].map(i=>cyl([-.95+i*.18,1.88,-7.03],[.105,.035,.105],[.82,.18,.15]));tomatoSlices.forEach(o=>{o.s=[.001,.001,.001]});
    // Hob and pan.
    box([2.35,1.59,-7.16],[2.25,.13,.88],[1,1,1],'granite',0,[3,2]);for(const x of [1.65,2.95])for(const z of [-7.35,-6.96]){cyl([x,1.68,z],[.56,.055,.56],[.055,.065,.065]);cyl([x,1.715,z],[.36,.025,.36],[.21,.19,.15]);}cyl([2.34,1.97,-7.16],[.84,.5,.84],[1,1,1],'sageCeramic');cyl([2.34,2.24,-7.16],[.87,.06,.87],[1,1,1],'stoneware');box([2.88,2.0,-7.16],[.55,.08,.09],[1,1,1],'copper');
    // Fridge with separate door and handle.
    box([4.75,2.1,-7.12],[1.4,4.0,1.08],[1,1,1],'steel');const fridgeDoor=box([4.75,2.1,-6.55],[1.27,3.82,.08],[1,1,1],'deepSage');const fridgeHandle=box([5.22,2.13,-6.47],[.055,1.55,.08],[1,1,1],'copper');box([4.75,3.1,-6.48],[1.24,.06,.07],[.53,.61,.58]);
    // Built-in oven with dark glass door, copper handle and visible control knobs.
    box([3.62,.92,-6.82],[1.28,1.78,.78],[1,1,1],'ash');
    const ovenDoor=box([3.62,.86,-6.39],[1.02,1.05,.08],[.09,.12,.13],'granite');
    const ovenHandle=box([3.62,1.47,-6.32],[.82,.055,.07],[1,1,1],'copper');
    for(let i=0;i<3;i++)cyl([3.24+i*.38,1.82,-6.35],[.14,.14,.08],[.16,.18,.18],'steel');
    // Pantry cabinet with visible shelves and labelled storage jars.
    themeTrack('cabinets',box([-5.12,2.12,-4.72],[.72,2.3,1.08],[1,1,1],'cabinet'));
    const cupboardDoor=box([-4.72,2.12,-4.15],[.06,2.08,.94],[1,1,1],'walnut');
    for(let y=1.45;y<=2.85;y+=.68){box([-4.66,y,-4.65],[.07,.06,.92],[1,1,1],'quartz');}
    // Island with cabinets, quartz top, bowl and ingredients.
    themeTrack('islands',box([0,.66,-2.5],[3.9,1.28,1.55],[1,1,1],'deepSage'));for(let x=-1.2;x<=1.21;x+=1.2){box([x,.7,-1.69],[.055,.65,.045],[.73,.79,.7]);box([x,1.22,-1.69],[.13,.09,.07],[.78,.82,.77]);}
    themeTrack('counters',box([0,1.36,-2.5],[4.2,.19,1.78],[1,1,1],'marble',0,[3,2]));box([-.8,1.49,-2.35],[.9,.06,.65],[.63,.43,.24]);cyl([.65,1.62,-2.45],[.64,.35,.64],[.58,.65,.59],'steel');sph([.45,1.85,-2.44],[.15,.15,.15],[.81,.16,.13]);sph([.8,1.85,-2.54],[.15,.15,.15],[.81,.16,.13]);
    // Stools and details.
    for(const x of [-1.35,1.35]){cyl([x,.66,-.95],[.09,1.05,.09],[.27,.25,.2],'steel');themeTrack('textile',cyl([x,1.22,-.95],[.76,.14,.76],[1,1,1],'naturalLinen'));}
    // Pendant lamps, shelf, jars, trims and wall decoration.
    for(const x of [-2.7,.4,3.45]){cyl([x,5.25,-3.3],[.045,.95,.045],[.29,.3,.28],'steel');sph([x,4.7,-3.3],[.5,.25,.5],[.92,.76,.48]);}
    box([-.2,4.4,-7.48],[3.8,.16,.58],[1,1,1],'walnut');for(let i=0;i<6;i++){const x=-1.75+i*.62;cyl([x,4.72,-7.46],[.28,.55,.28],[[.75,.3,.19],[.77,.6,.18],[.24,.43,.24],[.85,.78,.62]][i%4]);cyl([x,5.02,-7.46],[.29,.05,.29],[.43,.33,.2]);}
    box([0,.03,7.3],[3.6,.1,.25],[.33,.27,.2]);
    // Coffee and storage nook on the right wall, with a terrazzo worktop and ash cabinetry.
    themeTrack('cabinets',box([5.34,.88,-3.18],[.92,1.7,2.3],[1,1,1],'ash'));
    themeTrack('counters',box([5.33,1.8,-3.18],[1.02,.13,2.42],[1,1,1],'terrazzo',0,[1,2]));
    box([5.76,3.55,-3.18],[.34,.12,2.35],[1,1,1],'walnut',0,[1,2]);
    box([5.2,2.22,-3.9],[.46,.65,.54],[.13,.16,.15]);
    cyl([5.15,2.62,-3.12],[.19,.28,.19],[1,1,1],'sageCeramic');
    cyl([5.15,2.87,-3.12],[.2,.04,.2],[1,1,1],'stoneware');
    cyl([5.18,2.22,-2.62],[.18,.44,.18],[1,1,1],'sageCeramic');
    // A soft woven runner and window drapes make the room feel lived in.
    box([0,.012,1.55],[2.6,.035,4.1],[1,1,1],'jute',0,[2,3]);
    themeTrack('textile',box([-5.42,3.45,-2.77],[.09,1.92,.34],[1,1,1],'naturalLinen',0,[1,2]));
    themeTrack('textile',box([-5.42,3.45,-.33],[.09,1.92,.34],[1,1,1],'naturalLinen',0,[1,2]));
    // Decorative concrete niche panel behind the right-wall coffee shelf.
    box([5.78,4.55,-3.18],[.045,.95,2.45],[1,1,1],'concrete',0,[1,2]);
    const kitchenThemes={
      sage:{floor:'oak',cabinets:'cabinet',islands:'deepSage',counters:'quartz',tiles:'tile',textile:'naturalLinen'},
      walnut:{floor:'woodHoney',cabinets:'walnut',islands:'woodSmoked',counters:'marbleCarrara',tiles:'subway',textile:'naturalLinen'},
      coastal:{floor:'woodWhite',cabinets:'ash',islands:'woodWhite',counters:'terrazzoSand',tiles:'tileSage',textile:'linenOcean'},
      midnight:{floor:'woodSmoked',cabinets:'deepSage',islands:'graniteObsidian',counters:'marbleForest',tiles:'concreteSand',textile:'jute'},
      terracotta:{floor:'woodHoney',cabinets:'woodSmoked',islands:'walnut',counters:'terrazzoCharcoal',tiles:'tileTerracotta',textile:'naturalLinen'},
      marketGarden:{floor:'marketFloor',cabinets:'marketCabinet',islands:'marketIsland',counters:'marketCounter',tiles:'marketTile',textile:'marketTextile'},
      chefAtelier:{floor:'atelierFloor',cabinets:'atelierCabinet',islands:'atelierIsland',counters:'atelierCounter',tiles:'atelierTile',textile:'atelierTextile'},
      nordicStone:{floor:'nordicFloor',cabinets:'nordicCabinet',islands:'nordicIsland',counters:'nordicCounter',tiles:'nordicTile',textile:'nordicTextile'},
      bistroEvening:{floor:'bistroFloor',cabinets:'bistroCabinet',islands:'bistroIsland',counters:'bistroCounter',tiles:'bistroTile',textile:'bistroTextile'},
      mediterraneanKitchen:{floor:'medFloor',cabinets:'medCabinet',islands:'medIsland',counters:'medCounter',tiles:'medTile',textile:'medTextile'},
      seasideVilla:{floor:'seasideFloor',cabinets:'seasideCabinet',islands:'seasideIsland',counters:'seasideCounter',tiles:'seasideTile',textile:'seasideTextile'}
    };
    function setTheme(name='sage'){const chosen=kitchenThemes[name]||kitchenThemes.sage;for(const group of Object.keys(themeGroups))for(const obj of themeGroups[group])obj.tex=chosen[group];const active=new Set(Object.values(chosen));for(const key of Object.keys(textureMap)){if(textures[key]?.includes('/premium/')&&!active.has(key)){gl.deleteTexture(textureMap[key]);delete textureMap[key];textureLoading.delete(key);}}return Object.keys(kitchenThemes).includes(name)?name:'sage';}
    setTheme(options.theme||'sage');
    const stationDefs=[
      {key:'wash',name:'Sink',pos:[-4.15,1.72,-7.15]}, {key:'prep',name:'Prep counter',pos:[-.8,1.78,-7.1]},
      {key:'stove',name:'Stove',pos:[2.35,1.9,-7.15]}, {key:'oven',name:'Oven',pos:[3.62,1.45,-6.45]},
      {key:'fridge',name:'Fridge',pos:[4.75,2.0,-6.1]}, {key:'cupboard',name:'Pantry cupboard',pos:[-4.8,2.0,-4.45]},
      {key:'plate',name:'Serving island',pos:[0,1.75,-2.5]}
    ];
    const player={x:0,y:1.68,z:2.9,yaw:0,pitch:-.06};const held={};let currentStation=null,fridgeOpen=false,ovenOpen=false,cupboardOpen=false,stoveOn=false,tapOn=false,tomatoState='board',knifeSwingUntil=0,mixUntil=0,cookUntil=0,cookStartedAt=0,cookDuration=0,cookReported=false,heatSetting=2,lastSimulationUpdate=0,chefSpeaking=false;const burnerGlow=cyl([2.34,1.77,-7.16],[.58,.045,.58],[.18,.16,.13]);const tapDrop=sph([-4.15,1.42,-7.48],[.08,.12,.08],[.25,.62,.9]);tapDrop.s=[.001,.001,.001];const mixBowl=cyl([.18,1.62,-2.43],[.4,.22,.4],[.56,.64,.59],'steel');const mixingSpoon=box([.18,1.9,-2.43],[.055,.46,.055],[.72,.55,.35],null,.35);const panFood=[0,1,2,3,4].map(i=>sph([2.1+(i%3)*.22,2.285,-7.28+Math.floor(i/3)*.2],[.09,.045,.09],[.78,.16,.12]));const steamPuffs=[0,1,2].map(i=>sph([2.12+i*.22,2.58+i*.06,-7.17],[.09,.16,.09],[.86,.9,.86]));
    // A small procedural 3D chef mascot stands beside the island; every part is real WebGL geometry.
    const chefStand=cyl([-3.55,.12,-2.85],[.82,.12,.82],[.28,.43,.34],'copper');
    const chefBody=box([-3.55,1.02,-2.85],[.74,1.16,.5],[.92,.94,.9],'naturalLinen');
    const chefApron=box([-3.55,.88,-2.57],[.52,.72,.07],[.14,.28,.2],'deepSage');
    const chefHead=sph([-3.55,1.92,-2.85],[.43,.48,.42],[.77,.48,.31]);
    const chefHatBand=cyl([-3.55,2.3,-2.85],[.55,.16,.5],[.93,.94,.92],'naturalLinen');
    const chefHatTop=sph([-3.55,2.48,-2.85],[.38,.29,.34],[.98,.98,.95]);
    const chefEyeL=sph([-3.69,1.98,-2.48],[.045,.06,.035],[.08,.08,.07]),chefEyeR=sph([-3.41,1.98,-2.48],[.045,.06,.035],[.08,.08,.07]);
    const chefSmile=box([-3.55,1.82,-2.45],[.16,.035,.025],[.35,.12,.1]);
    const chefArmL=box([-4.08,1.38,-2.78],[.72,.19,.2],[.92,.94,.9],null,-.2),chefArmR=box([-3.02,1.38,-2.78],[.72,.19,.2],[.92,.94,.9],null,.2);
    const chefHandL=sph([-4.43,1.37,-2.78],[.14,.14,.14],[.77,.48,.31]),chefHandR=sph([-2.67,1.37,-2.78],[.14,.14,.14],[.77,.48,.31]);
    const chefButtons=[0,1,2].map(i=>sph([-3.55,1.25-i*.2,-2.52],[.035,.035,.025],[.18,.32,.2]));
    const chefOutfits={classic:{coat:[.92,.94,.9],apron:[.14,.28,.2],hat:[.98,.98,.95]},sage:{coat:[.82,.9,.82],apron:[.12,.34,.23],hat:[.91,.95,.9]},midnight:{coat:[.78,.82,.9],apron:[.12,.17,.27],hat:[.88,.9,.96]},berry:{coat:[.94,.86,.88],apron:[.42,.16,.28],hat:[.96,.91,.93]},terracotta:{coat:[.94,.88,.79],apron:[.48,.23,.13],hat:[.97,.91,.82]}};
    function setOutfit(name='classic'){const look=chefOutfits[name]||chefOutfits.classic;chefBody.c=[...look.coat];chefArmL.c=[...look.coat];chefArmR.c=[...look.coat];chefApron.c=[...look.apron];chefHatBand.c=[...look.hat];chefHatTop.c=[...look.hat];return Object.prototype.hasOwnProperty.call(chefOutfits,name)?name:'classic';}
    const keysDown={};const onInteract=options.onInteract||(()=>{});
    function stationInSight(){const forward=[Math.sin(player.yaw),0,-Math.cos(player.yaw)];let best=null,bestDist=99;for(const st of stationDefs){const dx=st.pos[0]-player.x,dz=st.pos[2]-player.z,dist=Math.hypot(dx,dz);const dir=norm([dx,0,dz]);const facing=dot(forward,dir);if(dist<4.9&&facing>.58&&dist<bestDist){best=st;bestDist=dist;}}return best;}
    function interact(key){const st=stationDefs.find(s=>s.key===key)||stationInSight();if(!st)return;currentStation=st;let message='Lesson opened.';
      if(st.key==='fridge'){fridgeOpen=!fridgeOpen;message=fridgeOpen?'Fridge door opened. Check labels and storage guidance.':'Fridge door closed.';}
      if(st.key==='oven'){ovenOpen=!ovenOpen;message=ovenOpen?'Oven door opened in the simulation. Ask an adult to handle real ovens.':'Oven door closed.';}
      if(st.key==='cupboard'){cupboardOpen=!cupboardOpen;message=cupboardOpen?'Pantry cupboard opened.':'Pantry cupboard closed.';}
      if(st.key==='stove'){
        if(tomatoState==='pan'&&!stoveOn){stoveOn=true;cookStartedAt=performance.now();cookDuration=({1:6500,2:4200,3:2800})[heatSetting]||4200;cookUntil=cookStartedAt+cookDuration;cookReported=false;message=`Simulation burner started at ${['','low','medium','high'][heatSetting]} setting. Watch the progress; no real heat is produced.`;}
        else{stoveOn=!stoveOn;if(!stoveOn){cookUntil=0;cookStartedAt=0;}message=stoveOn?'Simulation burner switched on. No real heat is produced.':'Simulation burner switched off.';}
        burnerGlow.c=stoveOn?[.95,.22,.07]:[.18,.16,.13];
      }
      if(st.key==='wash'){tapOn=!tapOn;tapDrop.s=tapOn?[.08,.18,.08]:[.001,.001,.001];message=tapOn?'Simulation tap running.':'Simulation tap stopped.';}
      if(st.key==='prep'){if(tomatoState==='board'){tomatoState='held';message='Ingredient picked up in the simulation. Return to the prep board to continue.';}else if(tomatoState==='held'){tomatoState='cut';knifeSwingUntil=performance.now()+520;message='Chopping animation completed in the simulation. The slices are ready to plate.';}else{tomatoState='board';message='Ingredient returned to the preparation board.';}}
      if(st.key==='plate'){
        if(tomatoState==='cut'){tomatoState='pan';message='Prepared tomato moved into the simulation pan. Visit the stove to practise the heat-control lesson.';}
        else if(tomatoState==='cooked'){tomatoState='plated';stoveOn=false;cookUntil=0;cookStartedAt=0;burnerGlow.c=[.18,.16,.13];message='Cooked ingredient moved to the serving island. Simulation only.';}
        else if(tomatoState==='plated'){tomatoState='mixed';mixUntil=performance.now()+1100;message='Mixing animation completed in the simulation. Training sequence complete.';}
        else if(tomatoState==='mixed'){tomatoState='board';message='Ingredient returned to the prep board. Start another practice sequence.';}
        else if(tomatoState==='pan'){message='The ingredient is still in the pan. Visit the stove and complete the simulation heat cycle first.';}
        else{message='Visit the prep counter to pick up and prepare the ingredient first.';}
      }
      onInteract(st.key,lessons[st.key],{message,appliance:{fridgeOpen,ovenOpen,cupboardOpen,stoveOn,tapOn,tomatoState}});
    }
    function setVisit(key){const st=stationDefs.find(s=>s.key===key);if(!st)return;const offset=key==='fridge'?1.7:2.2;player.x=clamp(st.pos[0],-4.9,4.9);player.z=clamp(st.pos[2]+offset,-6.7,6.6);player.yaw=Math.atan2(st.pos[0]-player.x,player.z-st.pos[2]);interact(key);}
    function resize(){const rect=canvas.getBoundingClientRect(),dpr=Math.min(window.devicePixelRatio||1,1.75),w=Math.max(1,Math.floor(rect.width*dpr)),h=Math.max(1,Math.floor(rect.height*dpr));if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}gl.viewport(0,0,w,h);}
    function bindMesh(mesh){gl.bindBuffer(gl.ARRAY_BUFFER,mesh.p);gl.enableVertexAttribArray(loc.pos);gl.vertexAttribPointer(loc.pos,3,gl.FLOAT,false,0,0);gl.bindBuffer(gl.ARRAY_BUFFER,mesh.n);gl.enableVertexAttribArray(loc.normal);gl.vertexAttribPointer(loc.normal,3,gl.FLOAT,false,0,0);gl.bindBuffer(gl.ARRAY_BUFFER,mesh.uv);gl.enableVertexAttribArray(loc.uv);gl.vertexAttribPointer(loc.uv,2,gl.FLOAT,false,0,0);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,mesh.i);}
    function draw(obj,vp){const m=modelMatrix(obj.p,obj.s,obj.rot,obj.rotX||0);gl.uniformMatrix4fv(loc.model,false,m);gl.uniformMatrix4fv(loc.vp,false,vp);gl.uniform3fv(loc.color,obj.c);gl.uniform2fv(loc.uvScale,obj.til||[1,1]);if(obj.tex)ensureTexture(obj.tex);if(obj.tex&&textureMap[obj.tex]){gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,textureMap[obj.tex]);gl.uniform1f(loc.use,1);}else gl.uniform1f(loc.use,0);bindMesh(meshes[obj.m]);gl.drawElements(gl.TRIANGLES,meshes[obj.m].count,gl.UNSIGNED_SHORT,0);}
    function frame(ts){if(destroyed)return;raf=requestAnimationFrame(frame);const dt=Math.min(.05,(ts-last)/1000||.016);last=ts;const speed=(keysDown.ShiftLeft||keysDown.ShiftRight?4.7:3.0)*dt;const fwd=(keysDown.KeyW||keysDown.ArrowUp?1:0)-(keysDown.KeyS||keysDown.ArrowDown?1:0),side=(keysDown.KeyD?1:0)-(keysDown.KeyA?1:0);player.yaw+=(keysDown.ArrowRight?1:0)*dt*1.8-(keysDown.ArrowLeft?1:0)*dt*1.8;const dx=Math.sin(player.yaw)*fwd+Math.cos(player.yaw)*side,dz=-Math.cos(player.yaw)*fwd+Math.sin(player.yaw)*side;player.x=clamp(player.x+dx*speed,-5.25,5.25);player.z=clamp(player.z+dz*speed,-7.0,7.0);
      resize();gl.enable(gl.DEPTH_TEST);gl.clearColor(.78,.84,.79,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.useProgram(program);const dir=[Math.sin(player.yaw)*Math.cos(player.pitch),Math.sin(player.pitch),-Math.cos(player.yaw)*Math.cos(player.pitch)];const target=[player.x+dir[0],player.y+dir[1],player.z+dir[2]];const view=lookAt([player.x,player.y,player.z],target,[0,1,0]);const proj=perspective(Math.PI/3,canvas.width/canvas.height,.1,80);const vp=multiply(proj,view);const forward=[Math.sin(player.yaw),0,-Math.cos(player.yaw)],right=[Math.cos(player.yaw),0,Math.sin(player.yaw)];
      const doorEase=fridgeOpen?1:0;fridgeDoor.rot=doorEase*.92;fridgeDoor.p[0]=4.75+doorEase*.48;fridgeDoor.p[2]=-6.55+doorEase*.12;fridgeHandle.rot=doorEase*.92;fridgeHandle.p[0]=5.22+doorEase*.48;fridgeHandle.p[2]=-6.47+doorEase*.12;
      ovenDoor.rotX=ovenOpen?1.18:0;ovenDoor.p[1]=ovenOpen?.42:.86;ovenDoor.p[2]=ovenOpen?-5.98:-6.39;ovenHandle.rotX=ovenOpen?1.18:0;ovenHandle.p[1]=ovenOpen?.93:1.47;ovenHandle.p[2]=ovenOpen?-5.92:-6.32;
      cupboardDoor.rot=cupboardOpen?-.82:0;cupboardDoor.p[0]=cupboardOpen?-4.42:-4.72;cupboardDoor.p[2]=cupboardOpen?-4.23:-4.15;
      if(tomatoState==='held'){tomatoObject.s=[.24,.23,.24];tomatoObject.p=[player.x+forward[0]*.63,player.y-.42,player.z+forward[2]*.63];}else{tomatoObject.s=['cut','pan','cooked','plated','mixed'].includes(tomatoState)?[.001,.001,.001]:[.24,.23,.24];tomatoObject.p=tomatoState==='plated'?[.18,1.86,-2.38]:[-.95,1.87,-7.03];}
      tomatoSlices.forEach((slice,i)=>{const visible=['cut','plated','mixed'].includes(tomatoState);slice.s=visible?[.105,.035,.105]:[.001,.001,.001];slice.p=tomatoState==='plated'?[.04+i*.12,1.86,-2.38+i*.035]:tomatoState==='mixed'?[.02+i*.1,1.85,-2.43+i*.045]:['pan','cooked'].includes(tomatoState)?[2.12+(i%3)*.18,2.29,-7.28+Math.floor(i/3)*.14]:[-1.2+i*.17,1.87,-7.03];});
      panFood.forEach((piece,i)=>{piece.s=['pan','cooked'].includes(tomatoState)?[.09,.045,.09]:[.001,.001,.001];piece.p=[2.09+(i%3)*.22,2.285,-7.28+Math.floor(i/3)*.2];piece.c=tomatoState==='cooked'?[.53,.2,.08]:[.78,.16,.12]});
      steamPuffs.forEach((puff,i)=>{const steaming=stoveOn&&tomatoState==='pan';puff.s=steaming?[.065,.13,.065]:[.001,.001,.001];puff.p=[2.12+i*.22,2.52+((ts/500+i*.5)%1)*.25,-7.17];});
      if(cookUntil&&ts>=cookUntil&&!cookReported){cookReported=true;cookUntil=0;cookStartedAt=0;stoveOn=false;tomatoState='cooked';burnerGlow.c=[.18,.16,.13];onInteract('stove',lessons.stove,{message:'Simulation heat cycle completed. The ingredient has changed to the cooked state; no real food or heat was used.',appliance:{fridgeOpen,ovenOpen,cupboardOpen,stoveOn,tapOn,tomatoState}})}
      const swing=knifeSwingUntil>ts?Math.sin((knifeSwingUntil-ts)/520*Math.PI)*.65:0;knifeBlade.rotX=-swing;knifeHandle.rotX=-swing;const mixing=mixUntil>ts;mixingSpoon.rotX=mixing?Math.sin((mixUntil-ts)/1100*Math.PI)*.75:0;const chefBob=Math.sin(ts/780)*.035;chefBody.p[1]=1.02+chefBob;chefHead.p[1]=1.92+chefBob*1.35;chefHatBand.p[1]=2.3+chefBob*1.35;chefHatTop.p[1]=2.48+chefBob*1.35;chefArmL.rotX=Math.sin(ts/560)*.08;chefArmR.rotX=-Math.sin(ts/640)*.08;const mouthPulse=chefSpeaking?(.045+Math.abs(Math.sin(ts/105))*.075):.035;chefSmile.s=[.16,mouthPulse,.025];const blink=(ts%4600)>4440&& (ts%4600)<4510;chefEyeL.s=[.045,blink?.009:.06,.035];chefEyeR.s=[.045,blink?.009:.06,.035];objects.forEach(o=>draw(o,vp));
      // First-person forearms, placed just in front of the camera.
      for(const sign of [-1,1]){const p=[player.x+forward[0]*.63+right[0]*sign*.29,player.y-.63,player.z+forward[2]*.63+right[2]*sign*.29];draw({m:'cube',p,s:[.23,.55,.25],c:[.72,.48,.34],rot:sign*.16,til:[1,1]},vp);}
      const next=stationInSight();if(next?.key!==currentStation?.key){currentStation=next;const prompt=root.querySelector('#kitchenPrompt');if(prompt)prompt.textContent=next?`${next.name} · press E / tap to learn`:'WASD move · mouse look · find a kitchen station';}
      const pos=root.querySelector('#kitchenPlayerPos');if(pos)pos.textContent=`${player.x.toFixed(1)}, ${player.z.toFixed(1)}`;if(ts-lastSimulationUpdate>140){lastSimulationUpdate=ts;const progress=cookStartedAt&&cookDuration?clamp((ts-cookStartedAt)/cookDuration*100,0,100):0;options.onSimulation?.({heatSetting,stoveOn,tomatoState,progress,fridgeOpen,ovenOpen,cupboardOpen,tapOn});}
    }
    function keydown(e){if(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','ShiftLeft','ShiftRight'].includes(e.code)){keysDown[e.code]=true;if(e.target===document.body)e.preventDefault();}if(e.code==='KeyE'||e.code==='Enter'){interact();}if(e.code==='Escape'){locked=false;}}
    function keyup(e){keysDown[e.code]=false;}
    const clickCanvas=()=>{if(!('ontouchstart'in window)&&canvas.requestPointerLock)canvas.requestPointerLock();else interact();};
    const mousemove=e=>{if(document.pointerLockElement!==canvas)return;player.yaw-=e.movementX*.0022;player.pitch=clamp(player.pitch-e.movementY*.0019,-.85,.85);};
    const pointerlock=()=>{locked=document.pointerLockElement===canvas;const b=root.querySelector('#lookHelp');if(b)b.textContent=locked?'Mouse look active · Esc to release':'Click the scene for mouse look';};
    canvas.addEventListener('click',clickCanvas);document.addEventListener('mousemove',mousemove);document.addEventListener('pointerlockchange',pointerlock);window.addEventListener('keydown',keydown);window.addEventListener('keyup',keyup);
    root.querySelectorAll('[data-k-move]').forEach(btn=>{const direction=btn.dataset.kMove;const press=()=>{if(direction==='left')keysDown.KeyA=true;if(direction==='right')keysDown.KeyD=true;if(direction==='forward')keysDown.KeyW=true;if(direction==='back')keysDown.KeyS=true;if(direction==='turn-left')keysDown.ArrowLeft=true;if(direction==='turn-right')keysDown.ArrowRight=true;};const release=()=>{Object.keys(keysDown).forEach(k=>{if((direction==='left'&&k==='KeyA')||(direction==='right'&&k==='KeyD')||(direction==='forward'&&k==='KeyW')||(direction==='back'&&k==='KeyS')||(direction==='turn-left'&&k==='ArrowLeft')||(direction==='turn-right'&&k==='ArrowRight'))keysDown[k]=false;});};btn.addEventListener('pointerdown',press);btn.addEventListener('pointerup',release);btn.addEventListener('pointerleave',release);btn.addEventListener('pointercancel',release);});
    root.querySelectorAll('[data-visit-station]').forEach(btn=>btn.addEventListener('click',()=>setVisit(btn.dataset.visitStation)));
    const interactBtn=root.querySelector('#kitchenUse');if(interactBtn)interactBtn.addEventListener('click',()=>interact());
    const resetBtn=root.querySelector('#kitchenReset');if(resetBtn)resetBtn.addEventListener('click',()=>{player.x=0;player.z=2.9;player.yaw=0;player.pitch=-.06;});
    raf=requestAnimationFrame(frame);
    return {visit:setVisit,interact,setTheme,setOutfit,setSpeaking(active){chefSpeaking=!!active;return chefSpeaking;},setHeat(level){heatSetting=clamp(Number(level)||2,1,3);return heatSetting;},getState(){return {heatSetting,stoveOn,tomatoState,fridgeOpen,ovenOpen,cupboardOpen,tapOn,chefSpeaking};},resetCooking(){tomatoState='board';stoveOn=false;cookUntil=0;cookStartedAt=0;cookDuration=0;cookReported=false;burnerGlow.c=[.18,.16,.13];return tomatoState;},destroy(){destroyed=true;cancelAnimationFrame(raf);canvas.removeEventListener('click',clickCanvas);document.removeEventListener('mousemove',mousemove);document.removeEventListener('pointerlockchange',pointerlock);window.removeEventListener('keydown',keydown);window.removeEventListener('keyup',keyup);if(document.pointerLockElement===canvas)document.exitPointerLock();}};
  }
  window.FoodPlanKitchen={init,lessons};
})();
