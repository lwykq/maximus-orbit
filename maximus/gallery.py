"""Ready-made widgets, so you get something nice without asking him and without paying for it.

They are ordinary widgets: they run in the same locked frame, can be moved, hidden and undone, and he can change them for you.
"""

from __future__ import annotations

CLOCK = """<style>
svg{width:100vw;height:100vh;display:block;filter:drop-shadow(0 2px 6px #000a)}
text{fill:#fff;font:700 27px var(--font);text-anchor:middle;font-variant-numeric:tabular-nums}
.d{font:500 9.5px var(--font);fill:#ffffffb0}
</style>
<svg viewBox="-100 -100 200 200"><defs>
<radialGradient id="n"><stop offset="0" stop-color="#000" stop-opacity=".88"/><stop offset=".72" stop-color="#000" stop-opacity=".62"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
<radialGradient id="s"><stop offset="0" stop-color="#fff"/><stop offset=".26" stop-color="#fff"/><stop offset=".42" stop-color="var(--accent)" stop-opacity=".75"/><stop offset="1" stop-color="var(--accent)" stop-opacity="0"/></radialGradient>
<radialGradient id="e"><stop offset="0" stop-color="#fff"/><stop offset=".26" stop-color="#fff"/><stop offset=".42" stop-color="#5b95ff" stop-opacity=".75"/><stop offset="1" stop-color="#5b95ff" stop-opacity="0"/></radialGradient>
<radialGradient id="m"><stop offset="0" stop-color="#fff"/><stop offset=".26" stop-color="#fff"/><stop offset=".42" stop-color="#c9ccd3" stop-opacity=".75"/><stop offset="1" stop-color="#c9ccd3" stop-opacity="0"/></radialGradient></defs>
<circle r="99" fill="url(#n)"/><g fill="none" stroke="#fff" stroke-opacity=".17"><circle r="50"/><circle r="68"/><circle r="85"/></g>
<g id="arcs" fill="none" stroke-width="2" stroke-linecap="round"><path id="ah" stroke="var(--accent)"/><path id="am" stroke="#5b95ff"/></g>
<circle id="h" r="11" fill="url(#s)"/><circle id="i" r="9.5" fill="url(#e)"/><circle id="c" r="7" fill="url(#m)"/>
<text id="t" y="6"></text><text id="d" class="d" y="21"></text></svg>
<script>
const $=i=>document.getElementById(i),put=(el,r,f)=>{const a=f*Math.PI*2;el.setAttribute('cx',Math.sin(a)*r);el.setAttribute('cy',-Math.cos(a)*r)};
const arc=(el,r,f)=>{const a=Math.max(.001,Math.min(.999,f))*Math.PI*2;el.setAttribute('d',`M0 ${-r}A${r} ${r} 0 ${f>.5?1:0} 1 ${Math.sin(a)*r} ${-Math.cos(a)*r}`)};
function tick(){const n=new Date(),s=n.getSeconds()+n.getMilliseconds()/1000,m=n.getMinutes()+s/60,h=n.getHours()%12+m/60;
put($('h'),50,h/12);put($('i'),68,m/60);put($('c'),85,s/60);arc($('ah'),50,h/12);arc($('am'),68,m/60);
$('t').textContent=n.toLocaleTimeString([],{hour:'2-digit',minute:'2-digit',hour12:false});$('d').textContent=n.toLocaleDateString([],{weekday:'short',day:'numeric',month:'short'})}
tick();setInterval(tick,250);
</script>"""

RINGS = """<style>
#w{position:fixed;inset:0;border-radius:20px;background:rgb(10 10 12/.84);border:1px solid #ffffff1f;display:flex;align-items:center;gap:14px;padding:12px 16px;box-sizing:border-box}
svg{height:100%;aspect-ratio:1;flex:none;overflow:visible}ul{margin:0;padding:0;list-style:none;font:600 12px/1.75 var(--font);flex:1}
li{display:flex;gap:8px;align-items:center}li i{width:8px;height:8px;border-radius:50%}li b{margin-left:auto;font-variant-numeric:tabular-nums}li span{color:#c3c2c0;font-weight:500}
</style>
<div id="w"><svg viewBox="-50 -50 100 100"><defs><radialGradient id="g"><stop offset=".55" stop-color="#000"/><stop offset=".62" stop-color="#fff"/><stop offset=".8" stop-color="var(--accent)" stop-opacity=".8"/><stop offset="1" stop-color="var(--accent)" stop-opacity="0"/></radialGradient></defs>
<circle r="15" fill="url(#g)"/><g id="r"></g></svg><ul id="l"></ul></div>
<script>
const all=[['CPU','var(--accent)',24],['Memory','#5b95ff',34],['Graphics','#2fd0b8',44]],now=[0,0,0],want=[0,0,0];let turn=0,heat='';
document.getElementById('r').innerHTML=all.map(([n,c,r],i)=>`<circle r="${r}" fill="none" stroke="#fff" stroke-opacity=".13" stroke-width="3"/><path id="p${i}" fill="none" stroke="${c}" stroke-width="3" stroke-linecap="round"/><circle id="b${i}" r="3.6" fill="${c}" stroke="#fff" stroke-width=".8"/>`).join('');
document.getElementById('l').innerHTML=all.map(([n,c],i)=>`<li><i style="background:${c}"></i><span>${n}</span><b id="v${i}">-</b></li>`).join('');
maximus.onStats(s=>{want[0]=s.cpu||0;want[1]=s.ram||0;want[2]=s.gpu||0;heat=s.gpu_temp?` ${Math.round(s.gpu_temp)}°`:'';if(s.gpu==null)document.getElementById('v2').parentElement.style.opacity=.35});
setInterval(()=>all.forEach(([n,c,r],i)=>{now[i]+=(want[i]-now[i])*.18;const f=Math.min(.999,Math.max(.002,now[i]/100)),a=f*Math.PI*2,x=Math.sin(a)*r,y=-Math.cos(a)*r;
document.getElementById('p'+i).setAttribute('d',`M0 ${-r}A${r} ${r} 0 ${f>.5?1:0} 1 ${x} ${y}`);const b=document.getElementById('b'+i);b.setAttribute('cx',x);b.setAttribute('cy',y);document.getElementById('v'+i).textContent=Math.round(now[i])+'%'+(i==2?heat:'')}),100);
</script>"""

FOCUS = """<style>
#w{position:fixed;inset:0;display:grid;place-items:center;filter:drop-shadow(0 2px 6px #000a)}svg{width:100vw;height:100vh;position:absolute}
#t{font:700 30px/1 var(--font);font-variant-numeric:tabular-nums;color:#fff;position:relative;top:-7px}
#k{position:absolute;bottom:25%;display:flex;gap:6px}button{font:600 11px var(--font);color:#fff;background:#ffffff1f;border:0;border-radius:99px;padding:4px 10px;cursor:pointer}button:hover{background:var(--accent);color:#1b0d02}
</style>
<div id="w"><svg viewBox="-100 -100 200 200"><defs><radialGradient id="n"><stop offset="0" stop-color="#000" stop-opacity=".9"/><stop offset=".75" stop-color="#000" stop-opacity=".66"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
<radialGradient id="m"><stop offset="0" stop-color="#fff"/><stop offset=".26" stop-color="#fff"/><stop offset=".42" stop-color="#c9ccd3" stop-opacity=".75"/><stop offset="1" stop-color="#c9ccd3" stop-opacity="0"/></radialGradient></defs>
<circle r="99" fill="url(#n)"/><circle r="80" fill="none" stroke="#fff" stroke-opacity=".2" stroke-dasharray="2 6"/><path id="a" fill="none" stroke="var(--accent)" stroke-width="3" stroke-linecap="round"/><circle id="o" r="8" fill="url(#m)"/></svg>
<div id="t"></div><div id="k"><button id="g"></button><button id="x">25 min</button></div></div>
<script>
const s=Object.assign(maximus.state,{len:maximus.state.len||25,end:maximus.state.end||0,left:maximus.state.left||0}),$=i=>document.getElementById(i),full=()=>s.len*60000;let rung=!s.end||s.end<Date.now();
const left=()=>s.end?Math.max(0,s.end-Date.now()):s.left||full();
function ding(){try{const a=new AudioContext();[523,659,784].forEach((f,i)=>{const o=a.createOscillator(),g=a.createGain();o.frequency.value=f;o.connect(g);g.connect(a.destination);const t=a.currentTime+i*.22;g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.12,t+.03);g.gain.exponentialRampToValueAtTime(.0001,t+.9);o.start(t);o.stop(t+1)})}catch(e){}}
function draw(){const l=left(),f=1-l/full(),a=f*Math.PI*2,sec=Math.ceil(l/1000);if(s.end&&!l){if(!rung){rung=true;ding()}s.end=0;s.left=0;maximus.save();}
$('t').textContent=Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0');$('g').textContent=s.end?'Pause':'Start';$('x').textContent=s.len+' min';
$('o').setAttribute('cx',Math.sin(a)*80);$('o').setAttribute('cy',-Math.cos(a)*80);$('a').setAttribute('d',f>.002?`M0 -80A80 80 0 ${f>.5?1:0} 1 ${Math.sin(a)*80} ${-Math.cos(a)*80}`:'')}
$('g').onclick=()=>{if(s.end){s.left=left();s.end=0}else{s.end=Date.now()+left();s.left=0;rung=false}maximus.save();draw()};
$('x').onclick=()=>{const all=[5,10,15,25,45,60];s.len=all[(all.indexOf(s.len)+1)%all.length];s.end=0;s.left=0;maximus.save();draw()};
draw();setInterval(draw,250);
</script>"""

CROSSHAIR = """<style>svg{width:100vw;height:100vh;display:block}</style>
<svg viewBox="-30 -30 60 60" fill="none" stroke-linecap="round"><g stroke="#000" stroke-opacity=".55" stroke-width="4"><circle r="12"/><path d="M0-20V-15M0 20V15M-20 0H-15M20 0H15"/></g>
<g stroke="var(--accent)" stroke-width="2"><circle r="12"/><path d="M0-20V-15M0 20V15M-20 0H-15M20 0H15"/></g><circle r="1.8" fill="#fff" stroke="#000" stroke-width=".6"/></svg>"""

READY = {
    "clock": dict(name="Orbit clock", html=CLOCK, width=200, height=200, about="Hours, minutes and seconds go round as points of light"),
    "rings": dict(name="PC rings", html=RINGS, width=290, height=120, about="Processor, memory and graphics card, live"),
    "focus": dict(name="Focus moon", html=FOCUS, width=190, height=190, about="A timer. The moon goes round once and then it rings"),
    "crosshair": dict(name="Crosshair", html=CROSSHAIR, width=60, height=60, click_through=True, about="For games without one. Your clicks go through it"),
}
