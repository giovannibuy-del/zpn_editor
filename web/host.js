/* ===== Brücke zur nativen App (macOS: WKWebView, Windows: WebView2). Im Browser ist Host = null. ===== */
const Host=(()=>{
  const mac=window.webkit?.messageHandlers?.host,win=window.chrome?.webview;if(!mac&&!win)return null;
  addEventListener('contextmenu',e=>{if(!e.target.closest('input'))e.preventDefault()}); // «Neu laden» würde einen laufenden Auftrag abbrechen
  let n=0;const wait=new Map(),on={};
  window.__host={reply(id,ok,v){const w=wait.get(id);if(w){wait.delete(id);ok?w[0](v):w[1](Error(v))}},event(t,v){on[t]&&on[t](v)}};
  return{kind:mac?'mac':'win',on,stored:()=>window.__stored||null,
    call(cmd,args={}){return new Promise((a,b)=>{const id=++n;wait.set(id,[a,b]);(mac||win).postMessage(JSON.stringify({id,cmd,...args}))})}}})();
class NativeLink{ // serielle Schnittstelle über die native App
  constructor(M){this.M=M;this.name='Maschine'}
  async open(){const M=this.M;if(!M.port)throw Error('Bitte zuerst unter Maschineneinstellungen den Anschluss wählen.');
    Host.on.data=b=>this.ondata([...atob(b)].map(c=>String.fromCharCode(c.charCodeAt(0)&127)).join(''));Host.on.lost=()=>{if(this.alive){this.alive=false;this.onclose&&this.onclose()}};
    await Host.call('open',{port:M.port,baud:+M.baud,bits:+M.fmt[0],parity:M.fmt[1],stop:+M.fmt[2],flow:M.flow});this.alive=true}
  async write(s){for(let i=0;i<s.length;i+=512){if(!this.alive)throw Error('Verbindung unterbrochen');await Host.call('write',{data:btoa(s.slice(i,i+512))})}}
  async close(){this.alive=false;await Host.call('close').catch(()=>{})}
}
