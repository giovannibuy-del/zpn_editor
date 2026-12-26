// Einstellungen, Aufspielen auf den nachgebildeten ESP32 und Auftrag über die Netzwerk-Bridge. port = «USB|TCP»
const F=[],pr=(n,ok,x)=>{if(!ok)F.push(n+(x!==undefined?' '+JSON.stringify(x):''))},q=s=>document.querySelector(s),warte=async(f,ms)=>{const t=Date.now();while(!f()&&Date.now()-t<ms)await sleep(30);return !!f()};
addEventListener('error',e=>F.push('Fehler: '+e.message));addEventListener('unhandledrejection',e=>F.push('Fehler: '+e.reason));
const setz=(s,v,t='change')=>{const e=q(s);if(!e)return F.push('fehlt '+s);if(e.type==='checkbox')e.checked=v;else e.value=v;e.dispatchEvent(new Event(t,{bubbles:true}))};
const[usb,tcp]=port.split('|');let ms=0;
try{Object.assign(st,DEF(),{layers:[],paths:[]});show('ma');pr('Vorgabe RS232',q('[data-b="m.via"]').value==='rs232'&&!q('#espbox'));
setz('[data-b="m.link"]','serial');await sleep(50);pr('Anschlusswahl bei RS232',!!q('[data-b="m.port"]'));setz('[data-b="m.via"]','esp');await sleep(50);
pr('IP-Feld',!!q('[data-b="m.ip"]')&&!q('[data-b="m.port"]')&&!!q('#espbox svg'));await A.connect();pr('ohne IP abgelehnt',!mach&&/IP-Adresse/.test(q('#toast').innerText));
setz('[data-b="m.ip"]','300.1.1.1');await sleep(50);pr('falsche IP gemeldet',/keine gültige/.test(q('#ma').innerText));setz('[data-b="m.ip"]','127.0.0.1');await sleep(50);
const auf=Host.call;Host.call=(c,a)=>auf(c,c==='opennet'?{...a,tcp:9}:a);await A.connect();pr('keine Bridge',!mach&&/keine ESP32-Bridge/.test(q('#toast').innerText),q('#toast').innerText);Host.call=(c,a)=>auf(c,c==='opennet'?{...a,tcp:+tcp}:a);
// Aufspielen
ports=[usb];rMa();setz('[data-esp="port"]',usb,'input');setz('[data-esp="ssid"]','Werkstatt Ü','input');setz('[data-esp="pass"]','kurz','input');q('[data-a=espflash]').click();await sleep(50);pr('kurzes Passwort abgelehnt',!q('#dlg').open&&/8 bis 63/.test(q('#toast').innerText));
setz('[data-esp="pass"]','test-kennwort','input');st.machine.ip='';let max=0,wert=null;Object.defineProperty(esp,'p',{get:()=>wert,set:v=>{wert=v;max=Math.max(max,v||0)}});const t0=Date.now();q('[data-a=espflash]').click();await sleep(50);pr('Rückfrage',q('#dlg').open);q('#io').click();await sleep(100);pr('läuft',esp.lauf&&q('[data-a=espflash]').disabled);await A.connect();pr('kein Verbinden währenddessen',!mach);
while(esp.lauf&&Date.now()-t0<45000)await sleep(20);ms=Date.now()-t0;pr('Fortschritt',max===1,max);pr('fertig',esp.art==='ok'&&st.machine.ip==='127.0.0.1',esp.text);
pr('Passwort nicht gespeichert',!JSON.stringify(pack()).includes('test-kennwort')&&!logs.join().includes('kennwort'));
// Auftrag über das Netzwerk
A.demo();st.machine.vacWait=0;await A.connect();pr('verbunden',!!mach&&info.status===1,q('#toast').innerText);if(mach){pr('Kennung',info.id==='PN M-1200',info.id);show('on');await warte(()=>!on.busy&&on.pos,4000);q('#frei').click();await sleep(50);q('[data-jog="1,0"]').click();await warte(()=>on.pos&&on.pos[0]===10,3000);pr('Fahren',on.pos&&on.pos[0]===10,on.pos);await warte(()=>!on.busy,3000);
await startDlg();q('#ready').click();q('#io').click();await warte(()=>run,3000);await warte(()=>!run,20000);pr('Auftrag',q('#onjob .js').textContent==='Abgeschlossen',q('#onjob').innerText);await A.disconnect();pr('getrennt',!mach)}
await sleep(200);await A.connect();pr('wieder verbunden',!!mach);await A.disconnect();show('ma');q('#ma').scrollTop=520;await sleep(100)}catch(e){F.push('ABBRUCH '+e.message)}
return JSON.stringify({ms,fehler:F});
