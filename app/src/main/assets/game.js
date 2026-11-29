'use strict';
const $=id=>document.getElementById(id);
addEventListener('error',e=>{const b=$('err');b.style.display='block';b.textContent='Error: '+e.message+' @'+e.lineno;});
const T=THREE,TAU=Math.PI*2;
const rnd=(a,b)=>a+(b-a)*Math.random(),pick=a=>a[(Math.random()*a.length)|0];
const wrapA=a=>((a+Math.PI)%TAU+TAU)%TAU-Math.PI,lerpA=(a,b,t)=>a+wrapA(b-a)*t;

/* ================= RENDERER & LANGIT ================= */
const renderer=new T.WebGLRenderer({canvas:$('c'),antialias:true});
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
let hq=true;
const scene=new T.Scene(),skyC=new T.Color(0x8fd3ff);
scene.background=skyC;scene.fog=new T.Fog(0x8fd3ff,70,240);
const camera=new T.PerspectiveCamera(60,1,0.3,600);
function resize(){renderer.setPixelRatio(hq?Math.min(devicePixelRatio||1,1.5):1);renderer.setSize(innerWidth,innerHeight);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();}
addEventListener('resize',resize);resize();
const hemi=new T.HemisphereLight(0xffffff,0x7a9a70,0.7);scene.add(hemi);
const sun=new T.DirectionalLight(0xfff0cc,1.1);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);
Object.assign(sun.shadow.camera,{left:-38,right:38,top:38,bottom:-38,near:1,far:300});sun.shadow.camera.updateProjectionMatrix();sun.shadow.bias=-0.0006;
scene.add(sun,sun.target);
const moon=new T.DirectionalLight(0x9db4ff,0);scene.add(moon);
const lampL=new T.PointLight(0xffe2b0,0,16);scene.add(lampL);
const sunM=new T.Mesh(new T.SphereGeometry(8,12,10),new T.MeshBasicMaterial({color:0xfff3b0,fog:false}));
const moonM=new T.Mesh(new T.SphereGeometry(5,12,10),new T.MeshBasicMaterial({color:0xeaf0ff,fog:false}));
scene.add(sunM,moonM);
const sp=[];for(let i=0;i<500;i++){const a=rnd(0,TAU),b=rnd(0.05,1.4),r=300;sp.push(Math.cos(a)*Math.cos(b)*r,Math.sin(b)*r,Math.sin(a)*Math.cos(b)*r);}
const sg=new T.BufferGeometry();sg.setAttribute('position',new T.Float32BufferAttribute(sp,3));
const stars=new T.Points(sg,new T.PointsMaterial({color:0xffffff,size:2,transparent:true,opacity:0,fog:false,sizeAttenuation:false}));scene.add(stars);
const cloudMat=new T.MeshBasicMaterial({color:0xffffff}),clouds=[];
for(let i=0;i<9;i++){const c=new T.Group();for(let k=0;k<4;k++){const s=new T.Mesh(new T.SphereGeometry(rnd(5,9),8,6),cloudMat);s.position.set(k*7-10,rnd(-1,2),rnd(-3,3));s.scale.y=0.55;c.add(s);}c.position.set(rnd(-160,160),rnd(50,70),rnd(-160,160));scene.add(c);clouds.push(c);}

/* ================= STATE ================= */
let tod=9,night=0,state='walk',run=false,frame=0,kind='girl',sleepT=0,todStart=0,sleepGap=0,sleepMsg='';
const mv={x:0,y:0},keys={},cam={yaw:0,pitch:0.38,dist:7};
const pl={c:null,pos:new T.Vector3(0,0,10),yaw:Math.PI,bike:null,wave:0};
const cols=[],carCols=[],bMats=[],npcs=[],bikes=[],cars=[],bubs=[];
const COL=[0xff6fae,0xffd84a,0x7bdcb5,0xb48cff,0xff8a5c,0x6ec6ff];
const mallIn={x1:-21,x2:21,z1:-74,z2:-50},houseIn={x1:-11,x2:11,z1:54,z2:70};
let mallRoof=null,houseRoof=null,dlgN=null;const bed={x:-8,z:65};
const glow=new T.MeshStandardMaterial({color:0x444444,emissive:0xffd27a,emissiveIntensity:0});
const winMat=new T.MeshStandardMaterial({color:0x9fd4ff,emissive:0xffd27a,emissiveIntensity:0});bMats.push(winMat);

/* ================= HELPER 3D ================= */
const mats={},mat=c=>mats[c]||(mats[c]=new T.MeshLambertMaterial({color:c})),M=c=>typeof c==='object'?c:mat(c);
function mesh(g,c,x,y,z,p){const m=new T.Mesh(g,M(c));m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;(p||scene).add(m);return m;}
const box=(w,h,d,c,x,y,z,p)=>mesh(new T.BoxGeometry(w,h,d),c,x,y,z,p);
const cyl=(a,b,h,c,x,y,z,p,s)=>mesh(new T.CylinderGeometry(a,b,h,s||12),c,x,y,z,p);
const sph=(r,c,x,y,z,p)=>mesh(new T.SphereGeometry(r,12,9),c,x,y,z,p);
function plane(w,d,c,x,y,z,p){const m=new T.Mesh(new T.PlaneGeometry(w,d),M(c));m.rotation.x=-Math.PI/2;m.position.set(x,y,z);m.receiveShadow=true;(p||scene).add(m);return m;}
const colBox=(cx,cz,w,d)=>cols.push({x1:cx-w/2,x2:cx+w/2,z1:cz-d/2,z2:cz+d/2});
const wallBox=(cx,cz,w,d,h,c)=>{colBox(cx,cz,w,d);return box(w,h,d,c,cx,h/2,cz);};
function canvasTex(w,h,fn){const c=document.createElement('canvas');c.width=w;c.height=h;fn(c.getContext('2d'),w,h);const t=new T.CanvasTexture(c);t.wrapS=t.wrapT=T.RepeatWrapping;return t;}
function collide(p,r,list){for(const b of list){const cx=Math.max(b.x1,Math.min(p.x,b.x2)),cz=Math.max(b.z1,Math.min(p.z,b.z2));const dx=p.x-cx,dz=p.z-cz,d2=dx*dx+dz*dz;
 if(d2<r*r){if(d2>1e-6){const d=Math.sqrt(d2);p.x=cx+dx/d*r;p.z=cz+dz/d*r;}else{const l=p.x-b.x1,rr=b.x2-p.x,t=p.z-b.z1,bt=b.z2-p.z,m=Math.min(l,rr,t,bt);if(m===l)p.x=b.x1-r;else if(m===rr)p.x=b.x2+r;else if(m===t)p.z=b.z1-r;else p.z=b.z2+r;}}}
 p.x=Math.max(-105,Math.min(105,p.x));p.z=Math.max(-105,Math.min(105,p.z));}
const free=(x,z)=>!cols.some(b=>x>b.x1-0.9&&x<b.x2+0.9&&z>b.z1-0.9&&z<b.z2+0.9);

/* ================= KARAKTER ================= */
const LOOK={girl:{girl:1,hs:0,hair:0xf6d36b,top:0xff4fa3,bottom:0xff8cc6,shoe:0xff9ccb,band:0xff2e93,skin:0xffdcc4},
 boy:{girl:0,hs:2,hair:0x5b3a22,top:0x3b82f6,bottom:0x2c3e66,shoe:0xffffff,skin:0xf2c9a5}};
function makeChar(o){
 const g=new T.Group(),P={},sk=mat(o.skin||0xffdcc4),H=0.88;
 const add=(geo,m,x,y,z,par)=>{const me=new T.Mesh(geo,m);me.position.set(x,y,z);me.castShadow=true;(par||g).add(me);return me;};
 P.legL=new T.Group();P.legR=new T.Group();
 [P.legL,P.legR].forEach((l,i)=>{l.position.set(i?0.11:-0.11,H,0);g.add(l);
  add(new T.CylinderGeometry(0.07,0.06,0.78,8),o.girl?sk:mat(o.bottom),0,-0.4,0,l);
  add(new T.SphereGeometry(0.1,8,6),mat(o.shoe||0xffffff),0,-0.82,0.04,l).scale.set(1,0.65,1.5);});
 const B=P.body=new T.Group();B.position.y=H;g.add(B);
 add(new T.CylinderGeometry(0.17,0.19,0.5,10),mat(o.top),0,0.27,0,B);
 if(o.girl){P.skirt=add(new T.CylinderGeometry(0.19,0.42,0.6,14),mat(o.bottom),0,-0.02,0,B);add(new T.TorusGeometry(0.19,0.025,6,14),mat(0xffffff),0,0.04,0,B).rotation.x=Math.PI/2;}
 else add(new T.CylinderGeometry(0.19,0.18,0.14,10),mat(0x222a35),0,0.03,0,B);
 P.armL=new T.Group();P.armR=new T.Group();
 [P.armL,P.armR].forEach((a,i)=>{a.position.set(i?0.25:-0.25,0.5,0);B.add(a);
  add(new T.CylinderGeometry(0.055,0.045,0.55,8),sk,0,-0.27,0,a);
  add(new T.SphereGeometry(0.06,8,6),sk,0,-0.56,0,a);
  add(new T.CylinderGeometry(0.07,0.065,o.girl?0.12:0.22,8),mat(o.top),0,-0.06,0,a);});
 const hd=P.head=new T.Group();hd.position.y=0.82;B.add(hd);
 add(new T.CylinderGeometry(0.05,0.06,0.14,8),sk,0,-0.21,0,hd);
 add(new T.SphereGeometry(0.23,16,12),sk,0,0,0,hd).scale.set(1,1.05,1);
 [-1,1].forEach(s=>{
  add(new T.SphereGeometry(0.036,8,6),mat(0xffffff),s*0.085,0.02,0.195,hd).scale.z=0.5;
  add(new T.SphereGeometry(0.023,8,6),mat(o.girl?0x2b7bd8:0x3a2a1a),s*0.085,0.02,0.213,hd);
  add(new T.SphereGeometry(0.03,8,6),mat(0xff9fb3),s*0.14,-0.05,0.17,hd).scale.set(1,0.6,0.5);});
 add(new T.TorusGeometry(0.05,0.01,6,10,Math.PI),mat(o.girl?0xd23a6a:0x8a3b3b),0,-0.06,0.215,hd).rotation.z=Math.PI;
 const hc=mat(o.hair);
 add(new T.SphereGeometry(0.25,14,10,0,TAU,0,Math.PI*0.44),hc,0,0.01,-0.005,hd);
 if(o.hs===0)add(new T.CylinderGeometry(0.22,0.13,0.72,10),hc,0,-0.28,-0.14,hd).scale.z=0.55;
 else if(o.hs===1){add(new T.SphereGeometry(0.11,10,8),hc,0,0.25,-0.06,hd);add(new T.CylinderGeometry(0.235,0.2,0.2,10),hc,0,-0.02,-0.08,hd).scale.z=0.6;}
 if(o.band)add(new T.TorusGeometry(0.262,0.018,6,16,Math.PI),mat(o.band),0,0.01,0,hd);
 if(o.hat){add(new T.CylinderGeometry(0.25,0.26,0.12,12),mat(o.hat),0,0.2,0,hd);add(new T.BoxGeometry(0.3,0.02,0.16),mat(o.hat),0,0.15,0.25,hd);}
 return{g,P,amp:0,ph:0,t:Math.random()*9};
}
function anim(c,dt,spd,runF,mode){
 const P=c.P;c.t+=dt;const t=c.t;
 if(mode==='ride'){P.legL.rotation.set(-0.55,0,0.2);P.legR.rotation.set(-0.55,0,-0.2);P.armL.rotation.set(-1.0,0,-0.1);P.armR.rotation.set(-1.0,0,0.1);P.body.position.y=0.88;P.body.rotation.set(0.12,0,0);P.head.rotation.y=0;return;}
 const ta=spd>0.15?(runF?1:0.62):0;c.amp+=(ta-c.amp)*Math.min(1,dt*9);
 if(c.amp>0.05)c.ph+=dt*(runF?12.5:8.5);
 const s=Math.sin(c.ph),a=c.amp,idle=Math.sin(t*1.4)*0.03;
 P.legL.rotation.set(s*a*0.95,0,0);P.legR.rotation.set(-s*a*0.95,0,0);
 P.armL.rotation.set(-s*a*0.85+idle,0,-0.08);P.armR.rotation.set(s*a*0.85-idle,0,0.08);
 P.body.position.y=0.88+Math.abs(Math.cos(c.ph))*a*0.05+Math.sin(t*2)*0.006*(1-a);
 P.body.rotation.set(a*(runF?0.22:0.06),-s*a*0.12,s*a*0.04);
 P.head.rotation.y=Math.sin(t*0.7)*0.18*(1-a);P.head.rotation.x=Math.sin(t*0.9)*0.04;
 if(P.skirt){const k=1+Math.abs(s)*a*0.08;P.skirt.scale.set(k,1,k);}
 if(mode==='wave'){P.armR.rotation.set(0,0,2.4+Math.sin(t*11)*0.35);}
}

/* ================= DUNIA ================= */
function buildGround(){
 plane(500,500,0x7ccf7a,0,0,0);
 const pz=cyl(20,20,0.1,0xf9c9de,0,0.03,0,null,40);pz.castShadow=false;
 const ft=cyl(3.2,3.4,0.8,0xffffff,0,0.4,0,null,24);cyl(2.8,2.8,0.1,0x5ec8ff,0,0.82,0,null,24);cyl(0.3,0.4,2.2,0xffa6c9,0,1.5,0,null,10);sph(0.6,0xff7ab8,0,2.8,0);colBox(0,0,6.8,6.8);
 plane(144,8,0x4a4a55,28,0.07,0);plane(8,98,0x4a4a55,0,0.07,1);
 for(let x=-40;x<100;x+=6)plane(2.4,0.3,0xffffff,x,0.09,0);
 for(let z=-46;z<50;z+=6)plane(0.3,2.4,0xffffff,0,0.09,z);
 for(let i=0;i<8;i++){const a=i/8*TAU+0.4;lamp(Math.cos(a)*18,Math.sin(a)*18);}
}
function lamp(x,z){cyl(0.1,0.13,5,0x555566,x,2.5,z);sph(0.38,glow,x,5.1,z);colBox(x,z,0.4,0.4);}
function buildPark(){
 plane(46,60,0x62c06a,-62,0.04,0);
 cyl(7,7,0.1,new T.MeshLambertMaterial({color:0x5ec8ff,emissive:0x0a3a5a}),-68,0.07,12,null,32);colBox(-68,12,12,12);
 plane(40,3.6,0xf3d9b5,-62,0.09,0);
 for(let i=0,n=0;i<80&&n<22;i++){const x=rnd(-84,-42),z=rnd(-27,27);if(Math.abs(z)<5||Math.hypot(x+68,z-12)<10||Math.hypot(x+50,z+8)<5)continue;n++;
  cyl(0.25,0.35,2.4,0x8b5a2b,x,1.2,z,null,8);const c=pick([0x3fae4f,0x2e9a58,0x57c26b]);sph(1.7,c,x,3.6,z);sph(1.2,c,x+0.4,4.9,z);colBox(x,z,1,1);}
 const fl=new T.InstancedMesh(new T.SphereGeometry(0.22,6,5),new T.MeshLambertMaterial({color:0xffffff}),140),dm=new T.Object3D(),cc=new T.Color();
 for(let i=0;i<140;i++){let x,z;do{x=rnd(-86,-42);z=rnd(-28,28);}while(Math.abs(z)<3||Math.hypot(x+68,z-12)<8);dm.position.set(x,0.22,z);dm.updateMatrix();fl.setMatrixAt(i,dm.matrix);fl.setColorAt(i,cc.set(pick([0xff6fae,0xffd84a,0xffffff,0xb48cff,0xff8a5c])));}
 fl.instanceColor.needsUpdate=true;scene.add(fl);
 [[-56,4],[-56,-4],[-72,4],[-72,-4]].forEach(([x,z])=>{box(2,0.15,0.7,0xc58b55,x,0.55,z);box(2,0.6,0.12,0xc58b55,x,0.95,z+(z>0?0.35:-0.35));colBox(x,z,2,0.8);});
 box(1.6,0.9,1.2,0xffffff,-50,0.6,-8);cyl(0.1,0.1,2,0xdddddd,-50,1.5,-8);cyl(0,1.8,0.9,0xff6fae,-50,2.7,-8,null,12);colBox(-50,-8,1.8,1.4);
 cyl(0.1,0.1,3.6,0xffffff,-76,1.8,-16);cyl(0.1,0.1,3.6,0xffffff,-72,1.8,-16);box(5,0.15,0.15,0xffffff,-74,3.5,-16);
 for(let x=-82;x<=-42;x+=8){lamp(x,-5);}
}
function cityMat(c,w,h){const m=new T.MeshLambertMaterial({color:c,map:winMap.clone(),emissive:0xffcf70,emissiveMap:winMask.clone(),emissiveIntensity:0});
 m.map.repeat.set(w/4,h/4);m.emissiveMap.repeat.set(w/4,h/4);m.map.needsUpdate=m.emissiveMap.needsUpdate=true;bMats.push(m);return m;}
const winMap=canvasTex(64,64,(g,w,h)=>{g.fillStyle='#fff';g.fillRect(0,0,w,h);g.fillStyle='#7fb6e8';g.fillRect(10,12,44,34);g.fillStyle='#cfe8ff';g.fillRect(10,12,44,10);});
const winMask=canvasTex(64,64,(g,w,h)=>{g.fillStyle='#000';g.fillRect(0,0,w,h);g.fillStyle='#fff';g.fillRect(10,12,44,34);});
function makeCar(x,dir,col){const z=dir>0?-2.2:2.2,g=new T.Group();
 box(2,0.7,4.2,col,0,0.75,0,g);box(1.7,0.65,2.2,0xdff3ff,0,1.4,-0.2,g);
 [-1,1].forEach(s=>[-1.3,1.3].forEach(zz=>{cyl(0.38,0.38,0.3,0x222222,s*1.02,0.38,zz,g).rotation.z=Math.PI/2;}));
 [-0.7,0.7].forEach(s=>box(0.4,0.2,0.1,glow,s,0.85,2.12,g));
 g.position.set(x,0,z);g.rotation.y=dir>0?Math.PI/2:-Math.PI/2;scene.add(g);
 cars.push({g,x,dir,sp:rnd(5,8)});carCols.push({x1:0,x2:0,z1:z-1.05,z2:z+1.05});}
function buildCity(){
 plane(62,100,0x9aa0ae,67,0.04,0);
 const cs=[0xffb3c7,0xb3d4ff,0xffe0a3,0xc9b3ff,0xa8e6cf,0xffc9a3];
 [-1,1].forEach(sd=>{
  for(let i=0;i<4;i++){const w=rnd(10,13),h=pick([18,26,34]),d=12,x=47+i*14,z=sd*20;
   box(w,h,d,cityMat(cs[(i+(sd>0?2:0))%6],w,h),x,h/2,z);box(w+0.6,0.8,d+0.6,0xffffff,x,h+0.4,z);box(w,1.1,3,pick(COL),x,3.2,z-sd*7.2);colBox(x,z,w,d);}
  for(let i=0;i<3;i++){const w=12,h=pick([36,44,52]),d=12,x=52+i*16,z=sd*34;box(w,h,d,cityMat(cs[(i+3)%6],w,h),x,h/2,z);box(w+0.6,0.8,d+0.6,0xffffff,x,h+0.4,z);colBox(x,z,w,d);}
  for(let x=26;x<=92;x+=11)lamp(x,sd*4.9);
 });
 [30,50,70,92].forEach((x,i)=>makeCar(x,i%2?-1:1,pick([0xff4d6d,0x4da3ff,0xffc94d,0x8be28b,0xb48cff])));
}
function buildMall(){
 const cx=0,cz=-62,W=44,D=26,H=12,wc=0xffc2dc,fz=cz+D/2;
 const chk=new T.MeshLambertMaterial({map:canvasTex(64,64,g=>{g.fillStyle='#fff3f8';g.fillRect(0,0,64,64);g.fillStyle='#ffd6e8';g.fillRect(0,0,32,32);g.fillRect(32,32,32,32);})});chk.map.repeat.set(21,12);
 plane(W-2,D-2,chk,cx,0.09,cz);
 wallBox(cx,cz-D/2,W,1,H,wc);wallBox(cx-W/2,cz,1,D,H,wc);wallBox(cx+W/2,cz,1,D,H,wc);
 const glass=new T.MeshLambertMaterial({color:0xbfe9ff,transparent:true,opacity:0.5});
 [-13,13].forEach(s=>{wallBox(cx+s,fz,18,1,3,wc);box(18,7,0.4,glass,cx+s,6.5,fz);box(18,2,1,wc,cx+s,11,fz);});
 box(8,2,1,wc,0,11,fz);cyl(0.6,0.6,H,0xff7ab8,-4.6,H/2,fz+0.8);cyl(0.6,0.6,H,0xff7ab8,4.6,H/2,fz+0.8);
 mallRoof=box(W+1,1,D+1,0xfff0f6,cx,H+0.5,cz);
 const stx=canvasTex(512,128,(g,w,h)=>{const gr=g.createLinearGradient(0,0,w,0);gr.addColorStop(0,'#ff3d9a');gr.addColorStop(1,'#ff9acb');g.fillStyle=gr;g.fillRect(0,0,w,h);g.strokeStyle='#fff';g.lineWidth=6;g.strokeRect(6,6,w-12,h-12);g.fillStyle='#fff';g.font='bold 74px sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText('BARBIE MALL',w/2,h/2+4);});
 stx.wrapS=stx.wrapT=T.ClampToEdgeWrapping;
 const sg2=new T.Mesh(new T.PlaneGeometry(24,6),new T.MeshBasicMaterial({map:stx}));sg2.position.set(0,H+4,fz+0.2);scene.add(sg2);
 [-9,0,9].forEach(x=>box(0.3,3,0.3,0xcccccc,x,H+1.5,fz+0.1));
 const ceil=(x,z)=>box(3,0.2,1,glow,x-cx,-0.6,z-cz,mallRoof);[-12,0,12].forEach(x=>[-56,-68].forEach(z=>ceil(x,z)));
 const pl2=new T.PointLight(0xfff0f5,0.7,45);pl2.position.set(0,9,-62);scene.add(pl2);
 for(let x=-18;x<=18;x+=6){box(4.5,3,0.9,0xffe6f0,x,1.5,-74);for(let k=0;k<4;k++)box(0.7,0.8,0.6,pick(COL),x-1.5+k,3.4,-74);colBox(x,-74,4.5,0.9);}
 [-14,-8,8,14].forEach(x=>[-64,-58].forEach(z=>{cyl(0.05,0.05,1.7,0xcccccc,x-1.2,0.85,z,null,6);cyl(0.05,0.05,1.7,0xcccccc,x+1.2,0.85,z,null,6);box(2.4,0.05,0.05,0xcccccc,x,1.7,z);for(let i=0;i<5;i++)box(0.35,0.9,0.1,pick(COL),x-1+i*0.5,1.2,z);colBox(x,z,2.6,0.6);}));
 box(8,1.2,2.2,0xff8fc0,14,0.6,-68.5);colBox(14,-68.5,8,2.2);box(8,1.2,2.2,0xffd166,-14,0.6,-68.5);colBox(-14,-68.5,8,2.2);
 [-6,0,6].forEach(x=>{cyl(0.8,0.8,0.1,0xffffff,x,1,-56);cyl(0.1,0.1,1,0xcccccc,x,0.5,-56);colBox(x,-56,1.6,1.6);[-1,1].forEach(s=>cyl(0.35,0.35,0.6,0xff6fae,x+s*1.3,0.3,-56));});
 [[-20,-52],[20,-52],[-20,-72],[20,-72]].forEach(([x,z])=>{cyl(0.5,0.4,0.8,0xffffff,x,0.4,z);sph(0.8,0x3fae4f,x,1.5,z);colBox(x,z,1.2,1.2);});
 [-16,16].forEach((x,i)=>{const c=makeChar({girl:1,hs:i,hair:i?0x3b2314:0xf6d36b,top:pick(COL),bottom:pick(COL),shoe:0xffffff,skin:0xf3e4da});c.g.position.set(x,0,-53);scene.add(c.g);anim(c,0,0,false,'walk');});
}
function buildHouse(){
 const cx=0,cz=62,W=24,D=18,H=7,wc=0xffd1e3,fz=cz-D/2;
 const wd=new T.MeshLambertMaterial({map:canvasTex(64,64,(g,w,h)=>{g.fillStyle='#e8c39e';g.fillRect(0,0,w,h);g.fillStyle='#d4a97c';for(let i=0;i<4;i++)g.fillRect(0,i*16,w,2);})});wd.map.repeat.set(12,9);
 plane(W-2,D-2,wd,cx,0.09,cz);
 plane(40,16,0x8be28b,0,0.05,44.5);plane(4,9,0xf0d8c8,0,0.1,48.5);
 wallBox(cx,cz+D/2,W,1,H,wc);wallBox(cx-W/2,cz,1,D,H,wc);wallBox(cx+W/2,cz,1,D,H,wc);
 wallBox(cx-7.25,fz,9.5,1,H,wc);wallBox(cx+7.25,fz,9.5,1,H,wc);box(5,2,1,wc,0,H-1,fz);
 [-8,8].forEach(x=>box(2.4,1.6,0.2,winMat,x,3.5,fz-0.5));[58,66].forEach(z=>[-1,1].forEach(s=>box(0.2,1.6,2.4,winMat,s*(W/2+0.5),3.5,z)));
 const rg=new T.Group();rg.position.set(cx,H,cz);rg.scale.z=D/W;scene.add(rg);
 const rm=new T.Mesh(new T.ConeGeometry(W*0.76,5,4),mat(0xc94a7f));rm.rotation.y=Math.PI/4;rm.position.y=2.5;rm.castShadow=true;rg.add(rm);houseRoof=rg;
 const hl=new T.PointLight(0xffe0c0,0.8,30);hl.position.set(0,5.5,62);scene.add(hl);
 box(2.4,0.5,3.2,0xb5835a,bed.x,0.35,bed.z);box(2.2,0.25,3.0,0xffc2dc,bed.x,0.72,bed.z);box(1.4,0.18,0.7,0xffffff,bed.x,0.95,bed.z-1.1);box(2.2,0.2,1.6,0xff6fae,bed.x,0.9,bed.z+0.5);box(2.6,1.4,0.15,0xb5835a,bed.x,1,bed.z-1.65);colBox(bed.x,bed.z,2.6,3.4);
 box(3.2,4.5,1,0xe9c9a8,-9.5,2.25,69.8);colBox(-9.5,69.8,3.2,1);box(0.8,0.8,0.8,0xe9c9a8,-11,0.4,63.3);colBox(-11,63.3,0.8,0.8);
 box(4,0.6,1.6,0xff8fc0,6,0.4,66);box(4,0.9,0.4,0xff8fc0,6,0.95,66.9);colBox(6,66,4,1.8);box(0.3,1.6,3,0x222222,11.6,2.2,62);
 cyl(1.1,1.1,0.1,0xffffff,5,0.9,61);cyl(0.1,0.1,0.8,0xcccccc,5,0.45,61);colBox(5,61,2.2,2.2);
 plane(5,5,0xffa6c9,5,0.11,63.5);box(7,1.1,1.2,0xffffff,7,0.55,70.2);colBox(7,70.2,7,1.2);
 cyl(0.25,0.35,2.4,0x8b5a2b,-17,1.2,49,null,8);sph(1.8,0x3fae4f,-17,3.6,49);colBox(-17,49,1,1);box(0.5,1.2,0.5,0xffffff,3.4,0.6,50.5);colBox(3.4,50.5,0.5,0.5);
 [-8,8].forEach(x=>lamp(x,50));
}
const NPC_DATA=[
 {name:'Sari',role:'Penjual es krim',x:-50,z:-6,m:'stay',L:[1,1,0x6b3a1e,0xffffff,0xff6f91,0xf2c9a5],t:['Halo! Mau es krim? 🍦','Aku jaga gerobak es krim di taman ini.','Coba rasa stroberi, paling laris!','Kemarin ada bebek ikut antre es krim, lucu banget!']},
 {name:'Dika',role:'Pelari pagi',x:-60,z:-15,m:'w',r:[-84,-44,-26,26],s:3.2,L:[0,2,0x222222,0xf97316,0x1f2937,0xd9a67a],t:['Hai! Lagi lari keliling taman nih 🏃','Targetku 10 putaran hari ini.','Kalau capek, naik motor aja dari alun-alun!','Katanya mall punya diskon besar hari ini.']},
 {name:'Nenek Ratna',role:'Jalan sore',x:-70,z:-20,m:'w',r:[-82,-46,-26,-8],s:0.9,L:[1,1,0xdddddd,0x9b59b6,0x6c3483,0xf2c9a5],t:['Halo, Nak 😊','Nenek lagi lihat bunga-bunga cantik.','Jangan lupa tidur cukup biar sehat ya.','Dulu taman ini cuma lapangan kosong, lho.']},
 {name:'Mira',role:'Pengunjung mall',x:-5,z:-60,m:'w',r:[-18,18,-70,-53],s:1.4,L:[1,0,0x3b2314,0xffd166,0x06d6a0,0xe8b48c],t:['Hai! Kamu juga belanja? 🛍','Lagi cari tas pink yang lucu.','Toko baju dekat pintu lagi diskon!','Aku sudah muter mall tiga kali, belum beli apa-apa 😂']},
 {name:'Tasya',role:'Kasir mall',x:14,z:-70.8,m:'stay',L:[1,1,0x222222,0xffffff,0xc0392b,0xf6d3b8],t:['Selamat datang di Barbie Mall! ✨','Aku jaga kasir, hari ini ramai.','Belanja dulu, lalu istirahat di kafe ya.','Tadi ada yang beli sepatu sepuluh pasang!']},
 {name:'Bima',role:'Satpam mall',x:0,z:-43,m:'w',r:[-20,20,-47,-39],s:1.3,L:[0,2,0x222222,0x2d3a8c,0x1a1f4b,0xc68a5a,{hat:0x1a1f4b}],t:['Selamat datang! Jaga ketertiban ya 👮','Aku patroli keliling area mall.','Parkir motor di depan mall aja.','Malam hari lampu mall cantik banget.']},
 {name:'Kevin',role:'Barista',x:-14,z:-70.8,m:'stay',L:[0,2,0x7b4b2a,0xffffff,0x2d2d2d,0xf2c9a5],t:['Mau jus atau kopi? ☕','Lagi bikin jus jeruk spesial.','Jus jeruk di sini juara!','Aku pernah bikin latte art bentuk hati 💖']},
 {name:'Rani',role:'Fotografer',x:55,z:8,m:'w',r:[40,92,6,11],s:1.4,L:[1,0,0x2b1b17,0x38bdf8,0x1e3a5f,0xc68a5a],t:['Hai! Boleh aku foto? 📸','Lagi cari spot foto bagus di kota.','Sore hari langit kota paling cantik.','Kemarin ada kucing yang pose sendiri!']},
 {name:'Pak Joko',role:'Tukang ojek',x:54.5,z:-8.5,m:'stay',L:[0,2,0x333333,0x22c55e,0x374151,0xb07a50,{hat:0x16a34a}],t:['Mau ojek? 🏍','Nunggu penumpang di pinggir jalan.','Naik motor di jalan raya seru, awas mobil!','Kota ini ramai terus, apalagi malam.']},
 {name:'Lina',role:'Tetangga',x:0,z:46,m:'w',r:[-10,10,43,50],s:1.1,L:[1,0,0xb5651d,0xa7f3d0,0xf472b6,0xf2c9a5],t:['Halo tetangga! 🌸','Lagi nyiram bunga di halaman.','Kalau ngantuk, tidur aja di rumah, kasurnya empuk.','Katanya malam ini bintangnya banyak.']}];
function buildNPCs(){
 NPC_DATA.forEach(d=>{const[l,hs,hair,top,bottom,skin,ex]=d.L;
  const c=makeChar(Object.assign({girl:l,hs,hair,top,bottom,skin,shoe:l?0xffffff:0x333333},ex||{}));scene.add(c.g);
  const tag=document.createElement('div');tag.className='tag';tag.textContent=d.name;$('bubs').appendChild(tag);
  const n={name:d.name,role:d.role,t:d.t,c,tag,pos:new T.Vector3(d.x,0,d.z),yaw:rnd(0,TAU),state:'idle',m:d.m,r:d.r,speed:d.s||0,wait:rnd(0,3),tx:d.x,tz:d.z,t2:rnd(3,9),waveT:0,talkT:0,lp:new T.Vector3(d.x,0,d.z),lt:0};
  npcs.push(n);});
}
function makeBike(x,z,yaw){
 const g=new T.Group(),b={g,v:0,yaw,pos:new T.Vector3(x,0,z),wheels:[]};
 [-0.75,0.75].forEach(zz=>{const pv=new T.Group();pv.position.set(0,0.36,zz);g.add(pv);
  const w=new T.Mesh(new T.CylinderGeometry(0.36,0.36,0.16,16),mat(0x2a2a33));w.rotation.z=Math.PI/2;w.castShadow=true;pv.add(w);
  const h=new T.Mesh(new T.CylinderGeometry(0.16,0.16,0.18,10),mat(0xffd1e6));h.rotation.z=Math.PI/2;pv.add(h);b.wheels.push(pv);
  box(0.2,0.08,0.9,0xff5fa8,0,0.8,zz*0.95,g);});
 box(0.38,0.34,1.2,0xff5fa8,0,0.55,-0.05,g);box(0.34,0.14,0.75,0x2a2a33,0,0.82,-0.3,g);
 box(0.14,0.7,0.14,0xcccccc,0,0.75,0.78,g).rotation.x=-0.25;box(0.8,0.07,0.07,0x333333,0,1.08,0.7,g);
 sph(0.1,glow,0,0.98,0.9,g);box(0.5,0.05,0.9,0xffa6cf,0,0.28,0.05,g);
 g.position.copy(b.pos);g.rotation.y=yaw;scene.add(g);bikes.push(b);
}
function buildBikes(){makeBike(6,6,0.5);makeBike(-46,4,1.5);makeBike(52,-7,-1.5);makeBike(7,-44,0);makeBike(6,48,3);}

/* ================= WAKTU / LINGKUNGAN ================= */
const cNight=new T.Color(0x0b1030),cDay=new T.Color(0x8fd3ff),cDusk=new T.Color(0xff9a7a);
function env(){
 const a=(tod-6)/24*TAU,el=Math.sin(a),day=Math.min(1,Math.max(0,(el+0.12)/0.4));night=1-day;
 const dusk=Math.max(0,1-Math.abs(el)/0.28)*0.7;
 skyC.copy(cNight).lerp(cDay,day).lerp(cDusk,dusk);scene.fog.color.copy(skyC);
 const f=pl.pos;hemi.intensity=0.2+0.55*day;
 sun.position.set(f.x+Math.cos(a)*90,el*90+8,f.z+35);sun.target.position.set(f.x,0,f.z);sun.intensity=1.15*day;
 moon.position.set(f.x-Math.cos(a)*90,-el*90+8,f.z-35);moon.intensity=0.5*night;
 sunM.position.set(f.x+Math.cos(a)*230,el*230,f.z+90);moonM.position.set(f.x-Math.cos(a)*230,-el*230,f.z-90);
 stars.position.set(f.x,0,f.z);stars.material.opacity=night;
 bMats.forEach(m=>m.emissiveIntensity=night*1.1);glow.emissiveIntensity=night*1.6;
 lampL.position.set(f.x,3,f.z);lampL.intensity=night*0.9;cloudMat.color.setScalar(0.25+0.75*day);
}

/* ================= BUBBLE & DIALOG ================= */
function say(obj,text,ttl){for(let i=bubs.length-1;i>=0;i--)if(bubs[i].obj===obj){bubs[i].el.remove();bubs.splice(i,1);}
 const el=document.createElement('div');el.className='bub';el.textContent=text;$('bubs').appendChild(el);bubs.push({el,obj,ttl:ttl||2.8});}
const _v=new T.Vector3();
function put(el,y){_v.project(camera);const ok=_v.z<1&&Math.abs(_v.x)<1.15;el.style.display=ok?'block':'none';
 el.style.transform='translate('+((_v.x*0.5+0.5)*innerWidth)+'px,'+((-_v.y*0.5+0.5)*innerHeight)+'px) translate(-50%,-100%)';}
function updBubs(dt){
 for(let i=bubs.length-1;i>=0;i--){const b=bubs[i];b.ttl-=dt;if(b.ttl<=0){b.el.remove();bubs.splice(i,1);continue;}
  (b.obj===pl?pl.c.g:b.obj.c.g).getWorldPosition(_v);_v.y+=2.35;put(b.el);}
 npcs.forEach(n=>{if(n.pos.distanceTo(pl.pos)<11){n.c.g.getWorldPosition(_v);_v.y+=2.05;put(n.tag);}else n.tag.style.display='none';});
}
function nearNpc(r){let best=null,bd=r;npcs.forEach(n=>{const d=n.pos.distanceTo(pl.pos);if(d<bd){bd=d;best=n;}});return best;}
function nearBike(r){let best=null,bd=r;bikes.forEach(b=>{const d=b.pos.distanceTo(pl.pos);if(d<bd){bd=d;best=b;}});return best;}
function openDlg(n){dlgN=n;$('dn').textContent=n.name+' · '+n.role;$('dt').textContent=n.t[0];$('dlg').style.display='block';
 const ch=$('dch');ch.innerHTML='';
 [['Lagi ngapain?',1],['Ada rekomendasi?',2],['Cerita dong!',3],['Dadah 👋',0]].forEach(([l,i])=>{const b=document.createElement('button');b.textContent=l;
  b.onclick=()=>{if(i===0){say(pl,'Dadah, '+n.name+'! 👋');say(n,pick(['Dadah, sampai jumpa! 👋','Daaah~ hati-hati ya!','Sampai ketemu lagi! 💖']));closeDlg();}
   else{say(pl,l,1.8);setTimeout(()=>{$('dt').textContent=n.t[i];say(n,n.t[i],3.5);},600);}};ch.appendChild(b);});}
function closeDlg(){if(dlgN)dlgN.state='idle';dlgN=null;$('dlg').style.display='none';}
function greet(){if(state!=='walk')return;const n=nearNpc(4.5);pl.wave=1.6;
 if(!n){say(pl,pick(['Halo semuanya! 👋','Hai hai~ ✨','Selamat datang di Barbie Mall! 💖']));return;}
 closeDlg();n.state='talk';n.talkT=0;say(pl,pick(['Halo, '+n.name+'! 👋','Hai '+n.name+'~ 💖','Permisi, boleh ngobrol?']));
 setTimeout(()=>{if(n.state!=='talk')return;say(n,n.t[0],3.2);openDlg(n);},900);}
let tT;function toast(s){const t=$('toast');t.textContent=s;t.style.opacity=1;clearTimeout(tT);tT=setTimeout(()=>t.style.opacity=0,2200);}

/* ================= AKSI ================= */
function setChar(k){kind=k;const old=pl.c;if(old&&old.g.parent)old.g.parent.remove(old.g);const c=makeChar(Object.assign({},LOOK[k]));pl.c=c;
 if(state==='ride'){pl.bike.g.add(c.g);c.g.position.set(0,0.12,-0.22);}else scene.add(c.g);}
function mount(){if(state!=='walk')return;const b=nearBike(3.6);if(!b){toast('Dekati motor dulu 🏍');return;}
 state='ride';pl.bike=b;b.g.add(pl.c.g);pl.c.g.position.set(0,0.12,-0.22);pl.c.g.rotation.set(0,0,0);run=false;$('bRun').classList.remove('on');closeDlg();}
function dismount(){const b=pl.bike;if(!b)return;scene.add(pl.c.g);pl.pos.set(b.pos.x+Math.cos(b.yaw)*1.3,0,b.pos.z-Math.sin(b.yaw)*1.3);pl.yaw=b.yaw;b.v=0;b.g.rotation.z=0;pl.bike=null;state='walk';pl.c.g.rotation.set(0,pl.yaw,0);}
function sleep(){if(state!=='walk')return;if(Math.hypot(pl.pos.x-bed.x,pl.pos.z-bed.z)>4.5){toast('Dekati kasur di dalam rumah dulu 🛏');return;}
 state='sleep';sleepT=0;todStart=tod;const target=(tod>=6&&tod<17)?18:7;sleepGap=(target-tod+24)%24;sleepMsg=target===7?'Selamat pagi! ☀️':'Segar lagi! ✨';closeDlg();}
function teleport(x,z){if(state==='sleep')return;if(state==='ride')dismount();pl.pos.set(x,0,z);}

/* ================= UPDATE ================= */
function updatePlayer(dt){
 const c=pl.c;let jx=mv.x+((keys.d||keys.arrowright)?1:0)-((keys.a||keys.arrowleft)?1:0),jy=mv.y+((keys.w||keys.arrowup)?1:0)-((keys.s||keys.arrowdown)?1:0);
 const mag=Math.min(1,Math.hypot(jx,jy)),fx=-Math.sin(cam.yaw),fz=-Math.cos(cam.yaw),rx=Math.cos(cam.yaw),rz=-Math.sin(cam.yaw);
 let dx=rx*jx+fx*jy,dz=rz*jx+fz*jy;const len=Math.hypot(dx,dz)||1;dx/=len;dz/=len;
 if(state==='walk'){
  const sp=(run||keys.shift?7:3.4)*mag;
  if(mag>0.12){pl.pos.x+=dx*sp*dt;pl.pos.z+=dz*sp*dt;pl.yaw=lerpA(pl.yaw,Math.atan2(dx,dz),1-Math.exp(-dt*12));}
  collide(pl.pos,0.45,cols);collide(pl.pos,0.45,carCols);
  c.g.position.copy(pl.pos);c.g.rotation.y=pl.yaw;
  if(pl.wave>0)pl.wave-=dt;
  anim(c,dt,mag>0.12?sp:0,(run||keys.shift)&&mag>0.6,pl.wave>0?'wave':'walk');
 }else if(state==='ride'){
  const b=pl.bike,tg=mag>0.12?Math.atan2(dx,dz):b.yaw,sd=wrapA(tg-b.yaw);
  if(mag>0.12)b.yaw=lerpA(b.yaw,tg,1-Math.exp(-dt*4.5));
  const tv=mag>0.12?11*mag*Math.max(0.25,Math.cos(b.yaw)*b.v*dt;collide(b.pos,0.8,cols);collide(b.pos,0.8,carCols);
  b.g.position.copy(b.pos);b.g.rotation.y=b.yaw;b.g.rotation.z+=((-sd*0.3*b.v/11)-b.g.rotation.z)*Math.min(1,dt*6);
  b.wheels.forEach(w=>w.rotation.x+=b.v*dt/0.36);pl.pos.copy(b.pos);anim(c,dt,0,false,'ride');
 }else if(state==='sleep'){
  sleepT+=dt;const s=Math.min(1,sleepT/4.2);tod=(todStart+sleepGap*s)%24;
  $('fade').style.opacity=s<0.15?s/0.15:s>0.85?(1-s)/0.15:1;
  c.g.position.set(bed.x,1.05,bed.z+1.05);c.g.rotation.set(-Math.PI/2,0,0);anim(c,dt,0,false,'walk');
  if(frame%110===0)say(pl,'Zzz… 💤',2);
  if(s>=1){state='walk';pl.pos.set(bed.x+2.3,0,bed.z+0.4);pl.yaw=Math.PI;c.g.rotation.set(0,pl.yaw,0);$('fade').style.opacity=0;say(pl,sleepMsg);}
 }
}
function pickTarget(n){for(let i=0;i<14;i++){const x=rnd(n.r[0],n.r[1]),z=rnd(n.r[2],n.r[3]);if(free(x,z)){n.tx=x;n.tz=z;return;}}}
function updateNPC(n,dt){
 let sp=0,mode='walk';
 if(n.state==='talk'){n.talkT+=dt;n.yaw=lerpA(n.yaw,Math.atan2(pl.pos.x-n.pos.x,pl.pos.z-n.pos.z),1-Math.exp(-dt*8));if(n.talkT<1.6)mode='wave';}
 else if(n.m==='stay'){n.t2-=dt;if(n.t2<0){n.t2=rnd(6,14);n.waveT=1.6;}if(n.waveT>0){n.waveT-=dt;mode='wave';}}
 else if(n.wait>0)n.wait-=dt;
 else{const dx=n.tx-n.pos.x,dz=n.tz-n.pos.z,d=Math.hypot(dx,dz);
  if(d<0.7){n.wait=rnd(1.5,5);pickTarget(n);}
  else{sp=n.speed;n.pos.x+=dx/d*sp*dt;n.pos.z+=dz/d*sp*dt;n.yaw=lerpA(n.yaw,Math.atan2(dx,dz),1-Math.exp(-dt*8));
   n.lt+=dt;if(n.lt>1.5){if(n.pos.distanceTo(n.lp)<0.4)pickTarget(n);n.lp.copy(n.pos);n.lt=0;}}}
 collide(n.pos,0.45,cols);n.c.g.position.copy(n.pos);n.c.g.rotation.y=n.yaw;anim(n.c,dt,sp,n.speed>2.5,mode);
}
function separate(){for(let i=0;i<npcs.length;i++){const a=npcs[i].pos;for(let j=i+1;j<=npcs.length;j++){const isP=j===npcs.length,b=isP?pl.pos:npcs[j].pos;
 const dx=b.x-a.x,dz=b.z-a.z,d=Math.hypot(dx,dz);if(d<0.8&&d>0.001){const p=(0.8-d)/2,nx=dx/d*p,nz=dz/d*p;a.x-=nx;a.z-=nz;if(!isP){b.x+=nx;b.z+=nz;}}}}}
function inside(){const p=pl.pos;let r=null;
 if(p.x>mallIn.x1&&p.x<mallIn.x2&&p.z>mallIn.z1&&p.z<mallIn.z2)r=mallIn;else if(p.x>houseIn.x1&&p.x<houseIn.x2&&p.z>houseIn.z1&&p.z<houseIn.z2)r=houseIn;
 if(mallRoof)mallRoof.visible=r!==mallIn;if(houseRoof)houseRoof.visible=r!==houseIn;return r;}
const _t=new T.Vector3(),_w=new T.Vector3();
function updateCam(dt){
 const f=state==='ride'?pl.bike.pos:pl.pos;_t.set(f.x,f.y+1.5,f.z);if(state==='sleep')_t.set(bed.x,1.2,bed.z);
 const ins=inside();let d=cam.dist;if(ins)d=Math.min(d,5.5);const cp=Math.cos(cam.pitch);
 _w.set(_t.x+Math.sin(cam.yaw)*cp*d,_t.y+Math.sin(cam.pitch)*d,_t.z+Math.cos(cam.yaw)*cp*d);_w.y=Math.max(_w.y,0.7);
 if(ins){_w.x=Math.min(Math.max(_w.x,ins.x1+0.6),ins.x2-0.6);_w.z=Math.min(Math.max(_w.z,ins.z1+0.6),ins.z2-0.6);}
 camera.position.lerp(_w,1-Math.exp(-dt*12));camera.lookAt(_t);
}
function zoneAt(p){return p.x<-38?'Taman 🌳':p.x>38?'Perkotaan 🏙':p.z<-38?'Barbie Mall 🛍':p.z>38?'Rumah 🏡':'Alun-alun ⛲';}
let lastZone='';
function hud(){
 const h=Math.floor(tod),m=Math.floor((tod-h)*60);$('clock').textContent=(h<10?'0':'')+h+':'+(m<10?'0':'')+m+(night>0.5?' 🌙':' ☀️');
 const z=zoneAt(pl.pos);$('zone').textContent=z;if(z!==lastZone){lastZone=z;toast(z);}
 let t='';if(state==='walk'){const n=nearNpc(4.5);if(n)t='💬 Ketuk Sapa → '+n.name;else if(nearBike(3.6))t='🏍 Ketuk Motor untuk naik';else if(Math.hypot(pl.pos.x-bed.x,pl.pos.z-bed.z)<4.5)t='🛏 Ketuk Tidur';}else if(state==='ride')t='🏍 Ketuk Motor untuk turun';
 const e=$('hint');e.textContent=t;e.style.display=t&&!dlgN?'block':'none';
}
const ZR=[['Taman',-86,-30,-40,30,'#62c06a'],['Kota',38,-45,96,45,'#8f95a3'],['Mall',-22,-75,22,-49,'#ff9ac8'],['Rumah',-12,53,12,71,'#ffb3cf']];
function drawMap(g,S,big){const s=S/220,X=x=>(x+110)*s,Y=z=>(z+110)*s;
 g.fillStyle='#7ccf7a';g.fillRect(0,0,S,S);g.fillStyle='#4a4a55';g.fillRect(0,Y(-4),S,8*s);g.fillRect(X(-4),0,8*s,S);
 g.fillStyle='#f9c9de';g.beginPath();g.arc(X(0),Y(0),20*s,0,TAU);g.fill();
 ZR.forEach(z=>{g.fillStyle=z[5];g.fillRect(X(z[1]),Y(z[2]),(z[3]-z[1])*s,(z[4]-z[2])*s);if(big){g.fillStyle='#222';g.font='bold 13px sans-serif';g.textAlign='center';g.fillText(z[0],X((z[1]+z[3])/2),Y((z[2]+z[4])/2)+5);}});
 g.fillStyle='#fff';npcs.forEach(n=>{g.beginPath();g.arc(X(n.pos.x),Y(n.pos.z),big?3:2,0,TAU);g.fill();});
 const p=state==='ride'?pl.bike.pos:pl.pos;g.fillStyle='#ff2e93';g.beginPath();g.arc(X(p.x),Y(p.z),big?6:4,0,TAU);g.fill();g.strokeStyle='#fff';g.lineWidth=2;g.stroke();}
const mini=$('mini').getContext('2d'),big=$('bigmap').getContext('2d');
let last=0;
function loop(t){requestAnimationFrame(loop);const dt=Math.min(0.05,(t-last)/1000||0.016);last=t;frame++;
 if(state!=='sleep')tod=(tod+dt/20)%24;
 updatePlayer(dt);
 bikes.forEach(b=>{if(b!==pl.bike){b.wheels.forEach(w=>w.rotation.x+=0);}});
 npcs.forEach(n=>updateNPC(n,dt));separate();
 cars.forEach((c,i)=>{c.x+=c.dir*c.sp*dt;if(c.dir>0&&c.x>100)c.x=22;if(c.dir<0&&c.x<22)c.x=100;c.g.position.x=c.x;carCols[i].x1=c.x-2.2;carCols[i].x2=c.x+2.2;});
 clouds.forEach(c=>{c.position.x+=dt*1.5;if(c.position.x>180)c.position.x=-180;});
 if(dlgN&&dlgN.pos.distanceTo(pl.pos)>9)closeDlg();
 updateCam(dt);env();updBubs(dt);
 if(frame%8===0){hud();drawMap(mini,110,false);}
 if($('menu').style.display==='flex'&&frame%10===0)drawMap(big,260,true);
 renderer.render(scene,camera);
}

/* ================= KONTROL ================= */
addEventListener('keydown',e=>keys[e.key.toLowerCase()]=1);addEventListener('keyup',e=>delete keys[e.key.toLowerCase()]);
(function(){const j=$('joy'),k=$('knob');let id=null;const R=55;
 function set(e){const r=j.getBoundingClientRect();let dx=e.clientX-(r.left+r.width/2),dy=e.clientY-(r.top+r.height/2);const d=Math.hypot(dx,dy);if(d>R){dx*=R/d;dy*=R/d;}
  k.style.transform='translate('+dx+'px,'+dy+'px)';mv.x=dx/R;mv.y=-dy/R;if(Math.hypot(mv.x,mv.y)<0.12){mv.x=0;mv.y=0;}}
 j.addEventListener('pointerdown',e=>{id=e.pointerId;j.setPointerCapture(id);set(e);e.preventDefault();});
 j.addEventListener('pointermove',e=>{if(e.pointerId===id)set(e);});
 const end=e=>{if(e.pointerId===id){id=null;mv.x=0;mv.y=0;k.style.transform='translate(0,0)';}};
 j.addEventListener('pointerup',end);j.addEventListener('pointercancel',end);})();
(function(){const cv=$('c'),pts=new Map();let pd=0;
 cv.addEventListener('pointerdown',e=>{cv.setPointerCapture(e.pointerId);pts.set(e.pointerId,{x:e.clientX,y:e.clientY});pd=0;});
 cv.addEventListener('pointermove',e=>{const p=pts.get(e.pointerId);if(!p)return;const dx=e.clientX-p.x,dy=e.clientY-p.y;p.x=e.clientX;p.y=e.clientY;
  if(pts.size===1){cam.yaw-=dx*0.006;cam.pitch=Math.min(1.35,Math.max(0.05,cam.pitch+dy*0.005));}
  else if(pts.size===2){const a=[...pts.values()],d=Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y);if(pd)cam.dist=Math.min(16,Math.max(3,cam.dist-(d-pd)*0.03));pd=d;}});
 const up=e=>{pts.delete(e.pointerId);pd=0;};cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',up);
 cv.addEventListener('wheel',e=>{cam.dist=Math.min(16,Math.max(3,cam.dist+e.deltaY*0.01));});})();
$('bGreet').onclick=greet;
$('bRun').onclick=()=>{run=!run;$('bRun').classList.toggle('on',run);};
$('bBike').onclick=()=>state==='ride'?dismount():mount();
$('bSleep').onclick=sleep;
$('bChar').onclick=()=>{setChar(kind==='girl'?'boy':'girl');toast(kind==='girl'?'Sekarang jadi Barbie 👸':'Sekarang jadi Cowok 🧑');};
$('bMenu').onclick=()=>{$('menu').style.display='flex';drawMap(big,260,true);};
$('mx').onclick=()=>$('menu').style.display='none';
function mkBtn(par,label,fn){const b=document.createElement('button');b.textContent=label;b.onclick=fn;$(par).appendChild(b);}
[['⛲ Alun-alun',0,10],['🌳 Taman',-44,1],['🛍 Mall',0,-44],['🏙 Kota',46,6],['🏡 Rumah',0,46]].forEach(([l,x,z])=>mkBtn('tp',l,()=>{teleport(x,z);$('menu').style.display='none';}));
[['🌅 Pagi',7],['☀️ Siang',12],['🌇 Sore',17.5],['🌙 Malam',21]].forEach(([l,h])=>mkBtn('tm',l,()=>{if(state!=='sleep')tod=h;}));
mkBtn('ot','🎨 Grafik: Tinggi/Rendah',()=>{hq=!hq;sun.castShadow=hq;resize();toast(hq?'Grafik tinggi':'Grafik rendah (lebih ringan)');});
$('pickG').onclick=()=>startGame('girl');$('pickB').onclick=()=>startGame('boy');
function startGame(k){setChar(k);$('select').style.display='none';$('hud').style.display='block';toast('Selamat datang di Barbie Mall! ✨');requestAnimationFrame(loop);}

/* ================= INTRO & LOADING ================= */
const STEPS=[['Mengunduh data peta…',buildGround],['Memuat taman…',buildPark],['Memuat Barbie Mall…',buildMall],['Memuat kota…',buildCity],['Memuat rumah…',buildHouse],['Memuat karakter & NPC…',buildNPCs],['Memuat kendaraan…',buildBikes],['Menyiapkan langit…',()=>{}]];
function loadAll(){let i=0;const bar=$('bar'),tx=$('ltxt');
 (function nxt(){if(i>=STEPS.length){tx.textContent='Siap! 🎉';bar.style.width='100%';setTimeout(()=>{$('loading').classList.add('hide');$('select').style.display='flex';},700);return;}
  tx.textContent=STEPS[i][0]+' '+Math.round(i/STEPS.length*100)+'%';bar.style.width=Math.round(i/STEPS.length*100)+'%';
  setTimeout(()=>{STEPS[i][1]();i++;nxt();},450);})();}
setTimeout(()=>{$('intro').classList.add('hide');$('loading').style.display='flex';loadAll();},2800);
