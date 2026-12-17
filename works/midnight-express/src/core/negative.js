// A second exposure. The signals run on the receiver's clock while world time stands still.
export function createNegative({audio, interactions, canvas, hint, reducedMotion}) {
  const plate = document.querySelector('#signal');
  const readout = plate.querySelector('output');
  const lights = [...plate.querySelectorAll('button[data-note]')];
  const shutter = plate.querySelector('#expose');
  const print = document.querySelector('#contact-print');
  const save = document.querySelector('#save-print');
  const order = [2,0,1];
  let step=0, age=0, beat=-1, armed=false, expose=false, done=false;
  function message(s){ if(readout.textContent!==s) readout.textContent=s; }
  function restart(){
    step=age=0; beat=-1; armed=expose=false;
    lights.forEach(b=>{b.className=''; b.hidden=false});
    shutter.hidden=true;
    message('听三声短讯，按亮起的顺序点窗灯');
  }
  lights.forEach((b,i)=>b.onclick=()=>{
    if (armed) return;
    audio.playSignal(i);
    if(i!==order[step]){
      restart();
      message('信号中断　·　再看一次闪灯顺序');
      return;
    }
    b.classList.add('fixed');
    step++;
    message('已接通　'+'◆ '.repeat(step)+'◇ '.repeat(3-step));
    if(step===3){
      armed=true;
      lights.forEach(l=>l.hidden=true);
      audio.playHeartbeat();
      message('玻璃里还有一个人。别转身。');
      shutter.hidden=false;
    }
  });
  shutter.onclick=()=>{ if(armed) expose=true };
  function develop(){
    const w=canvas.width,h=canvas.height;
    const margin=Math.round(Math.min(w,h)*.04);
    print.width=w+margin*2;print.height=h+margin*4;
    const g=print.getContext('2d');
    g.fillStyle='#deceb0';g.fillRect(0,0,print.width,print.height);
    g.filter='grayscale(1) sepia(.28) contrast(1.14)';
    g.drawImage(canvas,margin,margin);
    g.filter='none';
    g.fillStyle='#2e251d';g.font='bold '+Math.round(margin*.55)+'px Georgia';
    g.fillText('Nº  07     /     MIDNIGHT EXPRESS',margin,h+margin*2.55);
    g.fillStyle='#862f27';g.textAlign='right';
    g.fillText('00:00   ·   1936',w+margin,h+margin*2.55);
    save.href=print.toDataURL('image/jpeg',.94);
    done=true; expose=false;
    audio.playCameraShutter();
    interactions.addClue('negative');
    interactions.openDossierDialog();
  }
  return {
    get reflection(){return armed&&!plate.hidden},
    update(dt,visible,ready){
      if(!visible||done){plate.hidden=true;return}
      if(plate.hidden){restart();plate.hidden=false}
      if(armed){
        shutter.disabled=!ready;
        if(expose&&ready) develop();
        return;
      }
      age+=dt;
      const n=Math.floor(age/.85)%6;
      if(n!==beat){
        beat=n;
        lights.forEach((l,i)=>l.classList.toggle('lit',i===order[n]));
        if(n<3) audio.playSignal(order[n]);
        if(reducedMotion && !step) message('按顺序点亮　右 · 左 · 中');
      }
    },
    reset(){done=false;restart();plate.hidden=true;save.removeAttribute('href')}
  };
}
