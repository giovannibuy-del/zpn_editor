// Klickt die Bedienelemente wirklich an, statt die Funktionen direkt aufzurufen
const R={},F=[],kl=async(q,ms=120)=>{const e=typeof q==='string'?document.querySelector(q):q;if(!e||e.disabled){F.push('nicht klickbar: '+q);return}e.click();await sleep(ms)};
const pr=(n,ok)=>{if(!ok)F.push(n)};const wahl=(q,v)=>{const e=document.querySelector(q);if(!e){F.push('fehlt: '+q);return}e.value=v;e.dispatchEvent(new Event('change',{bubbles:true}))};
addEventListener('error',e=>F.push('Fehler: '+e.message));addEventListener('unhandledrejection',e=>F.push('Fehler: '+e.reason));
const datei=async(id,name,text)=>{const d=new DataTransfer();d.items.add(new File([text],name));const e=document.querySelector(id);e.files=d.files;e.dispatchEvent(new Event('change',{bubbles:true}));await sleep(300)};
await kl('#empty [data-a=demo]');pr('Beispiel laden',st.paths.length===9);const n=st.paths.length;
await kl('#bar [data-a=undo]');pr('Rückgängig',!st.paths.length);await kl('#bar [data-a=redo]');pr('Wiederholen',st.paths.length===n);
await kl('#bar [data-a=all]');pr('Alles wählen',sel.size===n);await kl('#bar [data-a=del]');pr('Löschen',!st.paths.length);await kl('#bar [data-a=undo]');await kl('#bar [data-a=fit]');
const le=st.layers.length;await kl('[data-a=lnew]');pr('Neue Ebene',st.layers.length===le+1);await kl('#bar [data-a=undo]');
// Schnitttiefe pro Ebene
const li=i=>document.querySelectorAll('.ly')[i],tief=i=>li(i).querySelector('[data-lf=depth]'),setz=(i,f,v)=>{const e=li(i).querySelector(`[data-lf=${f}]`);e.value=v;e.dispatchEvent(new Event('change',{bubbles:true}))},zp=()=>Core.build(st,[0,0]).blocks.filter(b=>b.layer===st.layers[1].id).map(b=>(/ZP(-?\d+),(-?\d+)/.exec(b.cmd)||[])[2]).filter(Boolean)[0];
pr('Stift ohne Tiefe',!tief(0));pr('Messer mit Tiefe',tief(1)?.value==='0.3');const z0=zp();setz(1,'depth','0.5');await sleep(60);
pr('Tiefe in Ausgabe '+z0+' '+zp(),z0==='70'&&zp()==='50'||z0==='-70'&&zp()==='-50');pr('Profil unverändert',Core.cut(st.profiles.find(p=>p.id==='p2'))===.3);pr('gespeichert',pack().layers[1].depth===.5);
setz(1,'depth','9');await sleep(60);pr('zu tief abgelehnt',st.layers[1].depth===.5&&/höchstens 4/.test(document.querySelector('#toast').innerText));setz(1,'depth','-1');await sleep(60);pr('negativ abgelehnt',st.layers[1].depth===.5);
setz(1,'depth','2');await sleep(60);pr('Warnung Unterlage',Core.build(st,[0,0]).issues.some(i=>/in die Unterlage/.test(i.t)));
await kl('[data-a=ldepth]');pr('wie Profil',st.layers[1].depth===undefined&&zp()===z0);await kl('#bar [data-a=undo]');pr('Rückgängig Tiefe',st.layers[1].depth===2);
setz(1,'tool','c2');await sleep(60);pr('C2 ohne Tiefe',!tief(1)&&st.layers[1].depth===undefined);setz(1,'tool','r45');await sleep(60);pr('Fräser mit Tiefe',tief(1)?.value==='3.2');
setz(1,'depth','2');await sleep(60);pr('Fräser Durchgänge '+Core.depths(Core.forLayer(st.profiles.find(p=>p.id==='p5'),st.layers[1],st.tools.find(t=>t.id==='r45'))),true);setz(1,'tool','huelse');await sleep(60);
setz(1,'profile','p2');await sleep(60);pr('Tiefe nach Werkzeugwechsel zurückgesetzt',tief(1)?.value==='0.3');
await kl('nav [data-tab=we]');pr('Reiter Werkzeuge',!document.querySelector('#we').hidden);const np=st.profiles.length;await kl('[data-a=pnew]');pr('Neues Profil',st.profiles.length===np+1);
await kl('nav [data-tab=ma]');pr('Reiter Maschine',!document.querySelector('#ma').hidden);wahl('[data-b="m.link"]','sim');wahl('[data-b="m.simSpeed"]','100');await kl('#ma [data-a=connect]',900);pr('Verbinden',!!mach);
await kl('nav [data-tab=ed]');await kl('[data-a=start]',900);pr('Startdialog',document.querySelector('#dlg').open);await kl('#io');for(let i=0;i<300&&run;i++)await sleep(50);pr('Simulation: '+jobView,jobView==='Simulation abgeschlossen.');
await kl('#conn [data-a=disconnect]',300);pr('Trennen',!mach);
const vor=st.paths.length;await datei('#file','teil.dxf','0\nSECTION\n2\nENTITIES\n0\nLINE\n8\nTest\n10\n0\n20\n0\n11\n50\n21\n20\n0\nCIRCLE\n8\nTest\n10\n30\n20\n30\n40\n10\n0\nENDSEC\n0\nEOF\n');
if(document.querySelector('#dlg').open){const g=document.querySelector('#dlg .go');await kl(g,400)}pr('DXF laden ('+vor+' → '+st.paths.length+')',st.paths.length!==vor&&st.paths.some(p=>p.closed&&Math.abs(p.bb[2]-p.bb[0]-20)<.1));
R.fehler=F;R.pfade=st.paths.length;return JSON.stringify(R);
