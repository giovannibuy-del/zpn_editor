/* ===== Zeichenwerkzeuge, Gruppen und Anfasser im Editor ===== */
const ZW=[['sel','Auswählen','v','<path d="M4 2.5l10 6.2-4.6 1-2.2 4.3z"/>'],['line','Linie','l','<path d="M3 15L15 3"/>'],['poly','Polylinie / Kurve','p','<path d="M2.5 14.5L7 5l4 6 4.5-8"/>'],['arc','Bogen','b','<path d="M2.5 14C3.5 6 9 2.5 15.5 4"/>'],['free','Freihand','f','<path d="M2.5 12c2-7 4-7 5-3s2 5 4 1 3-4 4-3"/>'],['rect','Rechteck','r','<rect x="2.5" y="4" width="13" height="10" rx="1"/>'],['ell','Kreis / Ellipse','e','<circle cx="9" cy="9" r="6.3"/>'],['ngon','Vieleck','n','<path d="M9 2.4l5.8 3.3v6.6L9 15.6l-5.8-3.3V5.7z"/>'],['star','Stern','s','<path d="M9 2l2.1 4.6 5 .6-3.7 3.4 1 4.9L9 13l-4.4 2.5 1-4.9L1.9 7.2l5-.6z"/>'],['special','Sonderformen','x','<path d="M9 15C4 11.300 2.500 9 2.500 6.700A3.200 3.200 0 0 1 9 5.200a3.200 3.200 0 0 1 6.500 1.500C15.500 9 14 11.300 9 15z"/>']];
const BOXED=['rect','ell','ngon','star','special'];
let tool='sel',D=null,snapPt=null,prop=true;
const raster=()=>[1,5,10,50,100,500].find(s=>s*view.k>=12)||1000;
const ZO={rad:0,n:6,tips:5,inner:50,special:'slot',ring:60,teeth:16,smooth:false,snap:true};
const feinTol=()=>Math.max(.001,Math.min(+st.machine.tol||.02,.05)/5); // feiner als nötig, damit Vergrössern glatt bleibt
function setTool(t){if(run&&t!=='sel')return toast('Während eines Auftrags kann nicht gezeichnet werden.',true);tool=t;D=null;snapPt=null;cv.style.cursor=t==='sel'?'default':'crosshair';rTools();rBar();dirty=true}
function rTools(){const z=(k,l,a)=>`<label><span>${l}</span><input type="number" data-z="${k}" value="${ZO[k]}" ${a}></label>`;
  $('#tools').innerHTML=ZW.map(([k,n,c,i])=>`<button class="ic" data-a="tool" data-k="${k}" aria-pressed="${tool===k}" title="${n} (${c.toUpperCase()})" aria-label="${n}"><svg viewBox="0 0 18 18" aria-hidden="true">${i}</svg></button>`).join('');
  const o=$('#topt');o.hidden=tool==='sel';if(o.hidden)return;const s=ZO.special;
  o.innerHTML=(tool==='rect'?z('rad','Eckenradius (mm)','min="0" step="any"'):tool==='ngon'?z('n','Ecken','min="3" max="60"'):tool==='star'?z('tips','Zacken','min="3" max="60"')+z('inner','Innen (%)','min="5" max="95"'):tool==='special'?`<label><span>Form</span><select data-z="special">${opts(Object.entries(Formen.SONDER).map(([k,v])=>[k,v[0]]),s)}</select></label>`+(s==='ring'?z('ring','Innen (%)','min="5" max="95"'):s==='gear'?z('teeth','Zähne','min="4" max="120"'):''):tool==='poly'?`<label class="c"><input type="checkbox" data-z="smooth"${ZO.smooth?' checked':''}><span>Kurve</span></label>`:'')+
  `<label class="c"><input type="checkbox" data-z="snap"${ZO.snap?' checked':''}><span>Fangen</span></label><p>${{line:'Ziehen. Klicken für genaue Masse. Umschalt: 45°-Schritte.',poly:'Punkte klicken. Doppelklick oder Enter beendet, Klick auf den Anfang schliesst.',arc:'Anfang, Ende und einen Punkt auf dem Bogen klicken.',free:'Mit gedrückter Maustaste zeichnen.'}[tool]||'Ziehen. Klicken für genaue Masse. Umschalt: gleich breit und hoch. Alt: aus der Mitte.'}</p>`}
/* --- Fangen: Punkte vorhandener Pfade, dann deren Linien, sonst Raster --- */
let snapLinie=false;
/* Nächster Punkt auf einer Linie. strahl [a,b]: Zieht man ein gerades Ende, hat der Schnittpunkt in seiner Richtung Vorrang, damit die Linie nicht kippt. */
function aufLinie(w,t,aus,strahl){let b=null,bd=t,s=null,sd=t;for(const p of vis()){if(aus?.has(p.id))continue;const B=p.bb;if(w[0]<B[0]-t||w[0]>B[2]+t||w[1]<B[1]-t||w[1]>B[3]+t)continue;const q=p.pts,n=q.length;
    for(let i=1;i<(p.closed?n+1:n);i++){const u=q[i-1],v=q[i%n],x=v[0]-u[0],y=v[1]-u[1],l=x*x+y*y;if(!l)continue;const k=Math.max(0,Math.min(1,((w[0]-u[0])*x+(w[1]-u[1])*y)/l)),z=[u[0]+k*x,u[1]+k*y],d=Math.hypot(z[0]-w[0],z[1]-w[1]);if(d<bd){bd=d;b=z}
      if(strahl&&d<t){const[a,c]=strahl,X=c[0]-a[0],Y=c[1]-a[1],D=X*y-Y*x;if(Math.abs(D)<1e-9)continue;const f=((u[0]-a[0])*y-(u[1]-a[1])*x)/D,h=((u[0]-a[0])*Y-(u[1]-a[1])*X)/D;if(f<=0||h<0||h>1)continue;const g=[a[0]+f*X,a[1]+f*Y],e=Math.hypot(g[0]-w[0],g[1]-w[1]);if(e<sd){sd=e;s=g}}}}return s||b}
function fang(w,e,aus,nurPunkte,strahl){snapPt=null;snapLinie=false;if(!ZO.snap||e.metaKey||e.ctrlKey)return w;const t=9/view.k;let bd=t,b=null;const c=q=>{const d=Math.hypot(q[0]-w[0],q[1]-w[1]);if(d<bd){bd=d;b=q}};
  for(const p of vis()){if(aus?.has(p.id))continue;const B=p.bb;if(w[0]<B[0]-t||w[0]>B[2]+t||w[1]<B[1]-t||w[1]>B[3]+t)continue;if(p.pts.length<=24)p.pts.forEach(c);else if(!p.closed){c(p.pts[0]);c(p.pts[p.pts.length-1])}else{c([(B[0]+B[2])/2,(B[1]+B[3])/2]);const m=[(B[0]+B[2])/2,(B[1]+B[3])/2];[[B[0],m[1]],[B[2],m[1]],[m[0],B[1]],[m[0],B[3]]].forEach(c)}}
  if(D&&D.pts)D.pts.forEach(c);if(b){snapPt=b;return[...b]}b=aufLinie(w,12/view.k,aus,strahl);if(b){snapPt=b;snapLinie=true;return[...b]}if(nurPunkte)return w;const g=raster(),r=[Math.round(w[0]/g)*g,Math.round(w[1]/g)*g];return Math.hypot(r[0]-w[0],r[1]-w[1])*view.k<9?r:w}
const w45=(a,b)=>{const l=Math.hypot(b[0]-a[0],b[1]-a[1]),t=Math.round(Math.atan2(b[1]-a[1],b[0]-a[0])/(Math.PI/4))*Math.PI/4;return[a[0]+l*Math.cos(t),a[1]+l*Math.sin(t)]};
function rahmen(){let[a,b]=[D.a,D.b],dx=b[0]-a[0],dy=b[1]-a[1];if(D.shift){const m=Math.max(Math.abs(dx),Math.abs(dy));dx=m*(dx<0?-1:1);dy=m*(dy<0?-1:1)}return D.alt?[a[0]-Math.abs(dx),a[1]-Math.abs(dy),a[0]+Math.abs(dx),a[1]+Math.abs(dy)]:[Math.min(a[0],a[0]+dx),Math.min(a[1],a[1]+dy),Math.max(a[0],a[0]+dx),Math.max(a[1],a[1]+dy)]}
const formIn=(k,b)=>Formen.box(k,b[3]-b[1],b[2]-b[0],feinTol(),ZO).map(l=>({closed:true,pts:l.map(q=>[b[0]+q[1],b[3]-q[0]])})); // aufrecht auf dem Bildschirm: Breite der Form entlang Y, Höhe entlang X
function entwurf(){if(!D)return[];if(D.k==='line')return[{pts:[D.a,D.shift?w45(D.a,D.b):D.b]}];if(D.k==='free')return[{pts:D.pts}];if(BOXED.includes(D.k)){const b=rahmen();return b[2]-b[0]>1e-6&&b[3]-b[1]>1e-6?formIn(D.k,b):[]}
  if(D.k==='poly'){const q=D.b?[...D.pts,D.b]:D.pts;return q.length>1?[{pts:ZO.smooth?Formen.smooth(q):q}]:[]}
  if(D.k==='arc')return D.pts.length===2&&D.b?[{pts:Formen.arc3(D.pts[0],D.pts[1],D.b,feinTol())}]:D.b?[{pts:[D.pts[0],D.b]}]:[]}
function einfuegen(ps){ps=ps.filter(p=>p.pts.length>1&&Core.length({pts:p.pts,closed:!!p.closed})>.01);D=null;dirty=true;if(!ps.length)return;const g=ps.length>1?uid():'';
  change(()=>{let l=by(st.layers,act);if(!l)l=newLayer('Ebene 1');l.visible=true;act=l.id;const n=ps.map(p=>mk({id:uid(),pts:p.pts,closed:!!p.closed,layer:l.id,...(g?{grp:g}:{})}));st.paths=[...st.paths,...n];sel=new Set(n.map(p=>p.id))})}
function polyEnde(zu){const q=D?.pts||[];if(q.length<2){D=null;dirty=true;return}zu=zu&&q.length>2;einfuegen([{pts:ZO.smooth?Formen.smooth(q,zu):q,closed:zu}])}
function drawDown(e,x,y){const r=toW(x,y);let w=fang(r,e);dirty=true;
  if(tool==='poly'){if(!D)D={k:'poly',pts:[]};const q=D.pts,l=q[q.length-1],px=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])*view.k;if(l&&e.shiftKey)w=w45(l,w);if(l&&px(l,w)<4)return;if(q.length>2&&px(q[0],w)<9)return polyEnde(true);q.push(w);D.b=w;return}
  if(tool==='arc'){if(!D)D={k:'arc',pts:[]};if(D.pts.length<2){if(D.pts.length&&Math.hypot(w[0]-D.pts[0][0],w[1]-D.pts[0][1])<1e-6)return;D.pts.push(w);D.b=w;return}D.b=r;return einfuegen(entwurf())}
  D={k:tool,a:w,b:w,sx:x,sy:y,zug:false,shift:e.shiftKey,alt:e.altKey,...(tool==='free'?{pts:[r]}:{})}}
function drawMove(e,x,y){const r=toW(x,y);dirty=true;if(!D){fang(r,e);return}const w=D.k==='arc'&&D.pts.length===2?r:fang(r,e);D.shift=e.shiftKey;D.alt=e.altKey;
  if(D.k==='free'){const l=D.pts[D.pts.length-1];snapPt=null;if(Math.hypot(r[0]-l[0],r[1]-l[1])*view.k>1.5)D.pts.push(r);D.zug=true;return}
  D.b=D.k==='poly'&&e.shiftKey&&D.pts.length?w45(D.pts[D.pts.length-1],w):w;if(D.sx!==undefined&&Math.hypot(x-D.sx,y-D.sy)>4)D.zug=true}
function drawUp(){if(!D||D.k==='poly'||D.k==='arc')return;if(D.k==='free'){const p=Formen.simplify(D.pts,Math.max(.03,.7/view.k)),a=D.pts[0],b=D.pts[D.pts.length-1],zu=p.length>4&&Math.hypot(a[0]-b[0],a[1]-b[1])*view.k<12;if(zu)p.pop();return einfuegen([{pts:p,closed:zu}])}
  if(D.zug)return einfuegen(entwurf());const a=D.a,k=D.k;D=null;dirty=true;masse(k,a)}
/* Klick ohne Ziehen: genaue Masse eingeben */
let letzte={w:50,h:50,l:100,a:0};
function masse(k,a){const dg=$('#dlg'),ln=k==='line',n=k==='special'?Formen.SONDER[ZO.special][0]:ZW.find(z=>z[0]===k)[1],f=(i,l,v)=>`<label><span>${l}</span><input type="number" step="any" id="${i}" value="${v}"></label>`;dg.className='sm';
  dg.innerHTML=`<h2>${n}</h2><div class="g" style="grid-template-columns:1fr 1fr">${ln?f('fma','Länge (mm)',letzte.l)+f('fmb','Winkel ab X (°)',letzte.a):f('fma','Länge X (mm)',letzte.w)+f('fmb','Länge Y (mm)',letzte.h)}${f('fmx',ln?'Anfang X (mm)':'Mitte X (mm)',+a[0].toFixed(2))}${f('fmy',ln?'Anfang Y (mm)':'Mitte Y (mm)',+a[1].toFixed(2))}</div>${k==='ngon'||k==='star'?'<p class="hint">Die Masse gelten für den Umkreis.</p>':''}<div class="row" style="justify-content:flex-end;margin-top:16px"><button id="ix">Abbrechen</button><button class="go" id="io">Einfügen</button></div>`;
  const v=i=>parseFloat($('#'+i).value.replace(',','.'));$('#ix').onclick=()=>dg.close();$('#io').onclick=()=>{const p=v('fma'),q=v('fmb'),x=v('fmx'),y=v('fmy');if(![p,q,x,y].every(isFinite)||p<=0||!ln&&q<=0||p>1e4||!ln&&q>1e4)return toast('Bitte gültige Masse eingeben.',true);dg.close();
    if(ln){Object.assign(letzte,{l:p,a:q});einfuegen([{pts:[[x,y],[x+p*Math.cos(q*Math.PI/180),y+p*Math.sin(q*Math.PI/180)]]}])}else{Object.assign(letzte,{w:p,h:q});einfuegen(formIn(k,[x-p/2,y-q/2,x+p/2,y+q/2]))}};
  dg.onkeydown=e=>{if(e.key==='Enter'&&e.target.tagName==='INPUT'){e.preventDefault();$('#io').click()}};dg.addEventListener('close',()=>{dg.className='';dg.onkeydown=null},{once:true});dg.showModal();$('#fma').select()}
/* --- Gruppen --- */
const mitGruppe=ps=>{const g=new Set(ps.map(p=>p.grp).filter(Boolean)),i=new Set(ps.map(p=>p.id));return new Set(vis().filter(p=>i.has(p.id)||g.has(p.grp)).map(p=>p.id))};
const ohneGrp=p=>{const{grp,...q}=p;return q};
const neueGruppen=ps=>{const m=new Map();return ps.map(p=>{if(!p.grp)return p;if(!m.has(p.grp))m.set(p.grp,uid());return{...p,grp:m.get(p.grp)}})};
/* --- Anfasser --- */
const GR=[[0,0],[.5,0],[1,0],[1,.5],[1,1],[.5,1],[0,1],[0,.5]];
function griffe(){if(tool!=='sel'||run||!sel.size)return[];const ps=selPaths().filter(p=>by(st.layers,p.layer)?.visible);if(!ps.length)return[];const b=Core.bboxAll(ps),k=view.k,P=9,x0=view.x-b[1]*k+P,x1=view.x-b[3]*k-P,y0=view.y-b[0]*k+P,y1=view.y-b[2]*k-P,w=b[2]-b[0],h=b[3]-b[1],o=[];
  for(const[i,j]of GR){if(i===.5&&(h<1e-6||y0-y1<44)||j===.5&&(w<1e-6||x0-x1<44)||i!==.5&&j!==.5&&w<1e-6&&h<1e-6)continue;o.push({i,j,x:x0+(x1-x0)*j,y:y0+(y1-y0)*i,b})}o.push({rot:true,x:(x0+x1)/2,y:y1-26,b});o.box=[x1,y1,x0-x1,y0-y1];return o}
const griffBei=(x,y)=>griffe().filter(g=>Math.hypot(g.x-x,g.y-y)<9).sort((a,b)=>Math.hypot(a.x-x,a.y-y)-Math.hypot(b.x-x,b.y-y))[0];
const griffCursor=g=>g.rot?'grab':g.i===.5?'ew-resize':g.j===.5?'ns-resize':g.i===g.j?'nwse-resize':'nesw-resize';
const skal=(fx,fy,c)=>[fx,0,0,fy,c[0]*(1-fx),c[1]*(1-fy)],dreh=(a,c)=>{const s=Math.sin(a),k=Math.cos(a);return[k,s,-s,k,c[0]-k*c[0]+s*c[1],c[1]-s*c[0]-k*c[1]]};
function griffZug(g,w,e){const b=g.g.b,c=[(b[0]+b[2])/2,(b[1]+b[3])/2];if(g.g.rot){let a=Math.atan2(w[1]-c[1],w[0]-c[0])-Math.atan2(g.w[1]-c[1],g.w[0]-c[0]);a=Math.atan2(Math.sin(a),Math.cos(a));if(e.shiftKey)a=Math.round(a/(Math.PI/12))*Math.PI/12;g.mx=dreh(a,c);g.txt=`${(a*180/Math.PI).toFixed(1)}°`;return}
  const{i,j}=g.g,an=e.altKey?c:[i?b[0]:b[2],j?b[1]:b[3]],f=(q,m)=>{if(q===.5)return 1;const edge=q?b[2+m]:b[m],s=edge-an[m];if(Math.abs(s)<1e-9)return 1;const r=(edge+w[m]-g.w[m]-an[m])/s;return Math.abs(r)<.001?.001:r};let fx=f(i,0),fy=f(j,1);
  if(i!==.5&&j!==.5&&(prop!==e.shiftKey)){const W=b[2]-b[0],H=b[3]-b[1],m=H<1e-6||W>1e-6&&Math.abs(fx-1)*W>=Math.abs(fy-1)*H?fx:fy;fx=fy=m}g.mx=skal(fx,fy,an);g.txt=`X ${Math.abs((b[2]-b[0])*fx).toFixed(1)} × Y ${Math.abs((b[3]-b[1])*fy).toFixed(1)} mm`}
/* --- Zeichnen auf die Fläche (Bildschirmkoordinaten) --- */
function drawOverlay(d){const T=()=>cx.setTransform(0,-view.k*d,-view.k*d,0,view.x*d,view.y*d),S=()=>cx.setTransform(d,0,0,d,0,0);let txt='',tp=null;
  if(D){T();cx.strokeStyle=by(st.layers,act)?.color||COLORS[0];cx.lineWidth=2/view.k;for(const p of entwurf())cx.stroke(p2d({pts:p.pts,closed:!!p.closed}));S();cx.fillStyle='#fff';if(D.k==='poly'||D.k==='arc')for(const q of D.pts){cx.beginPath();cx.arc(...toS(...q),3.5,0,7);cx.fill()}
    const l=D.k==='poly'||D.k==='arc'&&D.pts.length===1?[D.pts[D.pts.length-1],D.b]:D.k==='line'?entwurf()[0].pts:null;if(l&&l[0]&&l[1]&&(D.k!=='line'||D.zug)){const x=l[1][0]-l[0][0],y=l[1][1]-l[0][1];txt=`${Math.hypot(x,y).toFixed(1)} mm, ${((Math.atan2(y,x)*180/Math.PI+360)%360).toFixed(0)}°`;tp=l[1]}
    if(BOXED.includes(D.k)&&D.zug){const b=rahmen();txt=`X ${(b[2]-b[0]).toFixed(1)} × Y ${(b[3]-b[1]).toFixed(1)} mm`;tp=D.b}}
  S();const ax=W>860?W-392:W-34,ay=H-(W>860?34:92);cx.fillStyle='#06181db0';cx.beginPath();cx.roundRect(ax-82,ay-82,104,104,18);cx.fill();achsen(cx,ax,ay,50);if((tool!=='sel'||drag&&(drag.m==='move'||drag.m==='ende'))&&snapPt){cx.strokeStyle='#ffd84d';cx.lineWidth=1.5;cx.beginPath();cx.arc(...toS(...snapPt),7,0,7);cx.stroke()}
  if(!vorschau&&(!drag||drag.m==='maybe')){const g=griffe();if(g.length){cx.strokeStyle='#ffffffa0';cx.lineWidth=1;cx.setLineDash([4,4]);cx.strokeRect(...g.box);cx.setLineDash([]);const r=g[g.length-1];cx.beginPath();cx.moveTo(r.x,r.y+26);cx.lineTo(r.x,r.y);cx.stroke();for(const q of g){cx.fillStyle='#fff';cx.strokeStyle='#0067d6';cx.lineWidth=1.6;cx.beginPath();q.rot?cx.arc(q.x,q.y,5.5,0,7):cx.roundRect(q.x-4.5,q.y-4.5,9,9,2.5);cx.fill();cx.stroke()}}}
  if(!vorschau)zeichneEnden();zeichneRef();if(drag&&drag.txt){txt=drag.txt;tp=drag.w1}
  if(txt&&tp){cx.font='600 12.5px -apple-system,"Segoe UI",sans-serif';const m=cx.measureText(txt).width,[tx,ty]=toS(...tp),x=Math.min(tx+16,W-m-20),y=ty+18;cx.fillStyle='#06181dd9';cx.beginPath();cx.roundRect(x,y,m+16,24,12);cx.fill();cx.fillStyle='#fff';cx.textBaseline='middle';cx.fillText(txt,x+8,y+12.5)}}
/* --- Tastatur. Rückgabe true = erledigt --- */
function drawKey(e,k,c){if(run)return false;if(c){if(k==='g'){e.preventDefault();e.shiftKey?A.ungroup():A.group();return true}if(k==='d'){e.preventDefault();if(sel.size)A.dup();return true}if(k==='z'&&D&&!e.shiftKey){e.preventDefault();zurueck();return true}return false}
  if(k==='escape'){if(D){D=null;dirty=true;return true}if(tool!=='sel'){setTool('sel');return true}return false}
  if(D?.k==='poly'&&k==='enter'){e.preventDefault();polyEnde(false);return true}if(D&&(k==='backspace'||k==='delete')){e.preventDefault();zurueck();return true}
  const z=!e.altKey&&ZW.find(q=>q[2]===k);if(z){e.preventDefault();setTool(z[0]);return true}return false}
function zurueck(){if(D?.pts&&D.k!=='free'&&D.pts.length>1)D.pts.pop();else D=null;dirty=true}
const ZA={tool(b){setTool(b.dataset.k)},
  group(){const ps=selPaths();if(ps.length<2)return toast('Bitte mindestens zwei Pfade wählen.');const g=uid();change(()=>{st.paths=st.paths.map(p=>sel.has(p.id)?{...p,grp:g}:p)});toast(`${ps.length} Pfade gruppiert.`)},
  ungroup(){if(!selPaths().some(p=>p.grp))return;change(()=>{st.paths=st.paths.map(p=>sel.has(p.id)?ohneGrp(p):p)})},
  mirv(){const b=Core.bboxAll(selPaths());xform([1,0,0,-1,0,b[1]+b[3]])}};
document.addEventListener('change',e=>{const t=e.target,z=t.dataset.z;if(t.id==='prop'){prop=t.checked;return rSel()}if(!z)return;if(t.type==='checkbox')ZO[z]=t.checked;else if(z==='special')ZO.special=t.value;else{let n=parseFloat(t.value.replace(',','.'));if(isFinite(n)){n=Math.max(+t.min||0,t.max?Math.min(+t.max,n):n);ZO[z]=z==='rad'?n:Math.round(n)}}rTools();dirty=true});
