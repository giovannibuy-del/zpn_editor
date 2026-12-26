/* ===== ESP32-Bridge: Aufspielen über USB (Bootloader-Protokoll des ESP32-ROM) und WLAN-Daten übertragen ===== */
const u32=(...v)=>v.flatMap(x=>[x&255,x>>>8&255,x>>>16&255,x>>>24&255]);
class EspRom{
  constructor(io,melde){Object.assign(this,{io,melde,rx:[],esc:false,cur:null,text:'',roh:false})}
  daten(b){if(this.roh){for(const c of b)this.text+=String.fromCharCode(c);if(this.text.length>20000)this.text=this.text.slice(-9000);return}
    for(const c of b){if(c===0xC0){if(this.cur&&this.cur.length)this.rx.push(this.cur);this.cur=[];this.esc=false}else if(this.cur){if(this.esc){this.cur.push(c===0xDC?0xC0:c===0xDD?0xDB:c);this.esc=false}else if(c===0xDB)this.esc=true;else this.cur.push(c)}}}
  async cmd(op,data,chk=0,ms=3000){const p=[0,op,data.length&255,data.length>>8,...u32(chk),...data],o=[0xC0];for(const c of p){if(c===0xC0)o.push(0xDB,0xDC);else if(c===0xDB)o.push(0xDB,0xDD);else o.push(c)}o.push(0xC0);
    if(op!==8)this.rx=[];await this.io.write(o);const t=Date.now();
    while(Date.now()-t<ms){if(this.weg)throw Error('Die USB-Verbindung zum ESP32 wurde unterbrochen.');const r=this.rx.shift();if(!r){await sleep(1);continue}if(r[0]!==1||r[1]!==op||r.length<12)continue;
      const d=r.slice(8),s=d.slice(-4);if(s[0]){const e=Error(`Der ESP32 meldet Fehler ${s[1]} bei Befehl ${op}.`);e.esp=true;throw e}return{val:(r[4]|r[5]<<8|r[6]<<16|r[7]<<24)>>>0,d:d.slice(0,-4)}}
    throw Error('Der ESP32 antwortet nicht mehr.')}
  async reset(boot,pause=60){const s=(dtr,rts)=>this.io.signal(dtr,rts);await s(false,true);await sleep(110);if(boot){await s(true,false);await sleep(pause)}await s(false,false)} // DTR hält GPIO0, RTS hält EN
  async verbinden(){const S=[7,7,0x12,0x20,...Array(32).fill(0x55)];
    for(let v=0;v<6;v++){this.melde(v>1?'Kein Kontakt. Bitte am ESP32 die Taste «BOOT» gedrückt halten …':'Verbinde mit dem ESP32 …');await this.reset(true,v%2?500:60);await sleep(60);this.rx=[];this.cur=null;
      for(let i=0;i<5;i++)try{await this.cmd(8,S,0,v>1?250:120);await sleep(80);this.rx=[];const m=(await this.cmd(10,u32(0x40001000))).val;if(m!==0x00f01d83){const e=Error('An diesem Anschluss ist kein klassischer ESP32 (gefunden: '+({0x9:'ESP32-S3',0x7c6:'ESP32-S2'}[m]||'anderer Chip')+'). Die mitgelieferte Software passt nur zum ESP32 DevKit.');e.ende=true;throw e}return}catch(e){if(e.ende||this.weg)throw e}}
    const e=Error('Der ESP32 antwortet nicht. Anschluss prüfen, ein USB-Datenkabel verwenden (kein reines Ladekabel) und beim Start die Taste «BOOT» am ESP32 gedrückt halten.');e.ende=true;throw e}
  async schreiben(teile,schnell,fort){await this.verbinden();
    if(schnell){await this.cmd(15,u32(460800,0));await this.io.baud(460800);await sleep(60);this.rx=[];this.cur=null}
    await this.cmd(13,u32(0,0));await this.cmd(11,u32(0,4<<20,65536,4096,256,65535));
    const Z=teile.map(t=>Uint8Array.from(atob(t.z),c=>c.charCodeAt(0))),ges=Z.reduce((a,z)=>a+z.length,0);let weg=0;
    for(const[i,t]of teile.entries()){const z=Z[i],n=Math.ceil(z.length/1024);this.melde(t.n>1e5?'Speicher wird gelöscht …':'Software wird geschrieben …');
      await this.cmd(16,u32(Math.ceil(t.n/1024)*1024,n,1024,t.a),0,60000);this.melde('Software wird geschrieben …');
      for(let k=0;k<n;k++){const b=[...z.slice(k*1024,k*1024+1024)];await this.cmd(17,[...u32(b.length,k,0,0),...b],b.reduce((a,c)=>a^c,0xEF),15000);weg+=b.length;fort(weg/ges)}
      this.melde('Geschriebenes wird geprüft …');const m=String.fromCharCode(...(await this.cmd(19,u32(t.a,t.n,0,0),0,30000)).d.slice(0,32)).toLowerCase();if(m!==t.md5)throw Error('Die Prüfung ist fehlgeschlagen: Der Inhalt im ESP32 stimmt nicht.')}}
  async starten(){await this.io.baud(115200);this.roh=true;this.text='';await this.reset(false)}
  async warte(re,ms){const t=Date.now();for(;;){const m=re.exec(this.text);if(m)return m;if(this.weg)throw Error('Die USB-Verbindung zum ESP32 wurde unterbrochen.');if(Date.now()-t>ms)return null;await sleep(30)}}
}
const espUsb=async(port,ev)=>{ // USB-Anschluss über die native App
  await Host.call('open',{port,baud:115200,bits:8,parity:'N',stop:1,flow:'none'});
  Host.on.data=b=>ev.daten([...atob(b)].map(c=>c.charCodeAt(0)));Host.on.lost=()=>ev.weg();
  return{write:b=>Host.call('write',{data:btoa(String.fromCharCode(...b))}),signal:(dtr,rts)=>Host.call('signal',{dtr,rts}),baud:n=>Host.call('baud',{baud:n}),close:()=>Host.call('close').catch(()=>{})}};
const ipOk=s=>/^(\d{1,3})(\.\d{1,3}){3}$/.test(s)&&s.split('.').every(v=>+v<256),hostOk=s=>ipOk(s)||/[a-z]/i.test(s)&&/^[a-z0-9]([a-z0-9.-]*[a-z0-9])?$/i.test(s);
const esp={port:'',ssid:'',pass:'',fest:false,ip:'',gw:'',maske:'255.255.255.0',lauf:false,p:null,text:'',art:''}; // bewusst nicht gespeichert: enthält das WLAN-Passwort
const hexU=s=>[...new TextEncoder().encode(s)].map(b=>b.toString(16).padStart(2,'0')).join('')||'-';
function espStand(text,art='',p){esp.text=text;esp.art=art;if(p!==undefined)esp.p=p;const e=$('#espst');if(!e)return;e.className='hint'+(art?' '+art:'');e.textContent=text;const b=$('#espp');b.hidden=esp.p===null;b.value=(esp.p||0)*100}
function espPruef(wlan){if(!Host)return'Das Aufspielen geht nur in der App für Mac oder Windows, nicht im Browser.';if(mach||run)return'Bitte zuerst die Verbindung zur Maschine trennen.';if(!esp.port)return'Bitte den USB-Anschluss des ESP32 wählen.';
  if(wlan){const n=new TextEncoder().encode(esp.ssid).length,q=new TextEncoder().encode(esp.pass).length;if(!n||n>32)return'Bitte den Namen des WLANs eingeben (höchstens 32 Zeichen).';if(q&&(q<8||q>63))return'Das WLAN-Passwort muss 8 bis 63 Zeichen haben.';if(esp.fest&&![esp.ip,esp.gw,esp.maske].every(ipOk))return'Feste IP-Adresse, Router und Netzmaske bitte vollständig eingeben, zum Beispiel 192.168.1.50.'}}
async function espLauf(flash){if(esp.lauf)return;const wlan=!flash||!!esp.ssid,f=espPruef(wlan);if(f)return toast(f,true);
  if(flash&&!await ask(`Die Bridge-Software ${ESPFW.v} auf den ESP32 an «${esp.port.replace('/dev/cu.','')}» schreiben? Was bisher darauf ist, wird ersetzt. An diesem Anschluss darf nicht die Maschine hängen.`,'Aufspielen'))return;
  if(esp.lauf||mach)return;esp.lauf=true;esp.p=null;let io;const R=new EspRom({write:b=>io.write(b),signal:(a,b)=>io.signal(a,b),baud:n=>io.baud(n)},t=>espStand(t));rConn();rMa();
  const auf=async()=>{R.weg=false;io=await espUsb(esp.port,{daten:b=>R.daten(b),weg:()=>R.weg=true})};
  try{await auf();
    if(flash){const fort=p=>espStand(esp.text,'',p);try{await R.schreiben(ESPFW.teile,true,fort)}catch(e){if(e.ende||R.weg)throw e;espStand('Zweiter Versuch mit kleinerem Tempo …','',0);await io.close();await auf();await R.schreiben(ESPFW.teile,false,fort)}}
    espStand('Der ESP32 startet …','',null);await R.starten();
    if(!await R.warte(/ZPN VERSION (\S+)/,8000))throw Error(flash?'Die Software ist geschrieben, der ESP32 meldet sich aber nicht. Bitte die Taste «EN» am ESP32 drücken und «Nur WLAN-Daten übertragen» wählen.':'Auf diesem ESP32 läuft die Bridge-Software nicht. Bitte zuerst aufspielen.');
    if(!wlan){const m=await R.warte(/ZPN (IP (\d+\.\d+\.\d+\.\d+)|OHNE-WLAN)/,15000);if(m&&m[2])espFertig(m[2]);else espStand('Die Software ist aufgespielt. Jetzt noch WLAN-Namen und Passwort eingeben und «Nur WLAN-Daten übertragen» wählen.','ok');return}
    await sleep(200);R.text='';espStand('WLAN-Daten werden übertragen …');const zeile=`WLAN ${hexU(esp.ssid)} ${hexU(esp.pass)} ${esp.fest?`${esp.ip} ${esp.gw} ${esp.maske}`:'- - -'}\n`;await io.write([...zeile].map(c=>c.charCodeAt(0)));
    if(!await R.warte(/ZPN GESPEICHERT/,4000))throw Error('Der ESP32 hat die WLAN-Daten nicht bestätigt.');R.text='';espStand('Der ESP32 meldet sich im WLAN an …');
    let m=null;for(let i=0;i<10&&!m;i++){m=await R.warte(/ZPN IP (\d+\.\d+\.\d+\.\d+)/,3000);if(!m)await io.write([...'INFO\n'].map(c=>c.charCodeAt(0)))}
    if(m)espFertig(m[1]);else{const g=+(/[\s\S]*ZPN SUCHT (\d+)/.exec(R.text)||[])[1];throw Error(g===201?`Der ESP32 findet das WLAN «${esp.ssid}» nicht. Name prüfen. Der ESP32 kann nur 2.4 GHz, kein 5 GHz.`:[2,15,202,204].includes(g)?'Die Anmeldung im WLAN ist fehlgeschlagen. Bitte das Passwort prüfen.':'Der ESP32 kommt nicht ins WLAN. Name, Passwort und Empfang prüfen (nur 2.4 GHz).')}
  }catch(e){espStand(e.message,'err',null);toast(e.message,true)}finally{if(io)await io.close();esp.lauf=false;rConn();if(tab==='ma')rMa()}}
function espFertig(ip){st.machine.ip=ip;save();espStand(`Fertig. Die Bridge ist im WLAN unter ${ip} erreichbar, die Adresse ist oben eingetragen.`,'ok',null);toast(`ESP32-Bridge bereit: ${ip}`)}
function rEsp(){const d=esp.lauf||mach?' disabled':'',I=(l,k,x='')=>`<label><span>${l}</span><input data-esp="${k}" value="${esc(esp[k])}" ${x}${d}></label>`,frei=ports.filter(p=>p!==st.machine.port);if(esp.port&&!ports.includes(esp.port))esp.port='';if(!esp.port){const k=frei.filter(p=>/usbserial|SLAB|wchusb|usbmodem/i.test(p));if(k.length===1)esp.port=k[0]}
  return`<section style="margin-top:16px" id="espbox"><h2>ESP32-Bridge einrichten</h2><div class="g2"><div><p class="hint" style="margin:0 0 10px">ESP32 DevKit mit einem USB-Datenkabel an diesen Computer anschliessen. Das Aufspielen dauert rund eine Minute.</p><div class="g">
<label><span>USB-Anschluss des ESP32</span><select data-esp="port"${d}>${opts(ports.map(p=>[p,p.replace('/dev/cu.','')]),esp.port,ports.length?'Anschluss wählen …':'kein Anschluss gefunden')}</select></label>
${I('Name des WLANs (2.4 GHz)','ssid','maxlength="32" autocomplete="off" spellcheck="false"')}${I('WLAN-Passwort','pass','type="password" maxlength="63" autocomplete="off"')}
<label class="c"><input type="checkbox" data-esp="fest"${esp.fest?' checked':''}${d}><span>Feste IP-Adresse</span></label>${esp.fest?I('IP-Adresse der Bridge','ip','placeholder="192.168.1.50"')+I('Router (Gateway)','gw','placeholder="192.168.1.1"')+I('Netzmaske','maske'):''}</div>
<p class="hint">${esp.fest?'Die feste Adresse darf im Netz nicht schon vergeben sein.':'Die Adresse vergibt der Router. Damit sie gleich bleibt, dort reservieren oder eine feste IP-Adresse wählen.'} Das Passwort wird nur auf dem ESP32 gespeichert, nicht in dieser App.</p>
<div class="row" style="margin-top:12px"><button class="go" data-a="espflash"${d||(Host?'':' disabled')}>Software aufspielen</button><button data-a="espwlan"${d||(Host?'':' disabled')}>Nur WLAN-Daten übertragen</button><button data-a="ports"${d||(Host?'':' disabled')}>Anschlüsse neu suchen</button></div>
<progress id="espp" max="100" value="${(esp.p||0)*100}"${esp.p===null?' hidden':''} aria-label="Fortschritt beim Aufspielen"></progress><p id="espst" class="hint ${esp.art}" role="status">${esc(esp.text||(Host?'':'Das Aufspielen geht nur in der App für Mac oder Windows, nicht im Browser.'))}</p></div>
<div><div id="espbild">${$('#tbild').innerHTML}</div><div class="row" style="margin-top:8px"><button data-a="espbild">Bild gross anzeigen</button></div></div></div>
<p class="hint"><b>Wichtig:</b> Den ESP32 nie direkt an die RS232-Buchse anschliessen. Dort liegen bis zu ±12 V an, der ESP32 verträgt 3.3 V. Dazwischen gehört ein Pegelwandler MAX3232 mit allen vier Kanälen. Kabel nur bei ausgeschalteter Maschine anschliessen.</p></section>`}
const EA={espflash:()=>espLauf(true),espwlan:()=>espLauf(false),espbild(){const D=$('#dlg');D.className='bild';D.innerHTML=`${$('#tbild').innerHTML}<div class="row" style="justify-content:flex-end;margin-top:12px"><button class="go" id="io">Schliessen</button></div>`;$('#io').onclick=()=>D.close();D.addEventListener('close',()=>{D.className=''},{once:true});D.showModal()}};
addEventListener('input',e=>{const k=e.target.dataset?.esp;if(!k)return;esp[k]=k==='fest'?e.target.checked:k==='pass'||k==='ssid'?e.target.value:e.target.value.trim();if(k==='fest')rMa()});
