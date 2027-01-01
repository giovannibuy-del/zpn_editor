// Das Fenster ist minimiert: Zeitgeber müssen trotzdem ungebremst laufen, sonst stockt ein Auftrag.
const z=ms=>new Promise(r=>setTimeout(r,ms)),fehler=[];let t=Date.now();while(document.visibilityState!=='hidden'&&Date.now()-t<5000)await z(50);
if(document.visibilityState!=='hidden')fehler.push('Fenster nicht minimiert');
let n=0,max=0;t=Date.now();while(Date.now()-t<12000){const a=Date.now();await z(20);max=Math.max(max,Date.now()-a);n++}
if(n<120||max>900)fehler.push('gebremst: '+n+' Durchläufe, längste Pause '+max+' ms');
return JSON.stringify({fehler,n,max});
