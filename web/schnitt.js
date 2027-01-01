/* ===== Schnittbild: Querschnitt durch Material, Unterlage und Tisch zum gewählten Profil ===== */
function schnittbild(pr,t,b,M){const mod=t?.mod,z=Core.hasDepth(t),R=mod==='router',pa=z?Core.passes(pr,mod):{r:[],err:''},ges=z?Core.cut(pr):0,th=Math.max(+pr.thick||0,.05),f=v=>Core.num(v),o=[];
  const txt=(x,y,s,c='',a='start')=>o.push(`<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="${a}"${c?` class="${c}"`:''}>${esc(s)}</text>`),box=(x,y,w,h,c)=>{if(w>.01&&h>.01)o.push(`<rect x="${x.toFixed(2)}" y="${y.toFixed(2)}" width="${w.toFixed(2)}" height="${h.toFixed(2)}" class="${c}"/>`)},li=(x1,y1,x2,y2,c)=>o.push(`<path d="M${x1.toFixed(1)} ${y1.toFixed(1)}L${x2.toFixed(1)} ${y2.toFixed(1)}" class="${c}"/>`);
  const gut=z&&ges>0&&!pa.err,dia=R?+b?.dia||3:0,fs=R&&pr.finish?Math.min(Math.max(+pr.finSide||0,0),dia/2):0,rein=gut?Math.max(0,ges-th):0,L=78,Q=292,top=66,mx=185;
  const k=Math.min(z?170/Math.max(th,gut?ges:0):46/th,R?96/(dia+fs):1e9),H=th*k,pad=+M.pad||0,uh=Math.max(18,rein*k+8,Math.min(46,pad*k)),yb=top+H,yt=yb+uh,y=v=>top+v*k;
  box(L,top,Q-L,H,'s-mat');box(L,yb,Q-L,uh,'s-pad');box(L,yt,Q-L,14,'s-tab');
  txt(L+6,yt+10.5,'Tisch','s-kl');if(uh>=16)txt(L+6,yb+12.5,pad>0?`Unterlage ${f(pad)} mm`:'Unterlage','s-kl');
  // Materialdicke links
  li(L-10,top,L-10,yb,'s-mass');li(L-14,top,L-6,top,'s-mass');li(L-14,yb,L-6,yb,'s-mass');txt(L-16,top+H/2-2,'Material','s-kl','end');txt(L-16,top+H/2+11,f(pr.thick)+' mm','s-b','end');
  const lab=[];
  if(R&&gut){const x0=mx-(dia+fs)*k/2,g=pa.r.filter(p=>!p.fin);let v=0;
    g.forEach((p,i)=>{box(x0+fs*k,y(v),dia*k,(p.x-v)*k,i%2?'s-p2':'s-p1');lab.push({y:y(p.x),x:x0+(fs+dia)*k,t:`${i+1}: ${f(p.x)} mm`});v=p.x});
    if(pr.finish){box(x0,top,fs*k,ges*k,'s-fin');box(x0+fs*k,y(v),(dia-fs)*k,(ges-v)*k,'s-fin');lab.push({y:y(ges),x:x0+dia*k,t:`Schlichten: ${f(ges)} mm`,fin:1})}
    o.push(`<path d="M${x0.toFixed(1)} ${(top-30).toFixed(1)}V${y(ges).toFixed(1)}H${(x0+dia*k).toFixed(1)}V${(top-30).toFixed(1)}" class="s-wz"/>`);box(x0-3,top-46,dia*k+6,16,'s-halt');
    li(x0,y(ges),x0+dia*k,y(ges),'s-tief');txt(x0+dia*k/2,top-50,`Fräser ∅ ${f(dia)} mm`,'s-kl','middle');
    const r=(x,c,rueck)=>o.push(`<circle cx="${x}" cy="${top-15}" r="6" class="${c}"/>`+(rueck?`<circle cx="${x}" cy="${top-15}" r="1.8" class="s-pkt"/>`:`<path d="M${x-3.6} ${top-18.6}l7.2 7.2m0 -7.2l-7.2 7.2" class="s-krz"/>`));
    r(x0+dia*k/2-(pr.finish?9:0),'s-p1 s-rd',false);if(pr.finish)r(x0+dia*k/2+9,'s-fin s-rd',!!pr.finBack);
    if(x0-L>44&&H>16)txt(L+6,top+13,'Teil','s-kl');if(Q-x0-(dia+fs)*k>30&&H>16)txt(Q-6,top+13,'Rest','s-kl','end')}
  else if(z&&gut){const rill=t.id==='rill',w=rill?13:7,ye=y(ges);
    if(rill){o.push(`<path d="M${mx-w} ${top}Q${mx-w} ${ye} ${mx} ${ye}T${mx+w} ${top}Z" class="s-p1"/>`);o.push(`<circle cx="${mx}" cy="${ye-26}" r="26" class="s-wz"/>`)}
    else{let v=0;pa.r.forEach((p,i)=>{const b1=w*(1-v/ges),b2=w*(1-p.x/ges);o.push(`<path d="M${(mx-b1).toFixed(1)} ${y(v).toFixed(1)}H${(mx+b1).toFixed(1)}L${(mx+b2).toFixed(1)} ${y(p.x).toFixed(1)}H${(mx-b2).toFixed(1)}Z" class="${i%2?'s-p2':'s-p1'}"/>`);v=p.x});
      o.push(`<path d="M${mx-w} ${top-36}V${top}L${mx} ${ye.toFixed(1)}L${mx+w} ${top}V${top-36}Z" class="s-wz"/>`);box(mx-w-4,top-50,2*w+8,14,'s-halt')}
    pa.r.forEach((p,i)=>lab.push({y:y(p.x),x:mx,t:pa.r.length>1?`${i+1}: ${f(p.x)} mm`:`${f(p.x)} mm tief`}))}
  else if(mod==='c2'){const ye=top+H*.8;o.push(`<path d="M${mx-6} ${top}H${mx+6}L${mx} ${ye}Z" class="s-p1"/><path d="M${mx-6} ${top-36}V${top}L${mx} ${ye}L${mx+6} ${top}V${top-36}Z" class="s-wz"/><path d="M${mx-20} ${top-46}H${mx+20}V${top-4}H${mx+8}V${top-30}H${mx-8}V${top-4}H${mx-20}Z" class="s-halt"/><path d="M${mx+36} ${top-44}v28m-5 -7l5 7l5 -7" class="s-tief"/>`);txt(mx+48,top-26,`${Math.round(pr.pressure)} g`,'s-b')}
  else if(mod==='pen')o.push(`<path d="M${mx-40} ${top-1.5}H${mx}" class="s-tinte"/><path d="M${mx} ${top}l-6 -14v-34h12v34Z" class="s-wz"/>`);
  // Beschriftung rechts ohne Überlappung: von unten nach oben gestapelt. Bei sehr vielen Durchgängen nur jeder zweite, dritte …
  const st0=Math.max(1,Math.ceil(lab.length*13/(Math.max(H,ges*k)+40)));let u=1e9;lab.reverse().filter((l,i)=>i<2||i%st0===0||i===lab.length-1).forEach(l=>{const v=Math.min(l.y,u-13);if(v<14)return;u=v;o.push(`<path d="M${l.x.toFixed(1)} ${l.y.toFixed(1)}H${Q-14}L${Q+6} ${v.toFixed(1)}" class="${l.fin?'s-hf':'s-hl'}"/>`);txt(Q+10,v+4,l.t,l.fin?'s-bf':'s-b')})
  if(z){const tisch=pr.zero==='base'&&M.padZero==='table'&&pad>0,yn=pr.zero==='top'?top:tisch?yt:yb;o.push(`<path d="M${L-2} ${yn.toFixed(1)}l-7 -4v8Z" class="s-null"/>`);txt(L-16,pr.zero==='top'?yn-4:yn+14,'Z-Null','s-n','end')}
  const Ht=Math.ceil(yt+20),was=!z?'':!gut?'Mit diesen Werten wird nichts geschnitten':`Schnitttiefe ${f(ges)} mm in ${f(pr.thick)} mm Material`;
  return`<svg viewBox="0 0 424 ${Ht}" class="schnitt" role="img" aria-label="Schnittbild. ${esc(was)}">${o.join('')}</svg>`}
function schnittText(pr,t){const f=v=>Core.num(v);if(t?.mod==='pen')return'Der Stift zeichnet auf die Oberfläche, das Material wird nicht geschnitten.';if(t?.mod==='c2')return'Wie tief das Messer schneidet, wird an der Gleithülse eingestellt, nicht in der App. Die Tiefe im Bild ist nur ein Beispiel.';
  const c=Core.cut(pr),r=+(pr.thick-c).toFixed(3);if(!(c>0))return'<b>Mit dieser Tiefe berührt das Werkzeug das Material nicht.</b>';const wo=r>0?`${f(r)} mm bleiben stehen.`:r<0?`Das Material wird durchtrennt, das Werkzeug geht ${f(-r)} mm in die Unterlage.`:'Das Material wird genau bis zur Unterlage durchtrennt.';return t.id==='rill'&&r>0?`Das Material wird ${f(c)} mm tief eingedrückt, nicht geschnitten.`:`${f(c)} mm tief. ${wo}`}
/* Durchgänge einzeln einstellbar. Jede Änderung wechselt auf eigene Zustellungen. */
function schritte(pr){const g=Core.passes(pr,'router').r.filter(p=>!p.fin);return g.map((p,i)=>Core.num(p.x-(i?g[i-1].x:0)))}
function rDurchgaenge(pr){const P=Core.passes(pr,'router'),s=schritte(pr),g=P.r.filter(p=>!p.fin),c=Core.cut(pr);
  const kopf=`<div class="g">${S('Aufteilung','pr.passMode',[['step','Zustellung pro Durchgang'],['count','Anzahl Durchgänge'],['list','Eigene Zustellungen']])}${pr.passMode==='step'?F('Höchstens pro Durchgang (mm)','pr.step','min=0.05'):pr.passMode==='list'?F('Zustellungen (mm), mit ; getrennt','pr.steps','spellcheck="false"'):F('Anzahl','pr.passes','min=1 max=100')}</div>`;
  return`<div id="multi">${kopf}<p class="hint${P.err?' err':''}" id="ptext">${esc(Core.passText(pr,'router'))}${P.err?'':`, Schnitttiefe ${fmt(c,2)} mm.`}</p>
${P.err||!(c>0)?'':`<div class="pzl"><table><tr><th></th><th>Durchgang</th><th>Zustellung (mm)</th><th>bis Tiefe</th><th></th></tr>${s.map((v,i)=>`<tr><td><i class="${i%2?'s-p2':'s-p1'}"></i></td><td>${i+1}</td><td><input type="number" step="any" min="0.05" data-pz="${i}" value="${v}" aria-label="Zustellung Durchgang ${i+1}"></td><td>${f2(g[i].x)} mm</td><td>${s.length>1?`<button class="quiet" data-a="pzdel" data-i="${i}" title="Durchgang entfernen" aria-label="Durchgang ${i+1} entfernen">×</button>`:''}</td></tr>`).join('')}${pr.finish?`<tr><td><i class="s-fin"></i></td><td>Schlichten</td><td>${f2(c-g[g.length-1].x)}</td><td>${f2(c)} mm</td><td></td></tr>`:''}</table></div><div class="row" style="margin-top:8px"><button data-a="pzadd">Durchgang hinzufügen</button></div>`}
<p class="hint">${pr.passMode==='step'?'Die Anzahl ergibt sich aus der Schnitttiefe. Geht es nicht auf, werden alle Durchgänge gleichmässig etwas kleiner.':pr.passMode==='list'?'Der letzte Wert wird wiederholt, bis die Tiefe erreicht ist.':'Die Schnitttiefe wird gleichmässig aufgeteilt.'} Hat eine Ebene eine eigene Schnitttiefe, wird dafür neu gerechnet.</p></div>`}
const f2=v=>fmt(v,2);
function setzeSchritte(pr,l){const rest=Core.cut(pr)-(pr.finish?+pr.finZ||0:0),r=[];let t=0;for(const v of l){if(rest-t<1e-6)break;const w=Math.min(v,rest-t);r.push(Core.num(w));t+=w}pr.passMode='list';pr.steps=r.join('; ');pr.tested=false;save();rWe()}
const PZ={ // ein Durchgang mehr: der tiefste wird geteilt. Einer weniger: seine Zustellung übernimmt der Nachbar
  pzadd(){const pr=by(st.profiles,cur),s=schritte(pr);if(run||s.length>=100)return;let k=0;s.forEach((v,i)=>{if(v>=s[k])k=i});const a=Core.num(s[k]/2),b=Core.num(s[k]-a);if(a<.05||b<.05)return toast('Die Durchgänge sind schon sehr klein.',true);s.splice(k,1,a,b);setzeSchritte(pr,s)},
  pzdel(e){const pr=by(st.profiles,cur),s=schritte(pr),i=+e.dataset.i;if(run||s.length<2)return;const v=s.splice(i,1)[0],n=Math.min(i,s.length-1);s[n]=Core.num(s[n]+v);setzeSchritte(pr,s)}};
addEventListener('change',e=>{const i=e.target.dataset?.pz;if(i===undefined)return;const pr=by(st.profiles,cur);if(run){toast('Während eines Auftrags können keine Einstellungen geändert werden.',true);return rWe()}const v=parseFloat(String(e.target.value).replace(',','.'));if(!(v>=.05)){toast('Die Zustellung muss mindestens 0.05 mm sein.',true);return rWe()}
  const s=schritte(pr),alt=s[i];s[i]=v;if(v<alt&&+i===s.length-1)s.push(Core.num(alt-v));setzeSchritte(pr,s);document.querySelector(`[data-pz="${i}"]`)?.focus()});
/* Registerkarten der Schneidprofile mit den Pfeiltasten wechseln */
addEventListener('keydown',e=>{const b=e.target.closest?.('#plist [role=tab]');if(!b||e.metaKey||e.ctrlKey||e.altKey)return;const l=[...document.querySelectorAll('#plist [role=tab]')],i=l.indexOf(b),n=e.key==='ArrowRight'?i+1:e.key==='ArrowLeft'?i-1:e.key==='Home'?0:e.key==='End'?l.length-1:null;if(n===null)return;e.preventDefault();e.stopPropagation();A.psel(l[(n+l.length)%l.length])},true);
