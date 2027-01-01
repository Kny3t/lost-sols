// Opt-in, entirely local semantic retrieval. It chooses a published record ID;
// it cannot compose new lore, execute instructions, access drafts, or send prompts.
export const modelSpec=Object.freeze({
  id:'Xenova/all-MiniLM-L6-v2',
  revision:'751bff37182d3f1213fa05d7196b954e230abad9',
  dtype:'q8'
});
const clean=s=>String(s??'').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}\s'-]/gu,' ').replace(/\s+/g,' ').trim().slice(0,350);
const wordBoundary=(s,p)=>(' '+s+' ').includes(' '+p+' ');
function sanitize(records){
  if(!Array.isArray(records)||records.length>500)throw new Error('Published corpus is not available or too large.');
  const seen=new Set();return records.map(r=>{
    if(!/^[a-z0-9][a-z0-9-]{0,79}$/.test(r.id)||seen.has(r.id))throw new Error('Invalid published topic ID.');
    seen.add(r.id);const phrases=[clean(r.title),...(Array.isArray(r.triggers)?r.triggers:[]).map(clean)].filter(Boolean);
    if(phrases.length>21)throw new Error('Too many trigger phrases.');
    return {id:r.id,phrases:[...new Set(phrases)]};
  });
}
// Deterministic explicit trigger wins; if different records have the same
// strongest trigger, refuse to guess. Only approved phrases are searchable.
export function exactTrigger(query,records){
  const s=clean(query);if(!s)return null;
  const hits=sanitize(records).flatMap(r=>r.phrases.filter(p=>wordBoundary(s,p)).map(p=>({id:r.id,n:p.length})));
  if(!hits.length)return null;const n=Math.max(...hits.map(h=>h.n));
  const ids=[...new Set(hits.filter(h=>h.n===n).map(h=>h.id))];
  return ids.length===1?ids[0]:null;
}
const dot=(a,b)=>a.reduce((sum,x,i)=>sum+x*b[i],0);
export async function buildSemanticIndex(extractor,records){
  const topics=sanitize(records);const items=topics.flatMap(t=>t.phrases.map(phrase=>({id:t.id,phrase})));
  if(!items.length||items.length>1500)throw new Error('Semantic corpus unavailable; use exact matching.');
  let vectors=[];
  for(let i=0;i<items.length;i+=16){
    const batch=items.slice(i,i+16).map(x=>x.phrase);
    const output=await extractor(batch,{pooling:'mean',normalize:true});
    vectors.push(...output.tolist());
  }
  return {async match(query,{threshold=.70,margin=.10}={}){
    const s=clean(query);if(s.length<4)return {id:null,reason:'short'};
    const exact=exactTrigger(s,records);if(exact)return {id:exact,method:'trigger'};
    const q=(await extractor([s],{pooling:'mean',normalize:true})).tolist()[0];
    const byId=new Map();
    items.forEach((item,i)=>byId.set(item.id,Math.max(byId.get(item.id)??-1,dot(q,vectors[i]))));
    const ranked=[...byId.entries()].sort((a,b)=>b[1]-a[1]);
    const [best,second]=ranked;
    if(!best||best[1]<threshold||second&&best[1]-second[1]<margin)return {id:null,reason:'low-confidence-or-ambiguous'};
    return {id:best[0],method:'local-semantic'};
  }};
}
// Worker-only loader; no remote inference API. First use downloads pinned model
// weights and tokenizer; caller must obtain visitor opt-in. In production, bundle
// library and verified model assets locally or pin the public immutable revision.
export async function loadLocalExtractor(pipeline,device='wasm',progress_callback){
  return pipeline('feature-extraction',modelSpec.id,{
    revision:modelSpec.revision,dtype:modelSpec.dtype,device,progress_callback
  });
}
