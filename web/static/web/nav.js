// the top bar stays with the reader and turns solid once the page moves
const bar=document.querySelector('header'),on=()=>bar.classList.toggle('solid',scrollY>30);addEventListener('scroll',on,{passive:true});on();
