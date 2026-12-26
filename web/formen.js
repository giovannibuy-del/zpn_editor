/* ===== Formen: erzeugt Vektorpfade in mm. Jede Form füllt den Rahmen 0..w × 0..h und liefert geschlossene Konturen. ===== */
const Formen=(()=>{
  const arc=(cx,cy,rx,ry,a0,a1,t)=>{const R=Math.max(rx,ry,1e-6),n=Math.max(2,Math.min(2000,Math.ceil(Math.abs(a1-a0)/(2*Math.acos(Math.max(0,1-Math.min(t/R,.5)))))));return Array.from({length:n+1},(_,i)=>{const a=a0+(a1-a0)*i/n;return[cx+rx*Math.cos(a),cy+ry*Math.sin(a)]})};
  const PI=Math.PI,poly=u=>(w,h)=>[u.map(p=>[p[0]*w,p[1]*h])];
  const bez=(...s)=>{const o=[s[0]];for(let i=1;i<s.length;i+=3){const a=o[o.length-1],[b,c,d]=s.slice(i,i+3);for(let k=1;k<=48;k++){const t=k/48,u=1-t;o.push([0,1].map(j=>u*u*u*a[j]+3*u*u*t*b[j]+3*u*t*t*c[j]+t*t*t*d[j]))}}o.pop();return poly(o)};
  const ellipse=(w,h,t)=>[arc(w/2,h/2,w/2,h/2,0,2*PI,t).slice(0,-1)];
  const rect=(w,h,t,r=0)=>{r=Math.max(0,Math.min(r,w/2,h/2));if(r<1e-3)return[[[0,0],[w,0],[w,h],[0,h]]];
    const p=[...arc(w-r,r,r,r,-PI/2,0,t),...arc(w-r,h-r,r,r,0,PI/2,t),...arc(r,h-r,r,r,PI/2,PI,t),...arc(r,r,r,r,PI,1.5*PI,t)];return[p.filter((q,i)=>{const v=p[(i+p.length-1)%p.length];return Math.hypot(q[0]-v[0],q[1]-v[1])>1e-6})]};
  const ngon=(w,h,n)=>[Array.from({length:n},(_,i)=>{const a=PI/2+2*PI*i/n;return[w/2+w/2*Math.cos(a),h/2+h/2*Math.sin(a)]})];
  const star=(w,h,n,q)=>[Array.from({length:2*n},(_,i)=>{const a=PI/2+PI*i/n,k=i%2?q:1;return[w/2+w/2*k*Math.cos(a),h/2+h/2*k*Math.sin(a)]})];
  const gear=(w,h,n)=>[Array.from({length:4*n},(_,i)=>{const z=Math.floor(i/4),a=PI/2+2*PI*(z+[-.26,-.14,.14,.26][i%4])/n,k=i%4===0||i%4===3?1-Math.min(.25,2.2/n):1;return[w/2+w/2*k*Math.cos(a),h/2+h/2*k*Math.sin(a)]})];
  const SONDER={ // Schlüssel: [Name, Funktion(w,h,t,o)]
    slot:['Langloch',(w,h,t)=>rect(w,h,t,Math.min(w,h)/2)],
    ring:['Ring',(w,h,t,o)=>[ellipse(w,h,t)[0],ellipse(w,h,t)[0].map(p=>[w/2+(p[0]-w/2)*o.ring,h/2+(p[1]-h/2)*o.ring])]],
    half:['Halbkreis',(w,h,t)=>[arc(w/2,0,w/2,h,0,PI,t)]],
    quart:['Viertelkreis',(w,h,t)=>[[[0,0],...arc(0,0,w,h,0,PI/2,t)]]],
    tri:['Dreieck',poly([[0,0],[1,0],[.5,1]])],
    trap:['Trapez',poly([[0,0],[1,0],[.78,1],[.22,1]])],
    para:['Parallelogramm',poly([[0,0],[.75,0],[1,1],[.25,1]])],
    arrow:['Pfeil',poly([[0,.28],[.6,.28],[.6,0],[1,.5],[.6,1],[.6,.72],[0,.72]])],
    cross:['Kreuz',poly([[1/3,0],[2/3,0],[2/3,1/3],[1,1/3],[1,2/3],[2/3,2/3],[2/3,1],[1/3,1],[1/3,2/3],[0,2/3],[0,1/3],[1/3,1/3]])],
    heart:['Herz',bez([.5,0],[.2,.27],[0,.47],[0,.72],[0,.89],[.12,1],[.26,1],[.37,1],[.46,.93],[.5,.82],[.54,.93],[.63,1],[.74,1],[.88,1],[1,.89],[1,.72],[1,.47],[.8,.27],[.5,0])],
    drop:['Tropfen',bez([.5,1],[.6,.78],[1,.56],[1,.32],[1,.14],[.78,0],[.5,0],[.22,0],[0,.14],[0,.32],[0,.56],[.4,.78],[.5,1])],
    gear:['Zahnrad',(w,h,t,o)=>gear(w,h,o.teeth)]};
  const box=(k,w,h,t,o)=>k==='rect'?rect(w,h,t,o.rad):k==='ell'?ellipse(w,h,t):k==='ngon'?ngon(w,h,o.n):k==='star'?star(w,h,o.tips,o.inner/100):SONDER[o.special][1](w,h,t,{...o,ring:o.ring/100});
  function arc3(a,b,m,t){ // Bogen von a nach b durch m
    const d=2*(a[0]*(b[1]-m[1])+b[0]*(m[1]-a[1])+m[0]*(a[1]-b[1])),L=Math.hypot(b[0]-a[0],b[1]-a[1]);if(Math.abs(d)<1e-4*L*L)return[a,b];
    const s=p=>p[0]*p[0]+p[1]*p[1],c=[(s(a)*(b[1]-m[1])+s(b)*(m[1]-a[1])+s(m)*(a[1]-b[1]))/d,(s(a)*(m[0]-b[0])+s(b)*(a[0]-m[0])+s(m)*(b[0]-a[0]))/d],r=Math.hypot(a[0]-c[0],a[1]-c[1]),w=p=>Math.atan2(p[1]-c[1],p[0]-c[0]),N=v=>(v%(2*PI)+2*PI)%(2*PI);
    const A=w(a),e=N(w(b)-A),q=N(w(m)-A),p=arc(c[0],c[1],r,r,A,A+(q<e?e:e-2*PI),t);p[0]=a;p[p.length-1]=b;return p}
  function smooth(p,closed){const n=p.length;if(n<3)return p;const g=i=>closed?p[(i+n)%n]:p[Math.max(0,Math.min(n-1,i))],o=closed?[]:[p[0]]; // Catmull-Rom durch alle Punkte
    for(let i=0;i<(closed?n:n-1);i++){const[a,b,c,d]=[g(i-1),g(i),g(i+1),g(i+2)];for(let k=1;k<=24;k++){const t=k/24;o.push([0,1].map(j=>.5*(2*b[j]+(c[j]-a[j])*t+(2*a[j]-5*b[j]+4*c[j]-d[j])*t*t+(3*b[j]-a[j]-3*c[j]+d[j])*t*t*t)))}}return o}
  function simplify(p,t){if(p.length<3)return p;const keep=new Uint8Array(p.length),S=[[0,p.length-1]];keep[0]=keep[p.length-1]=1;while(S.length){const[a,b]=S.pop();let m=0,k=-1;for(let i=a+1;i<b;i++){const d=Core.segD(p[i],p[a],p[b]);if(d>m){m=d;k=i}}if(m>t){keep[k]=1;S.push([a,k],[k,b])}}return p.filter((_,i)=>keep[i])}
  return{box,arc3,smooth,simplify,SONDER}})();
