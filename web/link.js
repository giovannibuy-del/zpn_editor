/* ===== Verbindung: echte Schnittstelle, simulierte Maschine, Sendesteuerung ===== */
const ESCF='\x1b.[';
class SerialPortLink{
  constructor(M){this.M=M;this.name='Maschine'}
  async open(){
    if(!('serial'in navigator))throw Error('Dieser Browser kann nicht auf die serielle Schnittstelle zugreifen. Bitte Google Chrome oder Microsoft Edge verwenden.');
    this.port=await navigator.serial.requestPort();const f=this.M.fmt;this.soft=this.M.flow==='software';this.hold=false;
    await this.port.open({baudRate:+this.M.baud,dataBits:+f[0],parity:{N:'none',E:'even',O:'odd'}[f[1]],stopBits:+f[2],flowControl:this.soft?'none':'hardware',bufferSize:4096});
    this.w=this.port.writable.getWriter();this.alive=true;this.readLoop();
    this.port.addEventListener('disconnect',()=>this.lost())}
  lost(){if(this.alive){this.alive=false;this.onclose&&this.onclose()}}
  async readLoop(){try{while(this.alive&&this.port.readable){this.r=this.port.readable.getReader();try{for(;;){const{value,done}=await this.r.read();if(done)break;let s='';for(const b of value){const c=b&127;if(this.soft&&c===19)this.hold=true;else if(this.soft&&c===17)this.hold=false;else s+=String.fromCharCode(c)}if(s)this.ondata(s)}}finally{this.r.releaseLock()}if(!this.alive)break}}catch(e){this.lost()}}
  async write(s){const b=new TextEncoder().encode(s),n=this.soft?64:512;for(let i=0;i<b.length;i+=n){while(this.hold&&this.alive)await sleep(20);if(!this.alive)throw Error('Verbindung unterbrochen');await this.w.write(b.slice(i,i+n))}}
  async close(){this.alive=false;try{await this.r.cancel()}catch(e){}try{await Promise.race([this.w.abort(),sleep(500)])}catch(e){}try{this.w.releaseLock()}catch(e){}try{await this.port.close()}catch(e){}}
}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
class SimLink{ // liest das gesendete HP-GL und führt es in Zeitraffer aus
  constructor(M){this.M=M;this.name='Simulation'}
  async open(){this.q=[];this.buf='';this.ref=[0,0];this.refs={1:[0,0],2:[0,0]};this.akt=1;this.rel=false;this.zp={};this.pos=[0,0];this.down=false;this.vd=100;this.vu=400;this.slot=1;this.on=true;this.wait=0;this.trail=[];this.last=performance.now();this.t=setInterval(()=>this.tick(),25)}
  async close(){clearInterval(this.t)}
  async write(s){this.buf+=s;let m;while((m=/^[\s;]*(\x1b\.\[)?([A-Z]{2})([^;]*);/.exec(this.buf))){this.buf=this.buf.slice(m[0].length);const c={k:m[2],a:m[3].trim()?m[3].split(',').map(Number):[]};if(m[1])this.exec(c);else this.q.push(c)}}
  say(s){setTimeout(()=>this.ondata(s+'\r'),5)}
  exec(c){const a=c.a,P=v=>(v<0?'-':'+')+Math.abs(Math.round(v*100));
    if(c.k==='XX'&&a[0]===16)this.say(`ST+${this.on?1:2};`);
    if(c.k==='OI')this.say('SIMULATION');if(c.k==='OP'&&a[0]===35)this.say('411,411');if(c.k==='OP'&&a[0]===6)this.say('SIM ,+0 ,+0');
    if(c.k==='OH')this.say(`+0 ,+0 ,${P(this.M.w)} ,${P(this.M.h)}`);if(c.k==='OR')this.say(`${P(this.ref[0])} ,${P(this.ref[1])}`);
    if(c.k==='OA')this.say(`${P(this.pos[0]+this.ref[0])} ,${P(this.pos[1]+this.ref[1])} ,${this.down?1:0}`);if(c.k==='JB')this.say('JB'+a[0]);
    if(c.k==='RS'){if(!a.length)this.refs={1:[0,0],2:[0,0]};else{this.akt=a[2]||this.akt;this.refs[this.akt]=[a[0]/100,a[1]/100]}this.setRef()}if(c.k==='RC'){this.akt=a[0]||3-this.akt;this.setRef()}if(c.k==='VS'&&a.length){this.vd=a[0]*10;if(a[1])this.vu=a[1]*10}
    if(c.k==='ZP')this.zp[this.slot]=a;if(c.k==='OP'&&a[0]===7)this.say('+'+(this.slot-1));if(c.k==='OP'&&a[0]===12){const z=this.zp[this.slot]||[500,0];this.say(`${P(z[0]/100)}, ${P(z[1]/100)}`)}
    if(c.k==='SP')this.slot=a[0];if(c.k==='SD')this.wait+=a[0]/100;if(c.k==='NR'){this.on=false;this.say('CS_OFL;')}}
  setRef(){const n=this.refs[this.akt];this.pos=[this.pos[0]+this.ref[0]-n[0],this.pos[1]+this.ref[1]-n[1]];this.ref=n}
  tick(){const now=performance.now();let dt=Math.min(1,(now-this.last)/1000)*(+this.M.simSpeed||5);this.last=now;
    while(dt>0&&this.on&&this.q.length){
      if(this.wait>0){const u=Math.min(this.wait,dt);this.wait-=u;dt-=u;if(this.wait>0)break}
      const c=this.q[0];
      if(/^P[UDAR]$/.test(c.k)){if(c.k==='PA')this.rel=false;if(c.k==='PR')this.rel=true;const d=c.k==='PD'||c.k!=='PU'&&this.down;if(d!==this.down){this.down=d;dt-=.1}
        if(c.a.length<2){this.q.shift();continue}
        const to=c.to||(c.to=this.rel?[this.pos[0]+c.a[0]/100,this.pos[1]+c.a[1]/100]:[c.a[0]/100,c.a[1]/100]),l=Math.hypot(to[0]-this.pos[0],to[1]-this.pos[1]),v=d?this.vd:this.vu,step=v*Math.max(0,dt),from=this.pos;
        if(step>=l){this.pos=to;dt-=l/v;c.to=null;c.a.splice(0,2);if(!c.a.length)this.q.shift()}else{this.pos=[from[0]+(to[0]-from[0])*step/l,from[1]+(to[1]-from[1])*step/l];dt=0}
        this.trail.push([from,this.pos,d])}
      else{this.exec(c);this.q.shift()}}
    this.onmove&&this.onmove()}
}
class Machine{ // Protokollschicht
  constructor(link,ev){this.l=link;this.ev=ev;this.rx='';this.waiters=[];this.seq=Math.floor(Date.now()/1000)%50000*100;this.acked=0}
  async open(){this.l.ondata=s=>{this.rx+=s;const p=this.rx.split(/[\r\n;]+/);this.rx=p.pop();for(const x of p)if(x.trim())this.line(x.trim())};this.l.onclose=()=>this.ev.lost();await this.l.open()}
  close(){return this.l.close()}
  line(x){if(!(this.still&&/^ST/.test(x)))this.ev.log('←',x);let m;
    if((m=/^JB\s*\+?(\d+)$/i.exec(x))){if(+m[1]>this.acked)this.acked=+m[1];this.ev.ack&&this.ev.ack();return}
    if(/^CS_/.test(x)){this.ev.state(x);return}
    const i=this.waiters.findIndex(w=>w.re.test(x));if(i>=0)this.waiters.splice(i,1)[0].ok(x)}
  async send(s,quiet){if(!quiet)this.ev.log('→',s.replace(/\x1b/g,'ESC'));await this.l.write(s+'\r\n')}
  query(cmd,re,ms,quiet){const p=(this.kette||Promise.resolve()).then(()=>this.frage(cmd,re,ms,quiet));this.kette=p;return p} // nacheinander, sonst sind gleichförmige Antworten nicht zuzuordnen
  frage(cmd,re,ms=2500,quiet){this.still=quiet;return new Promise(async ok=>{const w={re,ok:x=>{clearTimeout(t);ok(x)}};const t=setTimeout(()=>{const i=this.waiters.indexOf(w);if(i>=0)this.waiters.splice(i,1);ok(null)},ms);this.waiters.push(w);try{await this.send(cmd,quiet)}catch(e){clearTimeout(t);ok(null)}})}
  async status(still){const r=await this.query(ESCF+'XX16,1;',/^ST\+?\d/,2500,still);return r?+r.match(/\d/)[0]:null}
  /* Sendet blockweise. Es sind nie mehr als «win» unquittierte Blöcke im Maschinenpuffer, damit Pause und Stopp rasch wirken. */
  async run(job,opt,cb){this.stop=false;this.paused=false;const base=this.seq,B=job.blocks;let sent=0;this.acked=base;const done=()=>Math.min(sent,this.acked-base);
    const waitFor=async(f)=>{let t=Date.now();while(!f()){if(this.stop||this.dead)return;if(opt.echo&&sent>done()&&Date.now()-t>10000){cb.quiet();t=Date.now()}const d=done();await sleep(20);if(done()!==d){t=Date.now();cb.quiet(false);cb.progress(done(),sent)}}};
    for(let i=0;i<B.length;i++){
      if(opt.echo)await waitFor(()=>sent-done()<opt.win);
      if(this.paused&&!this.stop){cb.paused(true);while(this.paused&&!this.stop&&!this.dead){await sleep(40);cb.progress(opt.echo?done():sent,sent)}cb.paused(false)}
      if(this.stop||this.dead)break;
      this.seq++;await this.send(B[i].cmd+(opt.echo?`JB${this.seq};`:''),B[i].type==='path');sent++;cb.progress(opt.echo?done():sent,sent)}
    if(this.dead)return'lost';
    if(this.stop){this.seq++;await this.send('PU;ZT0;'+(opt.echo?`JB${this.seq};`:''));if(opt.echo){const t=Date.now(),z=this.seq;while(this.acked<z&&Date.now()-t<opt.stopWait&&!this.dead){await sleep(40)}return this.acked>=z?'stopped':'stopping'}return'stopping'}
    if(opt.echo)await waitFor(()=>done()>=sent);
    if(this.dead)return'lost';
    if(this.stop){this.seq++;await this.send('PU;ZT0;');return'stopped'}
    if(opt.offline)await this.send('NR;');return'done'}
}
