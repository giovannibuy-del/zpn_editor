const R={},warte=async(f,ms=20000)=>{const t=Date.now();while(!f()&&Date.now()-t<ms)await sleep(30);return !!f()};
R.host=Host&&Host.kind;R.gespeichert=!!Host.stored();R.ports=(await Host.call('ports')).length;
Object.assign(st,DEF(),{layers:[],paths:[]});A.demo();st.slots[3]={tool:'r45',blade:'f1'};st.layers[2].tool='r45';st.layers[2].profile='p5';
Object.assign(st.machine,{link:'serial',port,baud:19200,fmt:'8N1',flow:'hardware',vacWait:0});save();render();
await connect();R.verbunden=!!mach;R.anzeige=$('#conn span').innerText;
await startDlg();const soll=Core.build(st,refPt).blocks.map(b=>b.cmd).join('');$('#ready').click();$('#io').click();R.gestartet=await warte(()=>run,3000);await warte(()=>run.done>=3);const t=Date.now();A.stop();R.fertig=await warte(()=>!run,20000);R.stoppMs=Date.now()-t;R.ende=jobView;R.verbundenDanach=!!mach;R.meldung=$('#toast').innerText;if(mach)await A.disconnect();R.getrennt=!mach;await sleep(200);return JSON.stringify(R);