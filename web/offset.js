/* ===== Fräserradiuskorrektur ===== */
const Off=(()=>{
const {dist,bbox,segD,inside}=Core;
const area=p=>{let a=0;for(let i=0,j=p.length-1;i<p.length;j=i++)a+=p[j][0]*p[i][1]-p[i][0]*p[j][1];return a/2};
const segs=p=>p.map((a,i)=>[a,p[(i+1)%p.length]]);
/* Ruft f(i,j,t,u,Punkt) für alle Schnittpunkte auf */
function crossings(S,f){const B=S.map(([a,b],i)=>({i,x0:Math.min(a[0],b[0]),x1:Math.max(a[0],b[0]),y0:Math.min(a[1],b[1]),y1:Math.max(a[1],b[1])})).sort((p,q)=>p.x0-q.x0),e=1e-7;
  for(let m=0;m<B.length;m++){const P=B[m];for(let n=m+1;n<B.length&&B[n].x0<=P.x1+e;n++){const Q=B[n];if(Q.y0>P.y1+e||Q.y1<P.y0-e)continue;
    const[a,b]=S[P.i],[c,d]=S[Q.i],rx=b[0]-a[0],ry=b[1]-a[1],sx=d[0]-c[0],sy=d[1]-c[1],lr=Math.hypot(rx,ry),ls=Math.hypot(sx,sy),den=rx*sy-ry*sx,qx=c[0]-a[0],qy=c[1]-a[1];
    if(Math.abs(den)<1e-10*lr*ls){if(Math.abs(qx*ry-qy*rx)/lr>1e-6)continue; // parallel; bei Überdeckung Endpunkte einsetzen
      for(const p of[c,d]){const t=((p[0]-a[0])*rx+(p[1]-a[1])*ry)/lr/lr;if(t>0&&t<1)f(P.i,Q.i,t,p===c?0:1,p)}
      for(const p of[a,b]){const u=((p[0]-c[0])*sx+(p[1]-c[1])*sy)/ls/ls;if(u>0&&u<1)f(P.i,Q.i,p===a?0:1,u,p)}continue}
    const t=(qx*sy-qy*sx)/den,u=(qx*ry-qy*rx)/den,et=e/lr,eu=e/ls;if(t<-et||t>1+et||u<-eu||u>1+eu)continue;
    f(P.i,Q.i,t,u,t<et?a:t>1-et?b:u<eu?c:u>1-eu?d:[a[0]+t*rx,a[1]+t*ry])}}}
function selfCross(p){let r=false;const n=p.length;crossings(segs(p),(i,j,t,u)=>{const k=Math.abs(i-j);if(k!==1&&k!==n-1&&t>1e-6&&t<1-1e-6&&u>1e-6&&u<1-1e-6)r=true});return r}
/* Versetzt eine geschlossene Kontur um d (positiv = nach aussen). Ergebnis: Liste von Bahnen, bei Problemen Text in err. */
function offset(src,d){let z;for(let k=0;k<8;k++){z=offset1(src,d+Math.sign(d)*k*.0007);if(z.err!=='konnte nicht sicher versetzt werden')break}return z} // bei numerischen Grenzfällen minimal grösserer Abstand
function offset1(src,d){
  let P=src.filter((p,i)=>dist(p,src[(i+1)%src.length])>1e-4);if(P.length<3||Math.abs(area(P))<1e-6)return{paths:[],err:'hat keine Fläche'};
  if(selfCross(P))return{paths:[],err:'überschneidet sich selbst'};
  if(area(P)<0)P=P.reverse();const n=P.length,r=Math.abs(d),raw=[],da=2*Math.acos(Math.max(0,1-.004/r));
  for(let i=0;i<n;i++){const a=P[(i+n-1)%n],b=P[i],c=P[(i+1)%n],l1=dist(a,b),l2=dist(b,c),n1=[(b[1]-a[1])/l1,(a[0]-b[0])/l1],n2=[(c[1]-b[1])/l2,(b[0]-c[0])/l2],cr=n1[0]*n2[1]-n1[1]*n2[0],dt=n1[0]*n2[0]+n1[1]*n2[1];
    const at=v=>[b[0]+v[0]*d,b[1]+v[1]*d];
    if(Math.abs(cr)<1e-9&&dt>0){raw.push(at(n2));continue}
    if(cr*d>0||Math.abs(cr)<1e-9&&d>0){const w=Math.atan2(cr,dt),k=Math.max(1,Math.ceil(Math.abs(w)/da)),s=Math.atan2(n1[1],n1[0]);raw.push(at(n1));for(let j=1;j<k;j++)raw.push(at([Math.cos(s+w*j/k),Math.sin(s+w*j/k)]));raw.push(at(n2))}
    else{const w=Math.abs(Math.atan2(cr,dt)),back=r*Math.tan(w/2);
      if(w<1&&back<.45*Math.min(l1,l2)){const m=1+dt;raw.push([b[0]+(n1[0]+n2[0])*d/m,b[1]+(n1[1]+n2[1])*d/m])} // Schnittpunkt der versetzten Geraden
      else if(w<.35)raw.push(at(n1),at(n2));else raw.push(at(n1),b,at(n2))}}
  const S=segs(raw).filter(s=>dist(s[0],s[1])>1e-7),cut=S.map(()=>[]);crossings(S,(i,j,t,u,p)=>{cut[i].push([t,p]);cut[j].push([u,p])});
  const bb=bbox(raw),nb=Math.min(2000,Math.ceil(S.length/4)+1),bh=(bb[3]-bb[1])/nb||1,bin=Array.from({length:nb},()=>[]),bi=y=>Math.max(0,Math.min(nb-1,Math.floor((y-bb[1])/bh)));
  for(const s of S){const lo=bi(Math.min(s[0][1],s[1][1])),hi=bi(Math.max(s[0][1],s[1][1]));for(let k=lo;k<=hi;k++)bin[k].push(s)}
  const wind=(x,y)=>{let w=0;for(const[a,b]of bin[bi(y)]){if((a[1]<=y)===(b[1]<=y))continue;const c=(b[0]-a[0])*(y-a[1])-(b[1]-a[1])*(x-a[0]);if(b[1]>a[1]){if(c>0)w++}else if(c<0)w--}return w};
  const grid=new Map(),pts=[],q=v=>Math.round(v*1e5),node=p=>{const a=q(p[0]),b=q(p[1]);for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){const k=grid.get((a+i)+','+(b+j));if(k!==undefined&&dist(pts[k],p)<3e-6)return k}grid.set(a+','+b,pts.length);pts.push(p);return pts.length-1};
  const next=new Map(),seen=new Set();
  S.forEach((s,i)=>{const c=[[0,s[0]],...cut[i].sort((a,b)=>a[0]-b[0]),[1,s[1]]];let A=node(s[0]);for(let k=1;k<c.length;k++){const B=node(c[k][1]);if(A===B)continue;const a=pts[A],b=pts[B],l=dist(a,b),nx=-(b[1]-a[1])/l*1e-6,ny=(b[0]-a[0])/l*1e-6,mx=(a[0]+b[0])/2,my=(a[1]+b[1])/2;
    if(wind(mx+nx,my+ny)>0&&wind(mx-nx,my-ny)<=0&&!seen.has(A+'>'+B)){seen.add(A+'>'+B);(next.get(A)||next.set(A,[]).get(A)).push(B)}A=B}});
  const out=[];let broken=false;
  for(const[s0,l0]of next)while(l0.length){const ch=[s0];let c=l0.pop();for(;;){if(c===s0)break;ch.push(c);const l=next.get(c);if(!l||!l.length){broken=true;break}
      let k=0;if(l.length>1){const a=pts[ch[ch.length-2]],b=pts[c],w=l.map(z=>{const e=pts[z];return Math.atan2((b[0]-a[0])*(e[1]-b[1])-(b[1]-a[1])*(e[0]-b[0]),(b[0]-a[0])*(e[0]-b[0])+(b[1]-a[1])*(e[1]-b[1]))});k=w.indexOf(Math.max(...w))}
      c=l.splice(k,1)[0]}
    let o=ch.map(i=>pts[i]);{const u=[];for(const p of o)if(!u.length||dist(u[u.length-1],p)>2e-3)u.push(p);while(u.length>1&&dist(u[0],u[u.length-1])<=2e-3)u.pop();o=u}if(o.length>2&&Math.abs(area(o))>1e-3)out.push(o)}
  // Kontrolle: Abstand zur Kontur und Seite jeder Bahn
  const E=segs(P),good=[];for(const o of out){let f=0,c=0;for(const[a,b]of segs(o))for(const p of[a,[(a[0]+b[0])/2,(a[1]+b[1])/2]]){let m=1/0;for(const e of E){const x=segD(p,e[0],e[1]);if(x<m)m=x}c++;if(m<r-.02||m>r+.05||inside(p,P)!==(d<0))f++}if(f===c)continue;if(f)broken=true;good.push(o)} // vollständig umgestülpte Schleifen fallen weg
  return broken?{paths:[],err:'konnte nicht sicher versetzt werden'}:{paths:good}}
const memo=new WeakMap();
function cached(p,d){let m=memo.get(p.pts);if(!m)memo.set(p.pts,m={});return m[d]||(m[d]=offset(p.pts,d))}
/* Ordnet jeder fertigen Bahn die Schruppbahn mit Aufmass fs zu. null, wenn das Schruppen nicht überall hinkommt:
   sonst müsste der Schlichtgang dort auf voller Tiefe ins volle Material. */
function schrupp(F,G,fs){if(F.length!==G.length)return null;const frei=[...G],r=[];
  for(const f of F){let k=-1;for(let i=0;i<frei.length&&k<0;i++){const g=frei[i],n=g.length;let s=0;if(f.every(p=>{for(let j=0;j<n;j++){const a=(s+(j&1?-(j+1>>1):j>>1)+2*n)%n;if(segD(p,g[a],g[(a+1)%n])<=3*fs+.01){s=a;return true}}return false}))k=i}
    if(k<0)return null;r.push(frei.splice(k,1)[0])}return r}
/* Fräsbahnen für alle Fräsebenen: Map Pfad-ID -> {side,r,paths,rough,eng,err,open} */
function plan(st){const M=new Map(),J=[];
  for(const L of st.layers){if(!L.visible)continue;const t=st.tools.find(t=>t.id===L.tool);if(t?.mod!=='router')continue;const pr=st.profiles.find(p=>p.id===L.profile),b=pr&&st.blades.find(b=>b.id===pr.blade);
    for(const p of st.paths)if(p.layer===L.id)J.push({p,L,r:(+b?.dia||0)/2,fs:pr?.finish&&+pr.finSide>0?+pr.finSide:0})}
  const C=J.filter(j=>j.p.closed);
  for(const j of J){const{p,L,r,fs}=j;let s=p.comp||L.comp||'auto';if(!p.closed){M.set(p.id,{side:'on',r,closed:false,open:s!=='on',paths:[p.pts]});continue}
    if(s==='auto'){let k=0;const a=p.bb;for(const c of C){const b=c.p.bb;if(c!==j&&a[0]>=b[0]&&a[1]>=b[1]&&a[2]<=b[2]&&a[3]<=b[3]&&(a[2]-a[0]<b[2]-b[0]||a[3]-a[1]<b[3]-b[1])&&inside(p.pts[0],c.p.pts))k++}s=k%2?'in':'out'}
    if(s==='on'){M.set(p.id,{side:s,r,closed:true,paths:[p.pts]});continue}
    M.set(p.id,r>0?{side:s,r,closed:true,...cached(p,s==='in'?-r:r)}:{side:s,r,paths:[],err:'nodia'});
    const m=M.get(p.id);if(fs&&r>0&&m.paths.length){m.rough=schrupp(m.paths,cached(p,s==='in'?-r-fs:r+fs).paths,fs);if(!m.rough)m.eng=true}}
  // Verletzt eine Bahn eine andere Fräskontur?
  for(const j of J){const m=M.get(j.p.id);if(m.side==='on'||!m.r)continue;for(const o of[...m.paths,...(m.rough||[])]){const b=bbox(o);if(m.hit)break;for(const c of J){if(c===j||m.hit)continue;const d=c.p.bb;if(d[0]>b[2]+m.r||d[2]<b[0]-m.r||d[1]>b[3]+m.r||d[3]<b[1]-m.r)continue;
    const near=(A,B)=>A.some(p=>B.some(e=>segD(p,e[0],e[1])<m.r-.03)),q=c.p.closed?segs(c.p.pts):segs(c.p.pts).slice(0,-1),so=segs(o);if(near(o,q)||near(c.p.pts,so)){m.hit=true;continue}
    let x=false;crossings([...so,...q],(u,v)=>{if((u<so.length)!==(v<so.length))x=true});if(x)m.hit=true}}}
  return M}
return{offset,plan,area}})();
