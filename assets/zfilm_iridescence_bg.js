/* ZFilm Iridescence Silk v12.0 */
(()=>{
'use strict';
var core=G=>{
var M=Math,VS='attribute vec2 a;varying vec2 v;void main(){v=a*.5+.5;gl_Position=vec4(a,0.,1.);}',
FS='precision highp float;varying vec2 v;uniform vec2 R,P;uniform float T,S,A;uniform int N;uniform vec4 W[4];void main(){vec2 s=vec2(R.x/max(R.y,1.),1.)*1.42,p=(v-.5)*s,m=p-(P-.5)*s,u=vec2(0.);p.y-=S*.14;float q=exp(-dot(m,m)*3.1),g=0.,t=T*.22,z=0.;for(int j=0;j<4;j++){if(j>=N)break;vec4 w=W[j];vec2 d=p-(w.xy-.5)*s;float a=abs(w.w),r2=dot(d,d),r=sqrt(r2+1e-5),b=(r-w.z*.34)*8.5,x=a*exp(-r2*7.)*.82,y=exp(-b*b)*a;u+=vec2(-d.y,d.x)*sign(w.w)*x+d/(r+.04)*y*.16;g+=y*.58+x*.28;}vec2 o=(P-.5)*.52+m*q*.3+u,c=p+u*.55;for(int k=1;k<6;k++){float i=float(k);c+=.32/i*A*cos(i*2.4*c.yx+t+o+vec2(.16,.28)*i);z+=cos(i*1.65*(c.x-c.y)-t*1.05-S*.32);}float e=.5+.5*cos(c.x*1.85+c.y*1.32+t*.82),f=.5+.5*sin(c.y*2.1-c.x*1.28-t*.68+S*.28),h=.5+.5*cos((c.x+c.y)*2.05+z*.34),l=.5+.5*sin(c.x*3.05-c.y*2.55+z*.26+q*1.35+g*1.6);h*=h;l*=l;l*=l;vec3 k=mix(mix(vec3(.933,.953,.988),vec3(.961,.973,1.),clamp(v.y*.6+e*.4,0.,1.)),mix(mix(vec3(.78,.875,1.),vec3(.867,.839,.996),smoothstep(.15,.85,f)),vec3(.714,.824,1.),smoothstep(.26,.88,e*(1.-f*.4))),clamp(smoothstep(.1,.88,h)*.65+q*.17+g*.25,0.,.74));k=mix(k,vec3(1.),clamp(l*.68+h*sqrt(h)*.32+q*l*.24+g*.44,0.,.95));gl_FragColor=vec4(clamp(k+(fract(sin(dot(gl_FragCoord.xy,vec2(13.,78.2)))*43758.5)-.5)*.004,0.,1.),1.);}',
rAF=G.requestAnimationFrame||(f=>setTimeout(()=>f(performance.now()),16)),cAF=G.cancelAnimationFrame||clearTimeout;
return(cv,c,onR)=>{
var o={alpha:!1,antialias:!1,depth:!1},g=cv.getContext('webgl2',o)||cv.getContext('webgl',o);if(!g)return null;
var pr=g.createProgram(),mk=(t,s)=>{var x=g.createShader(t);g.shaderSource(x,s);g.compileShader(x);g.attachShader(pr,x);g.deleteShader(x);};
mk(35633,VS);mk(35632,FS);g.linkProgram(pr);if(!g.getProgramParameter(pr,35714))return null;g.useProgram(pr);
var bf=g.createBuffer();g.bindBuffer(34962,bf);g.bufferData(34962,new Float32Array([-1,-1,3,-1,-1,3]),35044);
var lc=g.getAttribLocation(pr,'a');g.enableVertexAttribArray(lc);g.vertexAttribPointer(lc,2,5126,!1,0,0);
var [uR,uT,uP,uS,uA,uN,uW]=['R','T','P','S','A','N','W[0]'].map(k=>g.getUniformLocation(pr,k)),
sw=[],D=new Float32Array(16),ch=1,mx=.5,my=.5,tx=.5,ty=.5,sc=0,ts=0,sp=c.sp,am=c.am,hi=c.hi,re=c.re,dd=0,raf=0,lt=0,el=1.85,sn=0,
dr=()=>{
for(var n=sw.length,i=0,q,j;i<n;i++){q=sw[i];j=i*4;D[j]=q.x;D[j+1]=q.y;D[j+2]=q.t;D[j+3]=q.w;}
g.uniform2f(uR,cv.width,cv.height);g.uniform1f(uT,el);g.uniform2f(uP,mx,my);g.uniform1f(uS,sc);g.uniform1f(uA,am);g.uniform1i(uN,n);n&&g.uniform4fv(uW,D);
g.drawArrays(4,0,3);if(!sn){sn=1;onR?.();}
},
sz=(w,h,d)=>{
d=M.max(.25,M.min(d||.5,.5));w=M.max(2,M.round((w||2)*d));h=M.max(2,M.round((h||2)*d));
if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h;}g.viewport(0,0,w,h);re&&!hi&&dr();
},
stp=()=>{raf&&cAF(raf);raf=lt=0;},
tk=now=>{
raf=0;if(dd||hi)return;if(re)return dr();
var dt=lt?M.min(.05,M.max(.001,(now-lt)*.001)):.016,k=1-M.exp(-dt*6),i=sw.length-1,q;
lt=now;el+=dt*sp;mx+=(tx-mx)*k;my+=(ty-my)*k;sc+=(ts-sc)*(1-M.exp(-dt*7.5));
for(;i>=0;i--){q=sw[i];q.t+=dt;q.t>=3?sw.splice(i,1):q.w=q.s*M.exp(-q.t*1.35)*(1-q.t/3);}
dr();raf=rAF(tk);
},
sy=()=>{if(dd||hi)return stp();if(re){stp();return dr();}sn||dr();if(!raf){lt=0;raf=rAF(tk);}};
sz(c.w,c.h,c.d);sy();
return m=>{
if(!m||dd)return;var t=m.t,s;
if(t===1)sz(m.w,m.h,m.d);
else if(t===2){tx=m.x;ty=m.y;}
else if(t===3&&!re){sw.length>3&&sw.shift();ch=-ch;s=ch*(m.s||1);sw.push({x:m.x,y:m.y,t:0,s,w:s});}
else if(t===4)ts=m.v;
else if(t===5)sp=+m.v;
else if(t===6){hi=m.v;sy();}
else if(t===7){re=m.v;sy();}
else if(t===8){dd=1;stp();g.deleteBuffer(bf);g.deleteProgram(pr);}
};
};
},
wk=mk=>{var b=mk(self),f;self.onmessage=e=>{var m=e.data;m&&(m.t===0?f=b(m.cv,m,()=>self.postMessage(1)):f?.(m));};};
if(typeof WorkerGlobalScope!=='undefined'&&self instanceof WorkerGlobalScope)return wk(core);
var W=window;
W.mountZFilmIridescenceBg=(el,o={})=>{
var cv=typeof el==='string'?document.querySelector(el):el;if(!cv)return null;if(cv.__zfIridBg)return cv.__zfIridBg;
cv.style.cssText+=';width:100%;height:100%;display:block';
var mq=W.matchMedia?.('(prefers-reduced-motion: reduce)'),ds=o.dprScale||.5,P={passive:!0},
dpr=()=>Math.min(devicePixelRatio||1,1)*ds,dim=()=>[cv.clientWidth||innerWidth||1280,cv.clientHeight||innerHeight||800],
rr,ready=new Promise(r=>{rr=r;}),w=null,bu='',rv=()=>{bu&&URL.revokeObjectURL(bu);bu='';},send,md='main',[dw,dh]=dim(),
cfg={w:dw,h:dh,d:dpr(),sp:o.speed??1,am:o.amplitude??1,hi:!!document.hidden,re:!!mq?.matches},
dn=m=>{cv.dataset.zfReady='1';o.onReady?.({mode:m});rr({mode:m});};
if(o.useWorker!==!1&&cv.transferControlToOffscreen&&W.Worker&&W.Blob){
try{
bu=URL.createObjectURL(new Blob([`(${wk})(${core})`],{type:'application/javascript'}));
w=new Worker(bu);var off=cv.transferControlToOffscreen();md='worker';
w.onmessage=e=>{rv();e.data===1&&dn('worker');};
w.postMessage({...cfg,t:0,cv:off},[off]);send=m=>w?.postMessage(m);
}catch(_){w?.terminate();w=null;rv();md='main';}
}
if(md==='main')send=core(W)(cv,cfg,()=>dn('main'))||(()=>{});
var fs=[],on=(g,v,f,p)=>{g.addEventListener(v,f,p);fs.push(()=>g.removeEventListener(v,f,p));},
pt=e=>({x:e.clientX/(innerWidth||1),y:1-e.clientY/(innerHeight||1)}),rs=()=>{var [x,y]=dim();send({t:1,w:x,h:y,d:dpr()});};
on(W,'pointermove',e=>o.mouseReact!==!1&&send({t:2,...pt(e)}),P);
on(W,'pointerdown',e=>send({t:3,...pt(e),s:1}),P);
on(W,'scroll',()=>send({t:4,v:(scrollY||0)/(innerHeight||1)}),P);
on(W,'resize',rs,P);on(document,'visibilitychange',()=>send({t:6,v:!!document.hidden}));
on(W,'zf:optics-tune',e=>{var v=e.detail?.silkFlow;v!==undefined&&send({t:5,v:+v});});
mq?.addEventListener&&on(mq,'change',e=>send({t:7,v:!!e.matches}));
var ro=W.ResizeObserver&&new ResizeObserver(rs);ro?.observe(cv);
return cv.__zfIridBg={
mode:md,ready,resize:rs,addSwirl:(x,y,s=1)=>send({t:3,x,y,s}),
destroy:()=>{while(fs.length)fs.pop()();ro?.disconnect();send({t:8});w?.terminate();w=null;rv();delete cv.__zfIridBg;}
};
};
})();
