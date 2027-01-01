'use strict';
/* ===== Kern: Geometrie, Import, HP-GL. Masse in mm, Y nach oben. ===== */
const Core=(()=>{
const TAU=Math.PI*2, dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const I=[1,0,0,1,0,0];
const mul=(m,n)=>[m[0]*n[0]+m[2]*n[1],m[1]*n[0]+m[3]*n[1],m[0]*n[2]+m[2]*n[3],m[1]*n[2]+m[3]*n[3],m[0]*n[4]+m[2]*n[5]+m[4],m[1]*n[4]+m[3]*n[5]+m[5]];
const ap=(m,p)=>[m[0]*p[0]+m[2]*p[1]+m[4],m[1]*p[0]+m[3]*p[1]+m[5]];
const bbox=pts=>{let a=1/0,b=1/0,c=-1/0,d=-1/0;for(const[x,y]of pts){if(x<a)a=x;if(y<b)b=y;if(x>c)c=x;if(y>d)d=y}return[a,b,c,d]};
const bboxAll=ps=>ps.reduce((r,p)=>{const b=p.bb||bbox(p.pts);return[Math.min(r[0],b[0]),Math.min(r[1],b[1]),Math.max(r[2],b[2]),Math.max(r[3],b[3])]},[1/0,1/0,-1/0,-1/0]);
const length=p=>{let l=0;const q=p.pts;for(let i=1;i<q.length;i++)l+=dist(q[i-1],q[i]);if(p.closed&&q.length>1)l+=dist(q[q.length-1],q[0]);return l};
const segD=(p,a,b)=>{const x=b[0]-a[0],y=b[1]-a[1],l=x*x+y*y;let t=l?((p[0]-a[0])*x+(p[1]-a[1])*y)/l:0;t=Math.max(0,Math.min(1,t));return Math.hypot(p[0]-a[0]-t*x,p[1]-a[1]-t*y)};
function flat(f,a,b,tol,out,d=0){ // Punkte nach a bis und mit b
  const A=f(a),B=f(b);
  const bad=[.21,.5,.79].some(t=>segD(f(a+(b-a)*t),A,B)>tol);
  if(d<3&&d<14&&bad||d>=3&&d<14&&bad){const m=(a+b)/2;flat(f,a,m,tol,out,d+1);flat(f,m,b,tol,out,d+1)}else out.push(B)}
const flatN=(f,a,b,n,tol)=>{const o=[f(a)];for(let i=0;i<n;i++)flat(f,a+(b-a)*i/n,a+(b-a)*(i+1)/n,tol,o);return o};
const arcPts=(cx,cy,r,a0,a1,tol)=>flatN(t=>[cx+r*Math.cos(t),cy+r*Math.sin(t)],a0,a1,Math.max(1,Math.ceil(Math.abs(a1-a0)/(Math.PI/2)-1e-9)),tol);
const clean=(pts,closed)=>{const o=[];for(const p of pts)if(isFinite(p[0])&&isFinite(p[1])&&(!o.length||dist(o[o.length-1],p)>1e-6))o.push(p);
  if(o.length>2&&dist(o[0],o[o.length-1])<1e-3){o.pop();closed=true}
  return{pts:o,closed:!!closed&&o.length>2}};

/* ---------- DXF ---------- */
function parseDXF(txt,tol){
  if(txt.startsWith('AutoCAD Binary DXF'))throw Error('Binäres DXF wird nicht unterstützt. Bitte als ASCII-DXF exportieren.');
  const L=txt.split(/\r\n|\n|\r/),T=[];
  for(let i=0;i+1<L.length;i+=2)T.push([parseInt(L[i]),L[i+1]]);
  if(!T.some(t=>t[0]===0&&t[1].trim()==='SECTION'))throw Error('Die Datei enthält keine DXF-Struktur.');
  let units=0;const blocks={},ents=[],skipped={};
  const read=(i,end,out)=>{ // Entitäten bis Endmarke
    while(i<T.length){const k=T[i][1].trim();if(T[i][0]===0&&end.includes(k))return i;
      if(T[i][0]!==0){i++;continue}
      const e={type:k,g:[]};i++;while(i<T.length&&T[i][0]!==0){e.g.push([T[i][0],T[i][1].trim()]);i++}
      if(k==='VERTEX'){const p=out[out.length-1];if(p&&p.type==='POLYLINE')p.v.push(e)}
      else if(k!=='SEQEND'&&k!=='ATTRIB'){if(k==='POLYLINE')e.v=[];out.push(e)}}
    return i};
  for(let i=0;i<T.length;i++){
    if(T[i][0]===9&&T[i][1].trim()==='$INSUNITS'&&T[i+1])units=parseInt(T[i+1][1]);
    if(T[i][0]===2&&T[i-1]&&T[i-1][0]===0&&T[i-1][1].trim()==='SECTION'){
      const s=T[i][1].trim();
      if(s==='ENTITIES'){i=read(i+1,['ENDSEC','EOF'],ents)-1}
      if(s==='BLOCKS'){i++;while(i<T.length&&!(T[i][0]===0&&T[i][1].trim()==='ENDSEC')){
        if(T[i][0]===0&&T[i][1].trim()==='BLOCK'){let n='',x=0,y=0;i++;while(i<T.length&&T[i][0]!==0){if(T[i][0]===2)n=T[i][1].trim();if(T[i][0]===10)x=+T[i][1];if(T[i][0]===20)y=+T[i][1];i++}
          const b=[];i=read(i,['ENDBLK','ENDSEC','EOF'],b);blocks[n]={x,y,e:b}}else i++}}}}
  const out=[];
  const run=(list,m,inh,depth)=>{for(const e of list){
    const g=(c,d)=>{const t=e.g.find(t=>t[0]===c);return t?(isNaN(parseFloat(t[1]))?d:parseFloat(t[1])):d};
    const s=c=>(e.g.find(t=>t[0]===c)||[])[1],all=c=>e.g.filter(t=>t[0]===c).map(t=>+t[1]);
    if(g(67,0)===1||g(60,0)===1)continue;
    let ly=s(8)||'0';if(ly==='0'&&inh)ly=inh;
    const ex=g(230,1)<0?[-1,0,0,1,0,0]:I, M=['ARC','CIRCLE','LWPOLYLINE','POLYLINE','INSERT','SOLID'].includes(e.type)?mul(m,ex):m;
    const sc=Math.sqrt(Math.abs(M[0]*M[3]-M[1]*M[2]))||1,tl=tol/sc;
    const add=(pts,closed)=>{const c=clean(pts.map(p=>ap(M,p)),closed);if(c.pts.length>1)out.push({...c,src:ly})};
    const bulged=(v,closed)=>{const o=[v[0].p];const n=v.length;for(let i=0;i<(closed?n:n-1);i++){const a=v[i].p,b=v[(i+1)%n].p,k=v[i].b;
      const ch=dist(a,b);if(!k||ch<1e-9){o.push(b);continue}
      const th=4*Math.atan(k),r=ch/2/Math.sin(th/2),h=r*Math.cos(th/2),mx=(a[0]+b[0])/2,my=(a[1]+b[1])/2,cx=mx-h*(b[1]-a[1])/ch,cy=my+h*(b[0]-a[0])/ch,a0=Math.atan2(a[1]-cy,a[0]-cx);
      const q=arcPts(cx,cy,Math.abs(r),a0,a0+th,tl);q[q.length-1]=b;o.push(...q.slice(1))}add(o,closed)};
    switch(e.type){
    case'LINE':add([[g(10,0),g(20,0)],[g(11,0),g(21,0)]]);break;
    case'CIRCLE':add(arcPts(g(10,0),g(20,0),g(40,0),0,TAU,tl),true);break;
    case'ARC':{let a=g(50,0)*Math.PI/180,b=g(51,360)*Math.PI/180;while(b<=a+1e-12)b+=TAU;add(arcPts(g(10,0),g(20,0),g(40,0),a,b,tl));break}
    case'ELLIPSE':{const cx=g(10,0),cy=g(20,0),x=g(11,1),y=g(21,0),r=g(40,1)*(g(230,1)<0?-1:1);let a=g(41,0),b=g(42,TAU);while(b<=a+1e-12)b+=TAU;
      add(flatN(t=>[cx+x*Math.cos(t)-y*r*Math.sin(t),cy+y*Math.cos(t)+x*r*Math.sin(t)],a,b,4,tl),b-a>TAU-1e-6);break}
    case'LWPOLYLINE':{const v=[];for(const[c,t]of e.g){if(c===10)v.push({p:[+t,0],b:0});if(c===20&&v.length)v[v.length-1].p[1]=+t;if(c===42&&v.length)v[v.length-1].b=+t}
      if(v.length>1)bulged(v,!!(g(70,0)&1));break}
    case'POLYLINE':{if(g(70,0)&(16|64)){skipped['3D-Netz']=(skipped['3D-Netz']||0)+1;break}
      const v=e.v.map(w=>{const h=(c,d)=>{const t=w.g.find(t=>t[0]===c);return t?+t[1]:d};return{f:h(70,0),p:[h(10,0),h(20,0)],b:h(42,0)}}).filter(w=>!(w.f&16));
      if(v.length>1)bulged(v,!!(g(70,0)&1));break}
    case'SPLINE':{const p=g(71,3),K=all(40),X=all(10),Y=all(20),W=all(41),n=X.length;
      if(n>p&&K.length>=n+p+1){
        const f=t=>{let k=p;while(k<n-1&&t>=K[k+1])k++;const d=[];for(let j=0;j<=p;j++){const i=k-p+j,w=W[i]||1;d.push([X[i]*w,Y[i]*w,w])}
          for(let r=1;r<=p;r++)for(let j=p;j>=r;j--){const i=k-p+j,den=K[i+p-r+1]-K[i],al=den?(t-K[i])/den:0;for(let c=0;c<3;c++)d[j][c]=(1-al)*d[j-1][c]+al*d[j][c]}
          return[d[p][0]/d[p][2],d[p][1]/d[p][2]]};
        const u=[...new Set(K.slice(p,n+1))],o=[f(u[0])];for(let i=1;i<u.length;i++){const m=(u[i-1]+u[i])/2,z=u[i]-(u[i]-u[i-1])*1e-9;flat(f,u[i-1],m,tl,o);flat(f,m,z,tl,o)}
        add(o,!!(g(70,0)&1)&&dist(o[0],o[o.length-1])<1)}
      else{const fx=all(11),fy=all(21);if(fx.length>1){add(fx.map((x,i)=>[x,fy[i]]),!!(g(70,0)&1));skipped['Spline nur mit Stützpunkten (vereinfacht)']=(skipped['Spline nur mit Stützpunkten (vereinfacht)']||0)+1}}break}
    case'INSERT':{const b=blocks[s(2)];if(!b||depth>12)break;const a=g(50,0)*Math.PI/180,co=Math.cos(a),si=Math.sin(a),sx=g(41,1),sy=g(42,1);
      for(let c=0;c<Math.max(1,g(70,1));c++)for(let r=0;r<Math.max(1,g(71,1));r++){
        const dx=c*g(44,0),dy=r*g(45,0);
        run(b.e,mul(mul(M,[co,si,-si,co,g(10,0)+co*dx-si*dy,g(20,0)+si*dx+co*dy]),[sx,0,0,sy,-b.x*sx,-b.y*sy]),ly,depth+1)}break}
    default:skipped[e.type]=(skipped[e.type]||0)+1}}};
  run(ents,I,'',0);
  const f={1:25.4,2:304.8,4:1,5:10,6:1000,14:100}[units];
  return{paths:out,unit:f||1,unitKnown:!!f,skipped}}

/* ---------- SVG ---------- */
function pathData(d,tol){
  const subs=[];let i=0,cur=null,x=0,y=0,sx=0,sy=0,cmd='',pc=null,pq=null;
  const ws=()=>{while(i<d.length&&/[\s,]/.test(d[i]))i++};
  const num=()=>{ws();const m=/^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?/.exec(d.slice(i,i+40));if(!m)throw 0;i+=m[0].length;return+m[0]};
  const flag=()=>{ws();return d[i++]==='1'?1:0};
  const more=()=>{ws();return i<d.length&&/[-+.\d]/.test(d[i])};
  const start=()=>{if(!cur){cur={pts:[[x,y]],closed:false};subs.push(cur)}};
  const to=(a,b)=>{start();cur.pts.push([a,b]);x=a;y=b};
  const cub=(a,b,c,e,X,Y)=>{start();const p0=[x,y];const f=t=>{const u=1-t;return[u*u*u*p0[0]+3*u*u*t*a+3*u*t*t*c+t*t*t*X,u*u*u*p0[1]+3*u*u*t*b+3*u*t*t*e+t*t*t*Y]};flat(f,0,.5,tol,cur.pts);flat(f,.5,1,tol,cur.pts);x=X;y=Y};
  try{while(ws(),i<d.length){
    if(/[a-zA-Z]/.test(d[i]))cmd=d[i++];else if(!cmd)break;
    const r=cmd===cmd.toLowerCase(),C=cmd.toUpperCase(),ox=r?x:0,oy=r?y:0;let kc=null,kq=null;
    if(C==='Z'){if(cur){cur.closed=true;x=cur.pts[0][0];y=cur.pts[0][1];cur=null}cmd='';pc=pq=null;continue}
    if(!more())break;
    if(C==='M'){x=ox+num();y=oy+num();cur=null;start();cmd=r?'l':'L'}
    else if(C==='L')to(ox+num(),oy+num());
    else if(C==='H')to(ox+num(),y);
    else if(C==='V')to(x,oy+num());
    else if(C==='C'){const a=[1,2,3,4,5,6].map((_,k)=>num()+(k%2?oy:ox));cub(...a);kc=[a[2],a[3]]}
    else if(C==='S'){const a=[1,2,3,4].map((_,k)=>num()+(k%2?oy:ox));const c=pc?[2*x-pc[0],2*y-pc[1]]:[x,y];cub(c[0],c[1],...a);kc=[a[0],a[1]]}
    else if(C==='Q'||C==='T'){let c;if(C==='Q')c=[ox+num(),oy+num()];else c=pq?[2*x-pq[0],2*y-pq[1]]:[x,y];const X=ox+num(),Y=oy+num();cub(x+2/3*(c[0]-x),y+2/3*(c[1]-y),X+2/3*(c[0]-X),Y+2/3*(c[1]-Y),X,Y);kq=c}
    else if(C==='A'){let rx=Math.abs(num()),ry=Math.abs(num());const ph=num()*Math.PI/180,la=flag(),sw=flag(),X=ox+num(),Y=oy+num();start();
      if(!rx||!ry||(X===x&&Y===y))to(X,Y);else{const c=Math.cos(ph),s=Math.sin(ph),dx=(x-X)/2,dy=(y-Y)/2,a=c*dx+s*dy,b=-s*dx+c*dy;const l=a*a/rx/rx+b*b/ry/ry;if(l>1){rx*=Math.sqrt(l);ry*=Math.sqrt(l)}
        const q=Math.sqrt(Math.max(0,(rx*rx*ry*ry-rx*rx*b*b-ry*ry*a*a)/(rx*rx*b*b+ry*ry*a*a)))*(la===sw?-1:1),u=q*rx*b/ry,v=-q*ry*a/rx,cx=c*u-s*v+(x+X)/2,cy=s*u+c*v+(y+Y)/2;
        const t0=Math.atan2((b-v)/ry,(a-u)/rx);let t1=Math.atan2((-b-v)/ry,(-a-u)/rx);if(sw&&t1<t0)t1+=TAU;if(!sw&&t1>t0)t1-=TAU;
        const f=t=>[cx+rx*Math.cos(t)*c-ry*Math.sin(t)*s,cy+rx*Math.cos(t)*s+ry*Math.sin(t)*c];
        const o=flatN(f,t0,t1,Math.ceil(Math.abs(t1-t0)/(Math.PI/2)),tol);o[o.length-1]=[X,Y];cur.pts.push(...o.slice(1));x=X;y=Y}}
    else break;
    pc=kc;pq=kq}}catch(e){if(e!==0)throw e}
  return subs}
function svgTransform(s){let m=I;for(const t of(s||'').matchAll(/(\w+)\s*\(([^)]*)\)/g)){const a=t[2].trim().split(/[\s,]+/).map(Number),r=(a[0]||0)*Math.PI/180;let n=I;
  if(t[1]==='matrix')n=a;if(t[1]==='translate')n=[1,0,0,1,a[0],a[1]||0];if(t[1]==='scale')n=[a[0],0,0,a[1]===undefined?a[0]:a[1],0,0];
  if(t[1]==='rotate'){n=[Math.cos(r),Math.sin(r),-Math.sin(r),Math.cos(r),0,0];if(a.length>2)n=mul(mul([1,0,0,1,a[1],a[2]],n),[1,0,0,1,-a[1],-a[2]])}
  if(t[1]==='skewX')n=[1,0,Math.tan(r),1,0,0];if(t[1]==='skewY')n=[1,Math.tan(r),0,1,0,0];m=mul(m,n)}return m}
function parseSVG(txt,tol){
  const doc=new DOMParser().parseFromString(txt,'image/svg+xml'),root=doc.documentElement;
  if(doc.querySelector('parsererror')||root.localName!=='svg')throw Error('Die SVG-Datei ist beschädigt oder kein gültiges SVG.');
  const U={mm:1,cm:10,in:25.4,pt:25.4/72,pc:25.4/6,px:25.4/96,'':25.4/96};
  const len=v=>{const m=/^\s*([\d.]+(?:e[+-]?\d+)?)\s*(mm|cm|in|pt|pc|px|)\s*$/i.exec(v||'');return m?{v:m[1]*U[m[2].toLowerCase()],abs:!!m[2]&&m[2]!=='px'}:null};
  const vb=(root.getAttribute('viewBox')||'').trim().split(/[\s,]+/).map(Number),w=len(root.getAttribute('width')),h=len(root.getAttribute('height'));
  const has=vb.length===4&&vb[2]>0&&vb[3]>0;let k=25.4/96;
  if(has&&w&&h)k=Math.min(w.v/vb[2],h.v/vb[3]);else if(has&&w)k=w.v/vb[2];else if(has&&h)k=h.v/vb[3];
  const out=[],skipped={},ids={};doc.querySelectorAll('[id]').forEach(e=>ids[e.id]=e);
  const css={};doc.querySelectorAll('style').forEach(s=>{for(const r of s.textContent.matchAll(/\.([\w-]+)[^{}]*\{([^}]*)\}/g))css[r[1]]=(css[r[1]]||'')+';'+r[2]});
  const prop=(e,p)=>{const re=new RegExp('(?:^|;)\\s*'+p+'\\s*:\\s*([^;]+)');let m=re.exec(e.getAttribute('style')||'');if(m)return m[1].trim();for(const c of(e.getAttribute('class')||'').split(/\s+/)){m=css[c]&&re.exec(css[c]);if(m)return m[1].trim()}return e.getAttribute(p)};
  const walk=(e,m,st,d)=>{if(d>40)return;const n=e.localName;
    if(['defs','symbol','clipPath','mask','pattern','marker','style','title','desc','metadata','namedview','linearGradient','radialGradient','filter','script'].includes(n)&&!st.use)return;
    if(prop(e,'display')==='none')return;
    m=mul(m,svgTransform(e.getAttribute('transform')));
    const s2={stroke:prop(e,'stroke')||st.stroke,fill:prop(e,'fill')||st.fill,layer:st.layer};
    if(n==='g'){const l=e.getAttribute('inkscape:label');if(l&&e.getAttribute('inkscape:groupmode')==='layer')s2.layer=l}
    const g=(a,f=0)=>{const v=parseFloat(e.getAttribute(a));return isNaN(v)?f:v};
    const sc=Math.sqrt(Math.abs(m[0]*m[3]-m[1]*m[2]))||1,tl=tol/sc;
    const src=s2.layer||(s2.stroke&&s2.stroke!=='none'?s2.stroke:s2.fill&&s2.fill!=='none'?s2.fill:'SVG');
    const add=(pts,c)=>{const q=clean(pts.map(p=>ap(m,p)),c);if(q.pts.length>1)out.push({...q,src})};
    const pl=()=>{const a=(e.getAttribute('points')||'').trim().split(/[\s,]+/).map(Number),o=[];for(let i=0;i+1<a.length;i+=2)o.push([a[i],a[i+1]]);return o};
    if(n==='path')pathData(e.getAttribute('d')||'',tl).forEach(s=>add(s.pts,s.closed));
    else if(n==='line')add([[g('x1'),g('y1')],[g('x2'),g('y2')]]);
    else if(n==='polyline')add(pl());else if(n==='polygon')add(pl(),true);
    else if(n==='circle')add(arcPts(g('cx'),g('cy'),g('r'),0,TAU,tl),true);
    else if(n==='ellipse')add(flatN(t=>[g('cx')+g('rx')*Math.cos(t),g('cy')+g('ry')*Math.sin(t)],0,TAU,4,tl),true);
    else if(n==='rect'){const x=g('x'),y=g('y'),w=g('width'),h=g('height');let rx=g('rx',NaN),ry=g('ry',NaN);if(isNaN(rx))rx=isNaN(ry)?0:ry;if(isNaN(ry))ry=rx;rx=Math.min(rx,w/2);ry=Math.min(ry,h/2);if(w&&h)
      pathData(rx&&ry?`M${x+rx} ${y}H${x+w-rx}A${rx} ${ry} 0 0 1 ${x+w} ${y+ry}V${y+h-ry}A${rx} ${ry} 0 0 1 ${x+w-rx} ${y+h}H${x+rx}A${rx} ${ry} 0 0 1 ${x} ${y+h-ry}V${y+ry}A${rx} ${ry} 0 0 1 ${x+rx} ${y}Z`:`M${x} ${y}H${x+w}V${y+h}H${x}Z`,tl).forEach(s=>add(s.pts,s.closed))}
    else if(n==='use'){const r=ids[(e.getAttribute('href')||e.getAttribute('xlink:href')||'').replace('#','')];if(r&&r!==e)walk(r,mul(m,[1,0,0,1,g('x'),g('y')]),{...s2,use:1},d+1)}
    else if(n==='text'||n==='image'){const t=n==='text'?'Text (vorher in Pfade umwandeln)':'Bild';skipped[t]=(skipped[t]||0)+1}
    if(['svg','g','a','switch','symbol'].includes(n))for(const c of e.children)walk(c,m,s2,d+1)};
  walk(root,[k,0,0,-k,has?-vb[0]*k:0,has?(vb[1]+vb[3])*k:0],{},0);
  return{paths:out,unit:1,unitKnown:!!(w&&w.abs),skipped}}

/* ---------- HP-GL einlesen ---------- */
function parseHPGL(txt,tol){
  const out=[],skipped={};let x=0,y=0,down=false,rel=false,pen=1,cur=null;
  const move=(a,b)=>{if(down){if(!cur)cur={pts:[[x,y]],src:'Stift '+pen};cur.pts.push([a,b])}else end();x=a;y=b};
  const end=()=>{if(cur){const c=clean(cur.pts);if(c.pts.length>1)out.push({...c,src:cur.src})}cur=null};
  txt=txt.replace(/\x1b\.[^:;]*[:;]?/g,'').replace(/LB[^\x03]*\x03/g,()=>{skipped.Text=(skipped.Text||0)+1;return''});
  for(const m of txt.matchAll(/([A-Za-z]{2})([^A-Za-z;]*)/g)){const c=m[1].toUpperCase(),a=(m[2].match(/[+-]?(\d+\.?\d*|\.\d+)/g)||[]).map(Number);
    const go=()=>{for(let i=0;i+1<a.length;i+=2)rel?move(x+a[i],y+a[i+1]):move(a[i],a[i+1])};
    if(c==='PU'){end();down=false;go()}else if(c==='PD'){down=true;go()}else if(c==='PA'){rel=false;go()}else if(c==='PR'){rel=true;go()}
    else if(c==='SP'){end();down=false;pen=a[0]||0}
    else if(c==='AA'||c==='AR'){const cx=c==='AR'?x+a[0]:a[0],cy=c==='AR'?y+a[1]:a[1],r=Math.hypot(x-cx,y-cy),s=Math.atan2(y-cy,x-cx);down=true;for(const p of arcPts(cx,cy,r,s,s+a[2]*Math.PI/180,tol).slice(1))move(...p)}
    else if(c==='CI'){end();out.push({...clean(arcPts(x,y,Math.abs(a[0]),0,TAU,tol),true),src:'Stift '+pen})}}
  end();if(!out.length)throw Error('In der HP-GL-Datei wurden keine Schnittlinien gefunden.');
  return{paths:out,unit:.01,unitKnown:false,skipped}}

/* ---------- Pfadwerkzeuge ---------- */
function join(paths,tol=.05){ // verbindet offene Pfade an eindeutigen Endpunkten
  const res=[],open=[];for(const p of paths)(p.closed?res:open).push(p);
  const by={};open.forEach(p=>(by[p.key]=by[p.key]||[]).push(p));
  for(const k in by){const ps=by[k],grid=new Map(),used=new Set(),q=v=>Math.round(v/tol/2);
    const put=(pt,i,e)=>{const c=q(pt[0])+','+q(pt[1]);(grid.get(c)||grid.set(c,[]).get(c)).push({i,e,pt})};
    ps.forEach((p,i)=>{put(p.pts[0],i,0);put(p.pts[p.pts.length-1],i,1)});
    const near=pt=>{const r=[],a=q(pt[0]),b=q(pt[1]);for(let u=-1;u<=1;u++)for(let v=-1;v<=1;v++)for(const o of grid.get((a+u)+','+(b+v))||[])if(dist(o.pt,pt)<=tol)r.push(o);return r};
    ps.forEach((p,i)=>{if(used.has(i))return;used.add(i);let pts=p.pts.slice(),closed=false;
      for(const side of[1,0]){for(;;){const e=side?pts[pts.length-1]:pts[0],o=side?pts[0]:pts[pts.length-1];if(pts.length>2&&dist(e,o)<=tol){closed=true;break}
        const n=near(e);if(n.length!==2)break;const c=n.find(z=>!used.has(z.i));if(!c)break;used.add(c.i);let a=ps[c.i].pts.slice();if(side){if(c.e)a.reverse();pts=pts.concat(a.slice(1))}else{if(!c.e)a.reverse();pts=a.slice(0,-1).concat(pts)}}if(closed)break}
      res.push({...p,...clean(pts,closed),closed:closed&&pts.length>3})})}
  return res}
const turn=(a,b,c)=>{const u=Math.atan2(b[1]-a[1],b[0]-a[0]),v=Math.atan2(c[1]-b[1],c[0]-b[0]);let d=Math.abs(v-u);return(d>Math.PI?TAU-d:d)*180/Math.PI};
function split(p,ang=20){const q=p.closed?[...p.pts,p.pts[0]]:p.pts,n=q.length,o=[];let s=[];
  if(p.closed){let k=0;const m=p.pts.length;for(let i=0;i<m;i++)if(turn(p.pts[(i+m-1)%m],p.pts[i],p.pts[(i+1)%m])>ang){k=i;break}const r=[...p.pts.slice(k),...p.pts.slice(0,k)];r.push(r[0]);q.splice(0,n,...r)}
  s=[q[0]];for(let i=1;i<n;i++){s.push(q[i]);if(i===n-1||turn(q[i-1],q[i],q[i+1])>ang){o.push(s);s=[q[i]]}}return o}
const inside=(p,poly)=>{let r=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const a=poly[i],b=poly[j];if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])r=!r}return r};
function order(paths,from,innerFirst){
  const P=paths.map(p=>{let pts=p.pts;if(p.closed){let k=0,b=30;const m=pts.length;for(let i=0;i<m;i++){const t=turn(pts[(i+m-1)%m],pts[i],pts[(i+1)%m]);if(t>b+1e-6){b=t;k=i}}if(k)pts=[...pts.slice(k),...pts.slice(0,k)]}return{p,pts,bb:bbox(pts),d:0}});
  if(innerFirst){const C=P.filter(p=>p.p.closed);for(const a of P)for(const c of C)if(a!==c&&a.bb[0]>=c.bb[0]&&a.bb[1]>=c.bb[1]&&a.bb[2]<=c.bb[2]&&a.bb[3]<=c.bb[3]&&(a.bb[2]-a.bb[0]<c.bb[2]-c.bb[0]||a.bb[3]-a.bb[1]<c.bb[3]-c.bb[1])&&inside(a.pts[0],c.pts))a.d++}
  const out=[];let pos=from;for(let d=Math.max(0,...P.map(p=>p.d));d>=0;d--){const L=P.filter(p=>p.d===d);while(L.length){let bi=0,bd=1/0,rev=false;for(let i=0;i<L.length;i++){const s=L[i].pts;let t=dist(pos,s[0]);if(t<bd){bd=t;bi=i;rev=false}if(!L[i].p.closed){t=dist(pos,s[s.length-1]);if(t<bd){bd=t;bi=i;rev=true}}}
    const w=L[bi];L[bi]=L[L.length-1];L.pop();const pts=rev?w.pts.slice().reverse():w.pts;out.push({p:w.p,pts});pos=w.p.closed?pts[0]:pts[pts.length-1]}}
  return out}

/* ---------- Auftrag erzeugen ---------- */
const MOD={tz:'Tz-Modul (Z-Achse)',c2:'C2-Schneidmodul (Druck)',router:'Fräsmodul',pen:'Zeichenstift'};
const hu=v=>Math.round(v*100), num=v=>+(+v).toFixed(2);
const cut=pr=>+(pr.zero==='base'?+pr.thick+ +pr.down:+pr.down).toFixed(4); // Schnitttiefe im Material in mm
const hasDepth=t=>!!t&&(t.mod==='tz'||t.mod==='router'); // nur Module mit Z-Achse, C2 und Stift haben keine einstellbare Tiefe
const forLayer=(pr,L,t)=>hasDepth(t)&&L.depth!==undefined?{...pr,down:+(pr.zero==='base'?+L.depth-pr.thick:+L.depth).toFixed(4)}:pr; // eigene Tiefe der Ebene
const padShift=(M,pr)=>+M.pad>0&&M.padZero==='table'&&pr.zero==='base'?+M.pad:0; // Z-Nullpunkt auf dem Tisch: alles um die Unterlage höher
/* Durchgänge: x = Tiefe im Material, d = ZP-Tiefe ab Nullpunkt, fin = Schlichtgang. Beim Fräsen nach Zustellung, Anzahl oder eigener Liste. */
function passes(pr,mod){const ges=cut(pr),o=pr.zero==='base'?-pr.thick:0,R=mod==='router',fin=R&&!!pr.finish,rest=fin?+(ges-pr.finZ).toFixed(4):ges,r=[],e=err=>({r:[{x:ges,d:+(o+ges).toFixed(4),fin:false}],err}),gl=n=>{for(let i=1;i<=n;i++)r.push(rest*i/n)};
  if(!(ges>0))return e('');
  if(fin&&!(pr.finZ>=0&&rest>0))return e(`Das Aufmass in der Tiefe (${num(pr.finZ)} mm) muss kleiner sein als die Schnitttiefe (${num(ges)} mm)`);
  if(R&&pr.passMode==='step'){if(!(pr.step>=.05))return e('Die Zustellung pro Durchgang muss mindestens 0.05 mm sein');gl(Math.ceil(rest/pr.step-1e-6))}
  else if(R&&pr.passMode==='list'){const l=String(pr.steps||'').split(/[;\/\s]+/).map(x=>x.replace(/,$/,'')).filter(Boolean).map(x=>+x.replace(',','.'));if(!l.length||l.some(v=>!(v>=.05)))return e('Die Zustellungen bitte als Zahlen ab 0.05 mm eingeben, getrennt mit Strichpunkt, zum Beispiel 3; 2; 1');
    for(let t=0,i=0;rest-t>1e-6&&r.length<=100;i++){t+=l[Math.min(i,l.length-1)];if(rest-t<.05)t=rest;r.push(t)}}
  else gl(Math.max(1,Math.round(pr.passes||1)));
  if(r.length>100)return e('Mehr als 100 Durchgänge sind nicht möglich. Bitte die Zustellung vergrössern');
  const q=r.map(x=>({x,fin:false}));if(fin)q.push({x:ges,fin:true});return{r:q.map(p=>({...p,d:+(o+p.x).toFixed(4)})),err:''}}
const depths=(pr,mod)=>passes(pr,mod).r.map(p=>p.d);
function passText(pr,mod){const{r,err}=passes(pr,mod);if(err)return err+'.';const g=r.filter(p=>!p.fin),s=g.map((p,i)=>num(p.x-(i?g[i-1].x:0))),eq=s.every(v=>Math.abs(v-s[0])<.011);
  return`${g.length} ${g.length===1?'Durchgang':'Durchgänge'} ${eq?'zu '+s[0]:s.join(' + ')} mm`+(pr.finish?`, dann Schlichten auf ${num(cut(pr))} mm${pr.finBack?' im Rücklauf':''}`:'')}
function setup(pr,tool,slot,sh=0){const c=[`SP${slot};`],z=tool.mod==='tz'||tool.mod==='router';
  if(z)c.push(`ZP${hu(pr.up+sh)},${hu(depths(pr,tool.mod)[0]-sh)};`,`ZS${num(pr.zLift)},${num(pr.zLower)};`);
  c.push(`VS${num(pr.speed/10)},${num(pr.speedUp/10)};`,`AS${pr.accDown},${pr.accUp};`);
  if(tool.mod!=='pen'&&tool.mod!=='router')c.push('TR1;',`AU${pr.liftAngle>0?num(pr.liftAngle):360};`);
  if(tool.mod==='c2'||tool.mod==='tz'&&pr.usePressure)c.push(`FS${Math.round(pr.pressure)};`);
  if(tool.mod==='pen'||tool.mod==='c2')c.push(`PW${pr.pw.map(v=>Math.round(v)).join(',')};`);
  if(+pr.quality)c.push(`QU${pr.quality};`);
  if(tool.link)c.push(`XX210,${slot},${tool.link};`);
  if(tool.mod==='router'){if(pr.rpm)c.push(`XX150,${Math.round(pr.rpm)};`);c.push('ZT1;',`SD${Math.round((pr.spin||0)*100)};`)}
  return c.join('')}
function build(st,ref){ // st: Zustand; ref: Referenzpunkt der Maschine [x,y] in mm oder null
  const is=[],blocks=[],M=st.machine,err=(t)=>is.push({l:'err',t}),warn=t=>is.push({l:'warn',t});
  const o=M.refMode==='soft'?[+M.refX,+M.refY]:(ref||[0,0]);
  let len=0,air=0,lifts=0,time=0,pos=[0,0],router=false;const used=[],all=[],comp=Off.plan(st);
  const start=['PU;PA;SZ1;LT;'];if(M.refMode==='soft')start.push(`RS${hu(M.refX)},${hu(M.refY)};`);
  if(M.vacOn){if(M.vacWidth>0)start.push(`SV${hu(M.vacWidth)};`);start.push(`PB2,1;PS1,1;SD${Math.round(M.vacWait*100)};`)}
  blocks.push({type:'setup',cmd:start.join('')});
  for(const L of st.layers){const ps=st.paths.filter(p=>p.layer===L.id);if(!ps.length)continue;
    if(!L.visible){warn(`Ebene «${L.name}» ist ausgeblendet und wird nicht bearbeitet.`);continue}
    if(!L.tool||!L.profile){warn(`Ebene «${L.name}» hat ${L.tool?'kein Schneidprofil':'kein Werkzeug'} und wird nicht bearbeitet.`);continue}
    const pr0=st.profiles.find(p=>p.id===L.profile),tool=st.tools.find(t=>t.id===L.tool),pr=pr0&&forLayer(pr0,L,tool);if(!pr||!tool||pr.tool!==tool.id){err(`Ebene «${L.name}»: Das Schneidprofil passt nicht zum Werkzeug.`);continue}
    const blade=st.blades.find(b=>b.id===pr.blade),own=pr!==pr0&&cut(pr)!==cut(pr0),N=`Profil «${pr.name}»`+(own?` in Ebene «${L.name}»`:'');if(pr!==pr0&&!(+L.depth>0)){err(`Ebene «${L.name}»: Die Schnitttiefe ist ungültig.`);continue}
    let slot=0;for(let i=1;i<=4;i++)if(st.slots[i].tool===tool.id&&(!slot||st.slots[i].blade===pr.blade))slot=i;
    if(!slot){err(`«${tool.name}» ist keinem Werkzeugplatz zugewiesen (Reiter Werkzeugeinstellungen).`);continue}
    if((st.slots[slot].blade||'')!==(pr.blade||''))err(`${N} braucht «${blade?blade.name:'kein Messer'}», auf Platz ${slot} ist etwas anderes eingesetzt.`);
    const z=hasDepth(tool),pa=passes(pr,tool.mod),ds=pa.r.map(p=>p.d),sh=z?padShift(M,pr):0,pad=+M.pad||0;
    const o2=z&&used.find(u=>u.slot===slot&&u.pr.zero!==pr.zero);if(o2)err(`Werkzeugplatz ${slot}: «${o2.pr.name}» und «${pr.name}» setzen verschiedene Z-Nullpunkte voraus (Schneidunterlage und Materialoberfläche). Pro Platz ist nur einer möglich.`);
    if(!(pr.speed>=1&&pr.speed<=1000&&pr.speedUp>=1&&pr.speedUp<=1000))err(`${N}: Geschwindigkeiten müssen zwischen 1 und 1000 mm/s liegen.`);
    if(z){const tief=cut(pr);if(!(tief>0))err(`${N}: Mit dieser Tiefe berührt das Werkzeug das Material nicht.`);
      if(pr.up<0||pr.up+sh>32)err(`${N}: Position oben muss zwischen 0 und 32 mm liegen${sh?` (mit Unterlage ${num(pr.up+sh)} mm)`:''}.`);
      const rein=pr.zero==='base'?pr.down:+(tief-pr.thick).toFixed(4);if(pad>0&&rein>=pad)err(`${N}: Schneidet ${num(rein)} mm in die Unterlage, sie ist aber nur ${num(pad)} mm dick. Das Werkzeug würde den Tisch treffen.`);
      if(ds.some(d=>Math.abs(d-sh)>32))err(`${N}: Tiefe liegt ausserhalb von ±32 mm.`);
      if(pr.zero==='base'&&pr.up<=pr.thick)err(`${N}: Position oben (${pr.up} mm) liegt nicht über dem Material (${pr.thick} mm). Das Werkzeug würde beim Leerfahren durchs Material ziehen.`);
      else if(pr.zero==='base'&&pr.up<pr.thick+2)warn(`${N}: Das Handbuch empfiehlt als Position oben Materialstärke + 2 mm.`);
      if(pr.zero==='top'&&pr.up<=0)err(`${N}: Position oben muss über der Materialoberfläche liegen.`);
      if(own&&pr.zero==='base'&&pr.down>.5)warn(`Ebene «${L.name}»: Schneidet ${num(pr.down)} mm tief in die Unterlage.`);
      if(tool.max&&tief>tool.max)err(`${N}: Tiefe ${num(tief)} mm übersteigt das Maximum von «${tool.name}» (${tool.max} mm).`);
      if(blade&&blade.max&&tief>blade.max)err(`${N}: Tiefe ${num(tief)} mm übersteigt das Maximum von «${blade.name}» (${blade.max} mm).`);
      const zm=tool.mod==='router'?50:300;if(!(pr.zLift>=1&&pr.zLift<=zm&&pr.zLower>=1&&pr.zLower<=zm))err(`${N}: Z-Geschwindigkeit muss zwischen 1 und ${zm} mm/s liegen.`)}
    if(tool.mod==='c2'&&!(pr.pressure>=30&&pr.pressure<=1500))err(`${N}: Schneiddruck am C2-Modul muss zwischen 30 und 1500 g liegen.`);
    if(tool.mod==='tz'&&pr.usePressure&&!(pr.pressure>=2000&&pr.pressure<=10000))err(`${N}: Druck am Tz-Modul muss zwischen 2000 und 10000 g liegen.`);
    if(tool.mod==='router'){if(pa.err)err(`${N}: ${pa.err}.`);
      const gr=pa.r.reduce((m,p,i)=>Math.max(m,p.x-(i?pa.r[i-1].x:0)),0);if(!pa.err&&+blade?.dia>0&&gr>+blade.dia+1e-6)warn(`${N}: Ein Durchgang nimmt ${num(gr)} mm ab, mehr als der Fräserdurchmesser (${num(blade.dia)} mm). Das kann den Fräser überlasten.`);
      if(pr.finish){if(!(pr.finSide>=0))err(`${N}: Das seitliche Aufmass ist ungültig.`);else if(+blade?.dia>0&&pr.finSide>blade.dia/2)err(`${N}: Das seitliche Aufmass darf höchstens der Fräserradius sein (${num(blade.dia/2)} mm).`);if(pr.finSpeed&&!(pr.finSpeed>=1&&pr.finSpeed<=1000))err(`${N}: Die Geschwindigkeit beim Schlichten muss zwischen 1 und 1000 mm/s liegen.`)}
      if(pr.rpm&&!(pr.rpm>=7000&&pr.rpm<=50000))err(`${N}: Drehzahl muss zwischen 7000 und 50000 U/min liegen.`);const c=ps.map(p=>comp.get(p.id)),n=f=>c.filter(f).length,W=(k,a,b)=>k===1?`1 Pfad ${a}`:`${k} Pfade ${b}`;let k;
      if(n(m=>m.err==='nodia'))err(`Ebene «${L.name}»: Für «${blade?blade.name:'kein Fräser'}» ist kein Durchmesser angegeben (Werkzeugeinstellungen, Messer verwalten).`);
      for(const e of new Set(c.map(m=>m.err).filter(e=>e&&e!=='nodia')))err(`Ebene «${L.name}»: ${W(n(m=>m.err===e),e,e.replace('hat ','haben ').replace('überschneidet','überschneiden').replace('konnte','konnten'))}. Bitte Kontur bereinigen oder «Mittig» wählen.`);
      if(k=n(m=>!m.err&&!m.paths.length))err(`Ebene «${L.name}»: ${W(k,'ist','sind')} für den Fräser ∅ ${num(blade.dia)} mm zu klein.`);
      if(k=n(m=>m.side==='in'&&m.paths.length>1))warn(`Ebene «${L.name}»: ${W(k,'hat','haben')} Engstellen, durch die der Fräser nicht passt. Dort bleibt Material stehen.`);
      if(k=n(m=>m.hit))warn(`Ebene «${L.name}»: ${W(k,'kommt','kommen')} einer anderen Kontur näher als der Fräserradius. Diese würde angefräst.`);
      if(k=n(m=>m.open))warn(`Ebene «${L.name}»: ${W(k,'ist','sind')} offen und ${k===1?'wird':'werden'} mittig ohne Radiuskorrektur gefräst.`);
      if(k=n(m=>m.eng))warn(`Ebene «${L.name}»: ${W(k,'ist','sind')} für das seitliche Aufmass zu eng. Dort wird schon beim Schruppen bis zur fertigen Kontur gefräst.`);
      if(pr.finish&&pr.finSide>0&&(k=n(m=>m.side==='on')))warn(`Ebene «${L.name}»: ${W(k,'wird','werden')} mittig gefräst. Das seitliche Aufmass gilt dort nicht.`)}
    if(own&&pr.tested)warn(`Ebene «${L.name}»: Die Schnitttiefe ${num(cut(pr))} mm weicht vom getesteten Profil ab (${num(cut(pr0))} mm).`);
    if(!pr.tested)warn(`${N} ist noch nicht als getestet markiert.`);
    if(router&&tool.mod!=='router')blocks.push({type:'setup',cmd:'PU;ZT0;'});router=tool.mod==='router';
    blocks.push({type:'setup',cmd:'PU;'+setup(pr,tool,slot,sh),layer:L.id,label:L.name});let run=ps;if(router){run=[];const c={in:0,out:0,on:0};for(const p of ps){const m=comp.get(p.id);c[m.side]++;m.paths.forEach((q,i)=>{const g=m.rough?.[i];run.push({id:p.id,closed:p.closed,pts:q,rough:g,side:m.side,bb:bboxAll([{bb:bbox(q)},...(g?[{bb:bbox(g)}]:[])])})})}used.side=[c.in&&c.in+' innen',c.out&&c.out+' aussen',c.on&&c.on+' mittig'].filter(Boolean).join(', ')}
    used.push({layer:L,tool,blade,pr,slot,n:ps.length,cut:z?cut(pr):null,own,side:router?used.side:'',pass:router?passText(pr,tool.mod):''});
    for(const w of order(run,pos,M.innerFirst)){let c='',end=null;const t0=time;
      let her=false,G=w.p.rough;if(G){let k=0,m=1/0;G.forEach((p,i)=>{const e=dist(p,w.pts[0]);if(e<m){m=e;k=i}});G=[...G.slice(k),...G.slice(0,k)]} // Schruppen beginnt beim Anfang der fertigen Bahn
      pa.r.forEach(({d,fin},k)=>{let q=(!fin&&G||w.pts).slice();
        if(w.p.closed){if(router&&pr.dir&&w.p.side!=='on'){let a=0;q.forEach((p,i)=>{const n=q[(i+1)%q.length];a+=p[0]*n[1]-n[0]*p[1]});if(a>0!==((w.p.side==='in')===(pr.dir==='gleich')))q.push(q.shift()),q.reverse()} // rechtsdrehender Fräser: aussen im Uhrzeigersinn = Gleichlauf
          if(fin&&pr.finBack)q.push(q.shift()),q.reverse();
          const A=q;q=[...A,A[0]];let r=pr.overlap||0;for(let i=1;r>1e-6&&i<q.length&&i<=A.length;i++){const a=q[i-1],b=q[i],l=dist(a,b);if(l<=r){q.push(b);r-=l}else{q.push([a[0]+(b[0]-a[0])*r/l,a[1]+(b[1]-a[1])*r/l]);r=0}}}else{her=fin?(pr.finBack?!her:her):k%2===1;if(her)q.reverse()}
        const v=fin&&pr.finSpeed||pr.speed;if(v!==pr.speed)c+=`VS${num(v/10)},${num(pr.speedUp/10)};`;
        if(ds.length>1&&z)c+=`ZP${hu(pr.up+sh)},${hu(d-sh)};`;
        const f=v=>hu(v[0])+','+hu(v[1]);c+=`PU${f(q[0])};`;let last=f(q[0]),b=[];for(const v of q.slice(1)){const s=f(v);if(s!==last){b.push(s);last=s}}
        for(let i=0;i<b.length;i+=16)c+=`PD${b.slice(i,i+16).join(',')};`;c+='PU;';if(v!==pr.speed)c+=`VS${num(pr.speed/10)},${num(pr.speedUp/10)};`;
        let l=0;for(let i=1;i<q.length;i++)l+=dist(q[i-1],q[i]);const a=dist(pos,q[0]);len+=l;air+=a;lifts++;time+=l/v+a/pr.speedUp+.25+(z?Math.abs(pr.up+d)/pr.zLift+Math.abs(pr.up+d)/pr.zLower:0);pos=q[q.length-1]});
      blocks.push({type:'path',cmd:c,id:w.p.id,layer:L.id,t:time-t0});all.push(w.p)}}
  let e='PU;';if(router)e+='ZT0;';if(M.vacOff)e+='PS1,0;PB2,0;';if(M.park)e+=`PU${hu(M.parkX)},${hu(M.parkY)};`;
  blocks.push({type:'end',cmd:e});
  if(!all.length)err('Es gibt keine Pfade, die bearbeitet werden können.');
  const bb=all.length?bboxAll(all):[0,0,0,0];
  if(all.length&&(bb[0]+o[0]<-.005||bb[1]+o[1]<-.005||bb[2]+o[0]>+M.w+.005||bb[3]+o[1]>+M.h+.005))err(`Die Zeichnung liegt ausserhalb der Arbeitsfläche ${M.w} × ${M.h} mm (Bereich X ${num(bb[0]+o[0])} bis ${num(bb[2]+o[0])}, Y ${num(bb[1]+o[1])} bis ${num(bb[3]+o[1])}).`);
  if(M.park&&(+M.parkX+o[0]<0||+M.parkY+o[1]<0||+M.parkX+o[0]>+M.w||+M.parkY+o[1]>+M.h))err('Die Parkposition liegt ausserhalb der Arbeitsfläche.');
  if(M.refMode!=='soft'&&!ref&&all.length)warn('Der Referenzpunkt der Maschine ist nicht bekannt. Die Arbeitsfläche wurde ab Nullpunkt geprüft.');
  return{blocks,issues:is,ok:!is.some(i=>i.l==='err'),bb,used,stats:{len,air,lifts,time,paths:all.length},text:blocks.map(b=>b.cmd).join('\r\n')+'\r\n'+(M.offline?'NR;\r\n':'')}}
return{turn,dist,bbox,bboxAll,length,segD,parseDXF,parseSVG,parseHPGL,join,split,build,depths,passes,passText,padShift,cut,hasDepth,forLayer,MOD,num,inside,clean}})();
