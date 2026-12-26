// Klickt die Bedienelemente wirklich an, statt die Funktionen direkt aufzurufen
const R={},F=[],kl=async(q,ms=120)=>{const e=typeof q==='string'?document.querySelector(q):q;if(!e||e.disabled){F.push('nicht klickbar: '+q);return}e.click();await sleep(ms)};
const pr=(n,ok)=>{if(!ok)F.push(n)};const wahl=(q,v)=>{const e=document.querySelector(q);if(!e){F.push('fehlt: '+q);return}e.value=v;e.dispatchEvent(new Event('change',{bubbles:true}))};
addEventListener('error',e=>F.push('Fehler: '+e.message));addEventListener('unhandledrejection',e=>F.push('Fehler: '+e.reason));
const datei=async(id,name,text)=>{const d=new DataTransfer();d.items.add(new File([text],name));const e=document.querySelector(id);e.files=d.files;e.dispatchEvent(new Event('change',{bubbles:true}));await sleep(300)};
await kl('#empty [data-a=demo]');pr('Beispiel laden',st.paths.length===9);const n=st.paths.length;
await kl('#bar [data-a=undo]');pr('Rückgängig',!st.paths.length);await kl('#bar [data-a=redo]');pr('Wiederholen',st.paths.length===n);
await kl('#bar [data-a=all]');pr('Alles wählen',sel.size===n);await kl('#bar [data-a=del]');pr('Löschen',!st.paths.length);await kl('#bar [data-a=undo]');await kl('#bar [data-a=fit]');
const le=st.layers.length;await kl('[data-a=lnew]');pr('Neue Ebene',st.layers.length===le+1);await kl('#bar [data-a=undo]');
await kl('nav [data-tab=we]');pr('Reiter Werkzeuge',!document.querySelector('#we').hidden);const np=st.profiles.length;await kl('[data-a=pnew]');pr('Neues Profil',st.profiles.length===np+1);
await kl('nav [data-tab=ma]');pr('Reiter Maschine',!document.querySelector('#ma').hidden);wahl('[data-b="m.link"]','sim');wahl('[data-b="m.simSpeed"]','100');await kl('#ma [data-a=connect]',900);pr('Verbinden',!!mach);
await kl('nav [data-tab=ed]');await kl('[data-a=start]',900);pr('Startdialog',document.querySelector('#dlg').open);await kl('#io');for(let i=0;i<300&&run;i++)await sleep(50);pr('Simulation: '+jobView,jobView==='Simulation abgeschlossen.');
await kl('#conn [data-a=disconnect]',300);pr('Trennen',!mach);
const vor=st.paths.length;await datei('#file','teil.dxf','0\nSECTION\n2\nENTITIES\n0\nLINE\n8\nTest\n10\n0\n20\n0\n11\n50\n21\n20\n0\nCIRCLE\n8\nTest\n10\n30\n20\n30\n40\n10\n0\nENDSEC\n0\nEOF\n');
if(document.querySelector('#dlg').open){const g=document.querySelector('#dlg .go');await kl(g,400)}pr('DXF laden ('+vor+' → '+st.paths.length+')',st.paths.length!==vor&&st.paths.some(p=>p.closed&&Math.abs(p.bb[2]-p.bb[0]-20)<.1));
R.fehler=F;R.pfade=st.paths.length;return JSON.stringify(R);
