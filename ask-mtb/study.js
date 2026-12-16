const el=id=>document.getElementById(id);
const form=el('study'),out=el('output'),message=el('status'),go=el('go');
function add(parent,tag,text){
 const n=document.createElement(tag);n.textContent=text;parent.append(n);return n;
}
let generation=0;
function reset(){
 generation++;go.disabled=false;out.replaceChildren();message.textContent='';
 const explore=form.elements.mode.value==='explore';
 el('filter').hidden=explore;
 go.textContent=explore?'Explore with MTB':'Search MTB';
 el('note').textContent=(explore?'Explore may send your question and selected sources to OpenAI. If on-site answers are unavailable, you can copy a study prompt into ChatGPT.':'Search sends your terms to MTB and returns matching excerpts.')+' Leave out names and private details.';
}
form.oninput=reset;reset();
form.onsubmit=e=>{e.preventDefault();loadPage(0)};
async function loadPage(offset){
 reset();const version=generation;
 const query=el('question').value.trim(),mode=form.elements.mode.value;
 if(query.length<2){message.textContent='Enter a topic or Bible reference.';return}
 go.disabled=true;message.textContent='Looking up MTB sources…';
 try{
  const response=await fetch('/ask-study',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({query,mode,kind:mode==='search'?el('kind').value:'',offset})});
  if(!response.ok)throw Error(response.status);
  const {results,answer,prompt}=await response.json();
  if(version!==generation)return;
  if(offset>0)add(out,'button','Previous results').onclick=()=>loadPage(offset-8);
  if(!results.length){message.textContent='No matching sources found. Try a book and chapter, a shorter topic or a Strong’s number.';return}
  message.textContent=answer?'Explore with MTB':prompt?'Continue your study in ChatGPT':'Matching MTB sources';
  if(answer){add(out,'div',answer).className='answer';add(out,'small','AI-generated answer. Check the Scripture and sources below.')}
  if(prompt){
   add(out,'p','On-site AI answers are unavailable. Copy your question and the selected MTB evidence, then paste them into ChatGPT.');
   const copy=add(out,'button','Copy study prompt');copy.className='primary';
   copy.onclick=async()=>{try{await navigator.clipboard.writeText(prompt);copy.textContent='Copied'}catch{const area=add(out,'textarea',prompt);area.readOnly=true;area.select()}};
   const link=add(out,'a','Open ChatGPT ↗');link.href='https://chatgpt.com/';link.target='_blank';link.rel='noopener noreferrer';link.style.marginLeft='1em';
  }
  if(mode==='explore')add(out,'h2','MTB sources');
  results.forEach((x,i)=>{
   const d=add(out,'details','');d.open=i===0&&!answer;
   add(d,'summary','['+(i+1)+'] '+x.title);add(d,'p',x.text);
   if(x.url){const a=add(d,'a','Read source ↗');a.href=x.url;a.target='_blank';a.rel='noopener noreferrer'}
  });
  if(mode==='search'&&results.length===8&&offset<496)add(out,'button','Next results').onclick=()=>loadPage(offset+8);
 }catch(error){if(version===generation)message.textContent=error.message==='429'?'Please wait a minute before trying again.':'Unable to reach the study library. Please try again.'}
 finally{if(version===generation)go.disabled=false}
};
