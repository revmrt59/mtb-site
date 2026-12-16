import catalog from './catalog.mjs';
import {gunzipSync} from 'node:zlib';
let rows;
const books=new Set();
const normalize=s=>s.toLowerCase().replace(/song of songs/g,'song of solomon').replace(/\b(heb|exo[d]?|rom|gen|matt)\b/g,x=>({heb:'hebrews',exo:'exodus',exod:'exodus',rom:'romans',gen:'genesis',matt:'matthew'})[x]).replace(/[^a-z0-9]+/g,' ').trim();
const stop=new Set('how does what do did can where are was were and any for from the this that those their through when about have with must will would should has not into why who says say which mtb ask using search explore teach teaches teaching explain scripture bible biblical your our you work only show give need mean meaning passage take every off could someone please find tell there another people person now know say much trying today last any make want time required think question'.split(' '));
const rules=[
 [/tongue|spirit baptism|baptis\w* (?:in |of |with )?(?:the )?holy spirit/,/Baptism in the Holy Spirit|10 The Baptism|Spiritual Gifts/],
 [/hebrews (6|10)\b|apostasy|assurance|falling away|los\w* (?:my |eternal )?salvation/,/Security in Christ|Warnings and falling|Hebrews 6 \|/],
 [/sunday|sabbath|weekly rest/,/Sabbath and the Rest/],
 [/song of solomon|bridegroom|bride\b/,/Song of Solomon 8 \||Story of a Bride|Song of Songs as the Heart/],
 [/anoint|holiness|exodus 30\b/,/Holy and Holiness|Wholly His|Exodus 30 \|/],
 [/water baptism|baptism by immersion/,/Water Baptism|Salvation by Grace/],
 [/fear of the lord|fear of god/,/Fear of the Lord/]
];
export function lookup(query,mode='search',kind='',limit=8,offset=0){
  rows??=JSON.parse(gunzipSync(Buffer.from(catalog,'base64')).toString());
  if(!books.size)for(const row of rows)if(row[4])books.add(row[4].toLowerCase());
  const q=normalize(query), terms=[...new Set(q.split(' ').filter(w=>w.length>2&&!stop.has(w)))].slice(0,16);
  const boosts=rules.filter(([r])=>r.test(q)).map(x=>x[1]);
  const ref=query.match(/\b(\d{1,3}):(\d{1,3})(?:[-–](\d{1,3}))?/);
  const requested=[...books].filter(b=>(' '+q+' ').includes(' '+b+' ')).sort((a,b)=>b.length-a.length)[0];
  const target=requested&&q.split(requested+' ')[1]?.match(/^(\d+)\b/)?.[1];
  const strong=terms.find(t=>/^[gh]\d+$/.test(t));
  const scored=[];
  for(let i=0;i<rows.length;i++){
    const [type,title,url,body,book,ch,v]=rows[i];
    const guide=type==='Framework'||type==='Foundation';
    if((kind&&kind!==type)||(mode==='framework'&&!guide))continue;
    const head=title.toLowerCase(), b=book.toLowerCase();
    const specified=b&&requested===b;
    const chapter=specified&&ch&&(' '+q+' ').includes(' '+b+' '+ch+' ');
    const exact=chapter&&v&&ref&&ref[1]===ch&&+v>=+ref[2]&&+v<=+(ref[3]||ref[2]);
    if(strong&&!(new RegExp('\\b'+strong+'\\b')).test(head+' '+body.slice(0,100).toLowerCase()))continue;
    if(target&&!guide&&(!specified||(ch&&ch!==target)))continue;
    let score=exact?110:chapter?48:specified?8:0;
    const relevant=guide&&boosts.some(r=>r.test(title));
    if(relevant)score+=80;
    const context=requested&&head.startsWith(requested+' | book context');
    if(context)score+=60;
    if(target&&guide&&!context&&!relevant&&!head.includes(requested+' '+target))continue;
    if(ref&&chapter&&type==='Key Decisions'&&head.includes(ref[1]+':'+ref[2]))score+=60;
    if(type==='Symbol'&&specified&&target){
      const refs=body.slice(0,100);
      if(ref&&refs.includes(target+':'+ref[2]))score+=115;
      else if(refs.includes(target+':'))score+=46;
      else if(!terms.some(t=>!b.includes(t)&&head.includes(t)))continue;
    }
    const text=body.toLowerCase();
    if(type==='Word study'&&!strong&&boosts.length&&!terms.some(t=>boosts.some(r=>r.test(title))||(['spirit','tongues','anointing','sabbath','bride','holiness','oil','baptism','salvation','faith','grace'].includes(t)&&head.includes(t))))continue;
    for(const t of terms){
      if(head.includes(t))score+=t===b?1:9;
      if(text.includes(t))score+=Math.min(5,t.length-1);
    }
    if(type==='Word study'&&terms.some(t=>/^[gh]\d+$/.test(t)&&head.includes(t)))score+=130;
    if(score>=Math.min(6,Math.max(2,terms.length*2))||chapter)scored.push([score,i]);
  }
  scored.sort((a,b)=>b[0]-a[0]);
  const seen=new Set(),hits=[];
  for(const [,i] of scored){
    const [resource,title,url,text]=rows[i];
    const key=title+' '+url+(kind?' '+i:'');
    if(seen.has(key))continue;
    seen.add(key);
    if(seen.size<=offset)continue;
    hits.push({id:i+1,kind:resource,title,url,text});
    if(hits.length===limit)break;
  }
  return hits;
}
const defs=[
 ['search_mtb_library','Search MTB by passage, subject or Strong’s number. Returns matching sections with source IDs.'],
 ['get_mtb_framework','Find MTB convictions, open questions and interpretation guidance relevant to a topic or passage.'],
 ['get_mtb_sources','Read exact indexed sections by IDs returned by search or framework lookup.']
];
export const tools=defs.map(([name,description],i)=>({
 name,description:description+' Send only impersonal study terms or IDs. Never send personal details.',
 inputSchema:{type:'object',additionalProperties:false,properties:i===2?{ids:{type:'array',items:{type:'integer',minimum:1},minItems:1,maxItems:8,uniqueItems:true}}:
 {query:{type:'string',minLength:2,maxLength:180},offset:{type:'integer',minimum:0,maximum:500},...(i===0?{kind:{type:'string',enum:['Framework','Foundation','Symbol','Word study','Key Decisions','FAQ','OVERVIEW','Overview','Explanation','Study','Hearing','Reflections','Outline','OUTLINE','Culture','Orientation']}}:{})},required:[i===2?'ids':'query']},
 annotations:{readOnlyHint:true,destructiveHint:false,idempotentHint:true,openWorldHint:false},_meta:{securitySchemes:[{type:'noauth'}]}
}));
export function call(def,a){
 const bad=()=>({isError:true,content:[{type:'text',text:'Use valid study terms, filters or section IDs from the latest lookup.'}]});
 if(!a||typeof a!=='object'||Object.keys(a).some(k=>!Object.hasOwn(def.inputSchema.properties,k)))return bad();
 let results;
 if(def===tools[2]){
   rows??=JSON.parse(gunzipSync(Buffer.from(catalog,'base64')).toString());
   if(!Array.isArray(a.ids)||!a.ids.length||a.ids.length>8||new Set(a.ids).size!==a.ids.length||a.ids.some(id=>!Number.isInteger(id)||id<1||id>rows.length))return bad();
   results=a.ids.map(id=>{const [kind,title,url,text]=rows[id-1];return {id,kind,title,url,text}});
 }else{
   if(typeof a.query!=='string'||a.query.trim().length<2||a.query.length>180||('kind' in a&&!def.inputSchema.properties.kind.enum.includes(a.kind))||('offset' in a&&(!Number.isInteger(a.offset)||a.offset<0||a.offset>500)))return bad();
   results=lookup(a.query,def===tools[1]?'framework':'search',a.kind,8,a.offset);
 }
 return {structuredContent:{results},content:[{type:'text',text:JSON.stringify({results})}]};
}
