/* ===== Stammdaten. Werte und Messertypen aus dem Service-Handbuch PN-Serie. ===== */
const MODELS=[['M-800',800,1300],['M-1200',1200,1300],['M-1600',1600,1300]];
const DEF=()=>({
 machine:{model:'M-1200',w:1200,h:1300,link:'sim',via:'rs232',ip:'',port:'',baud:19200,fmt:'8N1',flow:'hardware',refMode:'machine',refX:0,refY:0,vacOn:true,vacOff:false,vacWait:2,vacWidth:0,park:false,parkX:0,parkY:0,offline:false,innerFirst:true,echo:true,win:3,tol:.02,simSpeed:5,pad:0,padZero:'pad'},
 tools:[
  {id:'huelse',name:'Einsatzhülse mit Messerhalter',mod:'tz',max:4,link:0,note:'Mit optionalem Gleitschuh bis 8 mm'},
  {id:'eot40',name:'EOT-40 Oszillierwerkzeug',mod:'tz',max:0,link:0,note:''},
  {id:'eot3',name:'EOT-3 Oszillierwerkzeug',mod:'tz',max:0,link:0,note:'Leder, Textilien, Wellpappe'},
  {id:'pot40',name:'POT-40 pneumatisch',mod:'tz',max:27,link:0,note:'Anschlagring: Pos. 1 bis 10 mm, Pos. 2 11–23 mm, Pos. 3 16–27 mm (Tz)'},
  {id:'pot40va',name:'POT-40va pneumatisch',mod:'tz',max:14,link:0,note:'Tz-Modul ohne Zwischenring'},
  {id:'ppt40',name:'PPT-40 Passepartout',mod:'tz',max:5,link:0,note:'Messerhalter kurz bis 5 mm, lang bis 2 mm'},
  {id:'drt',name:'DRT Rollmesser',mod:'tz',max:0,link:0,note:'Textilien und dünnes Leder, nur mit Schneidunterlage'},
  {id:'rill',name:'Rillwerkzeug',mod:'tz',max:0,link:0,note:''},
  {id:'c2',name:'C2 Schneidmodul',mod:'c2',max:0,link:0,note:'Tiefe wird an der Gleithülse eingestellt'},
  {id:'r45',name:'R45 Fräsmodul',mod:'router',max:20,link:0,note:'20 mm nur mit 4-mm-Fräser, 3-mm-Fräser 8–10 mm'},
  {id:'stift',name:'Zeichenstift',mod:'pen',max:0,link:0,note:''}],
 blades:[
  {id:'z1',name:'Z1 – dünne Selbstklebefolien',tools:['c2'],max:0},{id:'z2',name:'Z2 – dicke Folien',tools:['c2'],max:0},{id:'z4',name:'Z4 – dünner Karton, dicke Folien',tools:['c2'],max:0},
  {id:'z11',name:'Z11',tools:['huelse'],max:0},
  {id:'z33',name:'Z33 – schräges Messer',tools:['ppt40'],max:0},{id:'z34',name:'Z34 – gerades Messer',tools:['ppt40'],max:0},{id:'z35',name:'Z35 – doppelseitiges Messer',tools:['ppt40'],max:0},
  {id:'z50',name:'Z50 – Zehnsegment ∅ 25 mm',tools:['drt'],max:0},{id:'z51',name:'Z51 – Zehnsegment ∅ 28 mm',tools:['drt'],max:0},
  {id:'f1',name:'Fräser Typ 11–17, einschneidig 3 mm',tools:['r45'],max:10,dia:3},{id:'f2',name:'Fräser Typ 21–28, zweischneidig 3 mm',tools:['r45'],max:10,dia:3},{id:'f3',name:'Fräser Typ 31–35, dreischneidig 3 mm',tools:['r45'],max:10,dia:3},{id:'f4',name:'Fräser 4 mm, Schneide 20 mm',tools:['r45'],max:20,dia:4},
  {id:'rad',name:'Rillrad',tools:['rill'],max:0},{id:'kuli',name:'Kugelschreiber',tools:['stift'],max:0},{id:'tusche',name:'Tuschestift',tools:['stift'],max:0}],
 slots:{1:{tool:'huelse',blade:'z11'},2:{tool:'stift',blade:'kuli'},3:{tool:'',blade:''},4:{tool:'',blade:''}},
 profiles:[
  mkProfile({id:'p1',name:'Karton 1 mm, durchschneiden',tool:'huelse',blade:'z11',thick:1,up:3}),
  mkProfile({id:'p2',name:'Halbschnitt 0.3 mm',tool:'huelse',blade:'z11',thick:1,down:-.7,up:3}),
  mkProfile({id:'p3',name:'Zeichnen',tool:'stift',blade:'kuli',speed:300,pw:[0,20,0,20],overlap:0}),
  mkProfile({id:'p4',name:'Folie, Schneidmodul',tool:'c2',blade:'z1',pressure:100}),
  mkProfile({id:'p5',name:'Acrylglas 3 mm fräsen',tool:'r45',blade:'f1',speed:50,thick:3,down:.2,up:5,passes:2,zLift:20,zLower:5,rpm:10000,spin:5})]});
function mkProfile(o){return Object.assign({id:'p'+Date.now().toString(36)+Math.floor(Math.random()*1e4),name:'Neues Profil',tool:'huelse',blade:'z11',tested:false,speed:100,speedUp:400,accDown:1,accUp:2,zero:'base',thick:1,down:0,up:3,zLift:50,zLower:30,passes:1,passMode:'count',step:2,steps:'3; 2; 1',dir:'',finish:false,finZ:.5,finSide:.3,finBack:true,finSpeed:0,usePressure:false,pressure:2000,liftAngle:30,quality:0,overlap:0,pw:[0,20,0,20],rpm:0,spin:3},o)}
const SIDES=[['auto','Automatisch (innen oder aussen)'],['in','Innen (Ausschnitt)'],['out','Aussen (Teil)'],['on','Mittig auf der Linie']];
const COLORS=['#ff7a59','#6fc7ff','#ffd84d','#7ee08a','#f49ad8','#c3a6ff','#5fe0d0','#ffb066','#e6eef0','#b6d94c'];
