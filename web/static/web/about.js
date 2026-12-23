// the picture behind the story follows the step being read
const pics=[...document.querySelectorAll('.ab-pics img')],steps=[...document.querySelectorAll('.ab-steps article')];
const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting)pics.forEach((p,i)=>p.classList.toggle('on',i==steps.indexOf(e.target)))}),{rootMargin:'-49% 0px -49% 0px'});steps.forEach(s=>io.observe(s));
const w=document.querySelector('.wipe'),r=w.querySelector('input'),set=()=>w.style.setProperty('--x',r.value+'%');r.oninput=set;set();
