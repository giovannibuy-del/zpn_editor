/* ===== Offene Enden im Editor: markieren, beim Ziehen an andere offene Enden einrasten und verbinden ===== */
const NAH=.05,abst=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
let endC=null;
/* Alle offenen Enden der sichtbaren Pfade. e: 0 = Anfang, 1 = Ende, zu: liegt schon auf einem anderen offenen Ende */
function enden(){const v=st.layers.filter(l=>l.visible).map(l=>l.id).join();if(endC&&endC.ps===st.paths&&endC.v===v)return endC.l;const l=[],m=new Map(),q=x=>Math.round(x/NAH/2);
  for(const p of vis())if(!p.closed&&p.pts.length>1)for(const e of[0,1])l.push({p,e,pt:p.pts[e?p.pts.length-1:0],zu:false});
  for(const a of l){const x=q(a.pt[0]),y=q(a.pt[1]);for(let i=-1;i<2;i++)for(let j=-1;j<2;j++)for(const b of m.get((x+i)+','+(y+j))||[])if(abst(a.pt,b.pt)<=NAH)a.zu=b.zu=true;const k=x+','+y;(m.get(k)||m.set(k,[]).get(k)).push(a)}
  endC={ps:st.paths,v,l};return l}
const endeBei=(x,y)=>{if(run||tool!=='sel')return null;let b=null,bd=9;for(const a of enden())if(sel.has(a.p.id)){const s=toS(...a.pt),d=Math.hypot(s[0]-x,s[1]-y);if(d<bd){bd=d;b=a}}return b&&{...b,d:bd}};
/* Nächstes Ziel im Umkreis von 12 Bildpunkten */
function rast(von,ziele){let b=null,bd=12/view.k;for(const a of von)for(const z of ziele){const d=abst(a.pt,z.pt);if(d<bd){bd=d;b={a,z}}}return b}
/* Ein Ende verlegen. Bei einer Linie wandert nur der Endpunkt, ein Bogen oder eine Kurve am Ende biegt sich gleichmässig mit. */
function verlege(pts,e,w){const P=e?pts.slice().reverse():pts.slice(),L=[0];let n=1;for(;n<P.length;n++){L[n]=L[n-1]+abst(P[n],P[n-1]);if(n+1>=P.length)break;
    const a=abst(P[n],P[n-1]),b=abst(P[n+1],P[n]);if(Core.turn(P[n-1],P[n],P[n+1])>25||Math.max(a,b)>4*Math.min(a,b))break}
  const d=[w[0]-P[0][0],w[1]-P[0][1]],G=L[n]||L[n-1]||1,r=P.map((q,i)=>{const k=i?i<n?1-L[i]/G:0:1;return k>0?[q[0]+d[0]*k,q[1]+d[1]*k]:q});return e?r.reverse():r}
/* Zwei Enden zu einem Pfad verbinden. Gibt die neue Pfadliste und den verbundenen Pfad zurück. */
function verbinde(ps,a,b){const A=ps.find(p=>p.id===a.id),B=ps.find(p=>p.id===b.id);
  if(A===B){if(A.pts.length<4)return null;const n=mk({...A,pts:A.pts.slice(0,-1),closed:true});return{ps:ps.map(p=>p===A?n:p),n}}
  const x=a.e?A.pts:A.pts.slice().reverse(),y=b.e?B.pts.slice().reverse():B.pts;let pts=[...x,...y.slice(1)],closed=false;if(pts.length>3&&abst(pts[0],pts[pts.length-1])<=NAH){pts=pts.slice(0,-1);closed=true}
  const g=A.grp||B.grp,n=mk({...A,pts,closed,...(g?{grp:g}:{})});return{ps:ps.filter(p=>p!==A).map(p=>p===B?n:p),n}}
/* Offene Enden derselben Ebene an einem Punkt */
const dort=(ps,pt,l,aus)=>{const r=[];for(const p of ps)if(!p.closed&&p.layer===l)for(const e of[0,1])if(!(p.id===aus.id&&e===aus.e)&&abst(p.pts[e?p.pts.length-1:0],pt)<=NAH)r.push({id:p.id,e});return r};
function absetzen(neu,s){let msg='';change(()=>{let ps=neu;if(s){const A=ps.find(p=>p.id===s.a.p.id),a={id:A.id,e:s.a.e},z=dort(ps,s.z.pt,A.layer,a);
    if(z.length===1){const weit={id:A.id,e:1-a.e},wp=A.pts[weit.e?A.pts.length-1:0],r=verbinde(ps,a,z[0]);if(r){ps=r.ps;msg=r.n.closed?'Kontur geschlossen.':'Verbunden.';sel.add(r.n.id);
        if(!r.n.closed){const e=abst(r.n.pts[0],wp)<=1e-9?0:1,c=dort(ps,wp,r.n.layer,{id:r.n.id,e});if(c.length===1&&c[0].id!==r.n.id){const r2=verbinde(ps,{id:r.n.id,e},c[0]);if(r2){ps=r2.ps;msg=r2.n.closed?'Kontur geschlossen.':'Auf beiden Seiten verbunden.'}}}}}
    else msg=z.length?'Die Enden liegen aufeinander. Hier treffen sich mehrere offene Enden, deshalb wurde nichts verbunden.':'Die Enden liegen aufeinander. Verbunden wird nur innerhalb derselben Ebene.'}st.paths=ps});rSel();if(msg)toast(msg)}
const schrift=s=>!s?'':s.z.p.layer!==s.a.p.layer?'Andere Ebene: nur anlegen':s.a.p.id===s.z.p.id?'Schliessen':'Verbinden';
/* Fangen wie beim Zeichnen: gleicher Schalter, Cmd oder Strg schaltet kurz ab */
const frei=e=>!ZO.snap||e.metaKey||e.ctrlKey;
/* --- ganzes Objekt ziehen --- */
function zugObjekt(g,e){if(!g.von){const l=enden();g.von=l.filter(a=>sel.has(a.p.id)).slice(0,200);g.ziele=g.von.length?l.filter(a=>!sel.has(a.p.id)):[]}
  const jetzt=g.von.map(a=>({...a,pt:[a.pt[0]+g.d[0],a.pt[1]+g.d[1]]}));g.snap=frei(e)?null:rast(jetzt,g.ziele);snapPt=null;if(g.snap){const{a,z}=g.snap;g.d=[g.d[0]+z.pt[0]-a.pt[0],g.d[1]+z.pt[1]-a.pt[1]];snapPt=z.pt}
  else if(!frei(e)){let b=null,bd=1/0;for(const a of jetzt.slice(0,20)){const q=fang(a.pt,e,sel,true),d=abst(q,a.pt)+(snapLinie?1e6:0);if(snapPt&&d<bd){bd=d;b=[q,a.pt,snapLinie]}}snapPt=b&&b[0];snapLinie=!!b&&b[2];if(b)g.d=[g.d[0]+b[0][0]-b[1][0],g.d[1]+b[0][1]-b[1][1]]}g.txt=g.snap?schrift(g.snap):snapPt&&snapLinie?'Auf der Linie':'';g.w1=snapPt}
const legObjekt=g=>absetzen(st.paths.map(p=>sel.has(p.id)?mk({...p,pts:p.pts.map(q=>[q[0]+g.d[0],q[1]+g.d[1]])}):p).map(p=>{if(!g.snap||p.id!==g.snap.a.p.id)return p;const q=p.pts.slice();q[g.snap.a.e?q.length-1:0]=[...g.snap.z.pt];return{...p,pts:q}}),g.snap);
/* --- ein einzelnes Ende ziehen --- */
const strahl=a=>{const q=a.p.pts,n=q.length,i=a.e?n-1:0,v=a.e?n-2:1,w=a.e?n-3:2;return n>2&&Core.turn(q[i],q[v],q[w])<25&&abst(q[i],q[v])<4*abst(q[v],q[w])?null:[q[v],q[i]]}; // nur gerade Enden, keine Bögen
function zugEnde(g,w,e){const a=g.a;if(!g.ziele)g.ziele=enden().filter(z=>!(z.p.id===a.p.id&&(z.e===a.e||a.p.pts.length<4)));g.snap=frei(e)?null:rast([{...a,pt:w}],g.ziele);const q=g.snap?[...g.snap.z.pt]:fang(w,e,new Set([a.p.id]),false,strahl(a));if(g.snap)snapPt=g.snap.z.pt;g.pts=verlege(a.p.pts,a.e,q);g.pt=q;g.txt=schrift(g.snap)||(snapPt&&snapLinie?'Auf der Linie':`${abst(q,a.pt).toFixed(1)} mm`);g.w1=q}
const legEnde=g=>absetzen(st.paths.map(p=>p.id===g.a.p.id?mk({...p,pts:g.pts}):p),g.snap);
/* --- Markierungen, Bildschirmkoordinaten --- */
function zeichneEnden(){if(run||tool!=='sel'||!sel.size||drag&&!['maybe','move','ende'].includes(drag.m))return;const l=enden(),eig=l.filter(a=>sel.has(a.p.id));if(!eig.length||eig.length>2000)return;
  const ring=(pt,r,f,s,w=2)=>{const[x,y]=toS(...pt);if(x<-20||y<-20||x>W+20||y>H+20)return;cx.beginPath();cx.arc(x,y,r,0,7);if(f){cx.fillStyle=f;cx.fill()}cx.strokeStyle=s;cx.lineWidth=w;cx.stroke()};
  const zieht=drag&&drag.m!=='maybe',mv=drag?.m==='move'?drag.d:[0,0];for(const a of l)if(!sel.has(a.p.id)&&!a.zu)ring(a.pt,zieht?6:4,null,zieht?'#ff9f43':'#ff9f4399',zieht?2:1.5);
  for(const a of eig){const pt=drag?.m==='ende'&&a.p.id===drag.a.p.id&&a.e===drag.a.e?drag.pt||a.pt:[a.pt[0]+mv[0],a.pt[1]+mv[1]];a.zu&&!zieht?ring(pt,5,null,'#7fe3a0'):ring(pt,5.5,'#ff9f43','#fff')}
  if(drag?.snap)ring(drag.snap.z.pt,7,'#ffd84d55','#ffd84d',2)}
function endenText(){const l=enden().filter(a=>sel.has(a.p.id));if(!l.length)return'';const n=l.filter(a=>!a.zu).length,z=l.length-n;return`<p class="hint">${n?`<b>${n===1?'1 offenes Ende':n+' offene Enden'}</b>, orange markiert. Zieh das Objekt oder nur das Ende zu einem anderen offenen Ende: Es rastet ein und wird verbunden. Auch auf Linien rasten Enden ein. ${navigator.platform.startsWith('Mac')?'⌘':'Strg'} gedrückt: ohne Fangen.`:''}${z?` ${z===1?'1 Ende liegt':z+' Enden liegen'} schon auf einem anderen, ${z===1?'ist':'sind'} aber noch nicht verbunden (grün). «Verbinden» fügt die gewählten Pfade zusammen.`:''}</p><label class="c" style="margin-top:8px"><input type="checkbox" data-z="snap"${ZO.snap?' checked':''}><span>Fangen</span></label>`}
