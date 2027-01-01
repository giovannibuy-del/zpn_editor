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
// Fräsen: Durchgänge und Schlichten
wahl('[data-b="pr.tool"]','r45');await sleep(60);pr('Fräsprofil mit Zustellung',!!document.querySelector('[data-b="pr.step"]')&&!document.querySelector('[data-b="pr.finZ"]'));wahl('[data-b="pr.thick"]','8');await sleep(40);pr('8 mm zu 2 mm',/^4 Durchgänge zu 2 mm/.test(document.querySelector('#ptext').innerText));
await kl('[data-b="pr.finish"]');wahl('[data-b="pr.finZ"]','0.5');await sleep(40);pr('Schlichttext',/dann Schlichten auf 8 mm im Rücklauf/.test(document.querySelector('#ptext').innerText));wahl('[data-b="pr.passMode"]','list');await sleep(40);wahl('[data-b="pr.steps"]','4; x');await sleep(40);pr('falsche Liste gemeldet',document.querySelector('#ptext').classList.contains('err'));wahl('[data-b="pr.steps"]','4; 2');await sleep(40);pr('Liste',/^3 Durchgänge 4 \+ 2 \+ 1.5 mm/.test(document.querySelector('#ptext').innerText));
{const q=merge(JSON.parse(JSON.stringify(pack()))).profiles.find(p=>p.id===cur);pr('Durchgänge gespeichert',q.finish&&q.passMode==='list'&&q.steps==='4; 2');const o=clone(pack());for(const p of o.profiles)for(const k of['passMode','finish','finZ','step'])delete p[k];pr('altes Projekt unverändert',merge(o).profiles.every(p=>p.passMode==='count'&&!p.finish))}
await kl('nav [data-tab=ma]');pr('Reiter Maschine',!document.querySelector('#ma').hidden);// Unterlage
const mz=()=>Core.build(st,[0,0]).blocks.filter(b=>b.layer===st.layers[1].id).map(b=>(/ZP(-?\d+,-?\d+)/.exec(b.cmd)||[])[1]).filter(Boolean)[0];
pr('ohne Dicke keine Nullpunktwahl',!document.querySelector('[data-b="m.padZero"]'));pr('Anzeige 0.0',document.querySelector('[data-b="m.pad"]').value==='0.0');const m0=mz();
wahl('[data-b="m.pad"]','2.54');await sleep(80);pr('auf 0.1 gerundet',st.machine.pad===2.5&&document.querySelector('[data-b="m.pad"]').value==='2.5');pr('Nullpunkt Unterlage: unverändert',mz()===m0);
wahl('[data-b="m.padZero"]','table');await sleep(80);pr('Nullpunkt Tisch '+m0+' → '+mz(),m0==='300,-70'&&mz()==='550,-320');
const p2=st.profiles.find(p=>p.id==='p2'),d0=p2.down;p2.zero='top';p2.down=.3;pr('Bezug Material: nicht verschoben',mz()==='300,30');p2.zero='base';p2.down=2.5;
pr('Tisch geschützt',Core.build(st,[0,0]).issues.some(i=>i.l==='err'&&/den Tisch treffen/.test(i.t)));p2.down=2.4;pr('knapp darunter erlaubt',!Core.build(st,[0,0]).issues.some(i=>/den Tisch treffen/.test(i.t)));p2.down=d0;
const F5=st.profiles.find(p=>p.id==='p5');const alt=clone(st.layers[1]);Object.assign(st.layers[1],{tool:'r45',profile:'p5'});const sl=clone(st.slots[3]);st.slots[3]={tool:'r45',blade:'f1'};
const fz=Core.build(st,[0,0]).blocks.filter(b=>b.layer===st.layers[1].id&&b.type==='path')[0].cmd.match(/ZP[^;]*/g).join();pr('Fräser Durchgänge '+fz,fz==='ZP750,-390,ZP750,-230');Object.assign(st.layers[1],alt);st.slots[3]=sl;
pr('gespeichert',pack().machine.pad===2.5&&merge(pack()).machine.padZero==='table');wahl('[data-b="m.pad"]','0');await sleep(80);pr('zurück',mz()===m0);
wahl('[data-b="m.link"]','sim');wahl('[data-b="m.simSpeed"]','100');await kl('#ma [data-a=connect]',900);pr('Verbinden',!!mach);
await kl('nav [data-tab=ed]');await kl('[data-a=goon]');pr('Reiter Online',!document.querySelector('#on').hidden);const t0=Date.now();await kl('#onjob [data-a=start]',0);while(!document.querySelector('#dlg').open&&Date.now()-t0<6000)await sleep(20);console.log('Startdialog nach',Date.now()-t0);R.ms=Date.now()-t0;pr('Startdialog zu langsam '+R.ms,R.ms<4000);pr('Startdialog',document.querySelector('#dlg').open);await kl('#io');for(let i=0;i<300&&run;i++)await sleep(50);pr('Simulation: '+jobView,jobView==='Simulation abgeschlossen.');
await kl('#conn [data-a=disconnect]',300);pr('Trennen',!mach);
const vor=st.paths.length;await datei('#file','teil.dxf','0\nSECTION\n2\nENTITIES\n0\nLINE\n8\nTest\n10\n0\n20\n0\n11\n50\n21\n20\n0\nCIRCLE\n8\nTest\n10\n30\n20\n30\n40\n10\n0\nENDSEC\n0\nEOF\n');
if(document.querySelector('#dlg').open){const g=document.querySelector('#dlg .go');await kl(g,400)}pr('DXF laden ('+vor+' → '+st.paths.length+')',st.paths.length!==vor&&st.paths.some(p=>p.closed&&Math.abs(p.bb[2]-p.bb[0]-20)<.1));
R.fehler=F;R.pfade=st.paths.length;return JSON.stringify(R);
