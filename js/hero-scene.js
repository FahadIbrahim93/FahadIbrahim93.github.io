/**
 * Hope Theory Labs — responsive interactive particle field.
 * Lightweight Canvas 2D; no external libraries, no WebGL dependency.
 * Pointer/touch interaction, adaptive density, visibility and reduced-motion guards.
 */
(() => {
  const canvas = document.getElementById('hero-canvas');
  const hero = document.querySelector('.hero');
  if (!canvas || !hero) return;
  const ctx = canvas.getContext('2d', { alpha: true, desynchronized: true });
  if (!ctx) return;

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const coarse = window.matchMedia('(pointer: coarse)').matches;
  const state = { pointerX:-9999, pointerY:-9999, px:-9999, py:-9999, active:true, visible:true, time:0 };
  const particles = [];
  let raf=0, last=0, width=0, height=0;
  const palette=[[184,137,47],[215,177,105],[238,224,194],[123,105,155],[238,240,242]];
  const rand=(a,b)=>a+Math.random()*(b-a);

  function resize() {
    const rect=hero.getBoundingClientRect();
    width=Math.max(1,rect.width); height=Math.max(1,rect.height);
    const dpr=Math.min(window.devicePixelRatio||1,coarse?1.35:1.6);
    canvas.width=Math.round(width*dpr); canvas.height=Math.round(height*dpr);
    canvas.style.width=width+'px'; canvas.style.height=height+'px';
    ctx.setTransform(dpr,0,0,dpr,0,0);
    const count=Math.round(Math.min(420,Math.max(190,width*height/(coarse?6200:4700))));
    particles.length=0;
    for(let i=0;i<count;i++){
      particles.push({x:rand(0,width),y:rand(0,height),vx:rand(-.13,.13),vy:rand(-.13,.13),phase:rand(0,Math.PI*2),radius:rand(.55,1.8),alpha:rand(.18,.72),color:palette[Math.floor(Math.random()*palette.length)]});
    }
    draw(0,true);
  }
  function pointer(e){
    const r=hero.getBoundingClientRect();
    state.pointerX=e.clientX-r.left; state.pointerY=e.clientY-r.top;
  }
  hero.addEventListener('pointermove',pointer,{passive:true});
  hero.addEventListener('pointerleave',()=>{state.pointerX=-9999;state.pointerY=-9999;},{passive:true});
  hero.addEventListener('pointerdown',pointer,{passive:true});
  window.addEventListener('resize',resize,{passive:true});
  document.addEventListener('visibilitychange',()=>{state.active=!document.hidden;if(state.active)start();});
  const observer=new IntersectionObserver(entries=>{state.visible=entries[0].isIntersecting;if(state.visible)start();else stop();},{threshold:.01});
  observer.observe(hero);

  function draw(dt,staticFrame=false){
    ctx.clearRect(0,0,width,height);
    const t=state.time, hasPointer=state.pointerX>-1000;
    state.px+=((hasPointer?state.pointerX:width*.5)-state.px)*.055;
    state.py+=((hasPointer?state.pointerY:height*.5)-state.py)*.055;

    // Layered aurora ribbons give the field depth without obscuring the copy.
    ctx.save();ctx.globalCompositeOperation='screen';
    for(let layer=0;layer<4;layer++){
      const yBase=height*(.20+layer*.19);
      const grad=ctx.createLinearGradient(0,yBase-150,width,yBase+160);
      grad.addColorStop(0,'rgba(184,137,47,0)');
      grad.addColorStop(.28,layer%2?'rgba(184,137,47,.035)':'rgba(215,177,105,.075)');
      grad.addColorStop(.62,layer===2?'rgba(123,105,155,.045)':'rgba(184,137,47,.018)');
      grad.addColorStop(1,'rgba(184,137,47,0)');
      ctx.fillStyle=grad;ctx.beginPath();ctx.moveTo(0,yBase);
      for(let x=0;x<=width+24;x+=24){
        const wave=Math.sin(x*.004+t*.00022+layer*1.7)*34+Math.sin(x*.009-t*.00016+layer)*15;
        ctx.lineTo(x,yBase+wave);
      }
      ctx.lineTo(width,height);ctx.lineTo(0,height);ctx.closePath();ctx.fill();
    }
    ctx.restore();

    const gx=state.px< -1000?width*.5:state.px, gy=state.py< -1000?height*.5:state.py;
    const glow=ctx.createRadialGradient(gx,gy,0,gx,gy,Math.max(170,Math.min(width,height)*.48));
    glow.addColorStop(0,'rgba(184,137,47,.15)');glow.addColorStop(.35,'rgba(184,137,47,.035)');glow.addColorStop(1,'rgba(184,137,47,0)');
    ctx.fillStyle=glow;ctx.fillRect(0,0,width,height);

    const linkDist=coarse?72:112;
    for(let i=0;i<particles.length;i++){
      const p=particles[i];
      if(!staticFrame){
        p.phase+=dt*.00022;p.vx+=Math.sin(t*.00018+p.phase)*.0018;p.vy+=Math.cos(t*.00016+p.phase)*.0018;
        p.x+=p.vx*(coarse ? 0.75 : 1);p.y+=p.vy*(coarse ? 0.75 : 1);
        if(p.x< -8)p.x=width+8;if(p.x>width+8)p.x= -8;if(p.y< -8)p.y=height+8;if(p.y>height+8)p.y= -8;
        if(hasPointer){const dx=p.x-state.px,dy=p.y-state.py,d2=dx*dx+dy*dy;if(d2<18000&&d2>1){const d=Math.sqrt(d2),force=(1-d/134)*.018;p.x+=dx/d*force*18;p.y+=dy/d*force*18;}}
        p.vx*=.995;p.vy*=.995;
      }
      const [r,g,b]=p.color,twinkle=.72+Math.sin(t*.001+p.phase)*.22;
      ctx.beginPath();ctx.fillStyle='rgba('+r+','+g+','+b+','+(p.alpha*twinkle)+')';
      ctx.arc(p.x,p.y,p.radius*(hasPointer?1.22:1),0,Math.PI*2);ctx.fill();
      for(let j=i+1;j<particles.length;j++){
        const q=particles[j],dx=p.x-q.x,dy=p.y-q.y,d2=dx*dx+dy*dy;
        if(d2<linkDist*linkDist){const d=Math.sqrt(d2),a=(1-d/linkDist)*.22;ctx.strokeStyle='rgba(196,158,91,'+a+')';ctx.lineWidth=.55;ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(q.x,q.y);ctx.stroke();}
      }
    }
    for(let k=0;k<7;k++){
      const x=(.12+k*.125)*width+Math.sin(t*.00017+k*2)*24;
      const y=height*(.18+(k%3)*.27)+Math.cos(t*.0002+k)*18;
      const pulse=2.2+(Math.sin(t*.001+k)*.5+.5)*2.4;
      const halo=ctx.createRadialGradient(x,y,0,x,y,18);
      halo.addColorStop(0,'rgba(226,190,120,.35)');halo.addColorStop(1,'rgba(184,137,47,0)');
      ctx.fillStyle=halo;ctx.beginPath();ctx.arc(x,y,18,0,Math.PI*2);ctx.fill();
      ctx.fillStyle='rgba(238,224,194,.75)';ctx.beginPath();ctx.arc(x,y,pulse*.45,0,Math.PI*2);ctx.fill();
    }
  }
  function frame(now){
    if(!state.active||!state.visible){raf=0;return;}
    const dt=Math.min(40,now-last||16);last=now;state.time+=dt;draw(dt);
    if(!reduced)raf=requestAnimationFrame(frame);
  }
  function start(){if(reduced||raf||!state.active||!state.visible)return;last=performance.now();raf=requestAnimationFrame(frame);}
  function stop(){if(raf)cancelAnimationFrame(raf);raf=0;}
  resize();if(reduced)draw(0,true);else start();
  canvas.dataset.scene='ready';
})();
