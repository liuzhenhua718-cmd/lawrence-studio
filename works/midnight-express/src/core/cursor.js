// The browser moves the reticle. JS controls only hover hints and click feedback.
export class SunburstReticleCursor {
  constructor({ disabled = false } = {}) {
    this.disabled = disabled || !matchMedia('(pointer: fine)').matches ||
      matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (this.disabled) return;
    this.stage = document.getElementById('express-stage');
    this.stage.classList.add('native-aim');
    this.tag = document.createElement('span');
    this.tag.className = 'reticle-tag';
    this.tag.setAttribute('aria-hidden','true');
    document.body.append(this.tag);
    const clear = () => {
      clearTimeout(this.timer);
      this.tag.classList.remove('has-label');
    };
    this.clear = clear;
    const leave = () => {
      clear();
      this.point = null;
      this.setState('default');
    };
    window.addEventListener('blur',leave);
    this.stage.addEventListener('pointerleave',leave);
    this.stage.addEventListener('pointermove',e=>{
      clear();
      this.point = e.buttons ? null : [e.clientX,e.clientY];
      this.showWhenStill();
    });
    this.stage.addEventListener('pointerdown',e=>{
      clear();
      this.point = null;
      if (e.button === 0) this.spawnRipple(e.clientX,e.clientY,this.mode==='action'?'crimson':'brass');
    });
  }

  showWhenStill() {
    if (!this.point || !this.label) return;
    this.timer=setTimeout(()=>{
      const [x,y]=this.point;
      const w=this.tag.offsetWidth;
      this.tag.style.left=Math.max(8, x+32+w<innerWidth-8 ? x+32 : x-32-w)+'px';
      this.tag.style.top=Math.max(6,Math.min(innerHeight-this.tag.offsetHeight-6,y-12))+'px';
      this.tag.classList.add('has-label');
    },260);
  }

  setState(mode,label='') {
    if (this.disabled || (mode===this.mode && this.label===label)) return;
    this.clear();
    this.mode=mode;
    this.label=label;
    this.stage.classList.toggle('aim-focus',mode==='action');
    this.tag.textContent=label;
    this.showWhenStill();
  }

  spawnRipple(x,y,palette='brass') {
    if (this.disabled) return;
    const ring=document.createElement('span');
    ring.className='click-ripple';
    ring.style.left=x+'px';
    ring.style.top=y+'px';
    if (palette==='crimson') ring.style.borderColor='#ba4652';
    document.body.append(ring);
    const animation=ring.animate([
      { transform:'scale(.24)',opacity:.84 },
      { transform:palette==='crimson'?'scale(1.55)':'scale(1)',opacity:0 }
    ],{duration:410,easing:'ease-out'});
    animation.onfinish=animation.oncancel=()=>ring.remove();
  }
}
