// Future production connection for the static LostSols.com frontend.
// Use a pinned, locally bundled @supabase/supabase-js createClient when configured.
// No credentials, backend service-role key, automatic signup or public draft data.
const allowedLinks = new Set(['#featured-record','#chronicle','#world','#characters','#about','#updates']);
export function readPublicConfig(config) {
  const url = new URL(config?.url ?? '');
  if (url.protocol !== 'https:' || !url.hostname.endsWith('.supabase.co') ||
      url.username || url.password || url.search || url.hash || url.pathname !== '/') {
    throw new Error('Use the verified HTTPS Supabase project URL.');
  }
  const key = config?.publishableKey;
  if (typeof key !== 'string' || !key.startsWith('sb_publishable_')) {
    throw new Error('A Supabase publishable key is required; never a secret/service-role key.');
  }
  return {url:url.origin,key};
}
function dataOrThrow(result){
  if(result.error) throw new Error(result.error.message || 'Request failed.');
  return result.data;
}
export function validateRecord(input){
  const id=String(input.id??'').trim(), title=String(input.title??'').trim(),
    answer=String(input.answer??'').trim();
  const triggers=Array.isArray(input.triggers)?input.triggers.map(t=>String(t).trim()):[];
  const link=input.link||null, linkLabel=input.linkLabel?String(input.linkLabel).trim():null;
  if(!/^[a-z0-9][a-z0-9-]{0,79}$/.test(id))throw new Error('Use a stable lower-case topic ID.');
  if(!title||title.length>120||!answer||answer.length>1800)throw new Error('Enter a topic title and a concise approved-answer draft.');
  if(!triggers.length||triggers.length>20||triggers.some(t=>!t||t.length>120||!/[\p{L}\p{N}]/u.test(t)||/[\x00-\x1f\x7f]/.test(t))||
      new Set(triggers.map(t=>t.toLowerCase())).size!==triggers.length)throw new Error('Add 1–20 unique, nonempty trigger words or phrases.');
  if(!link||!allowedLinks.has(link)||!linkLabel||linkLabel.length>100)throw new Error('Choose a verified Lost Sols section and readable link label.');
  return {id,title,triggers,answer,link,link_label:linkLabel};
}
const asRecord=r=>({id:r.id,title:r.title,triggers:r.triggers,answer:r.answer,link:r.link,linkLabel:r.link_label});
const publishedFields='id,title,triggers,answer,link,link_label,published_at';

export function createPublicCanonClient(createClient, config){
  const {url,key}=readPublicConfig(config);
  const client=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
  return {async loadPublished(){
    const rows=dataOrThrow(await client.from('sam_b_lore_published').select(publishedFields).order('id'));
    return {version:1,records:rows.map(asRecord)};
  }};
}
export function createOwnerLoreClient(createClient, config, storage=globalThis.sessionStorage){
  const {url,key}=readPublicConfig(config);
  // Admin session confined to this browser tab. Never persist owner password.
  const client=createClient(url,key,{auth:{flowType:'pkce',persistSession:true,storage,storageKey:'lost-sols-sam-b-owner',autoRefreshToken:true,detectSessionInUrl:false}});
  async function requireOwner(){
    // Server-validated user identity rather than trusting UI or a locally decoded token.
    const user=dataOrThrow(await client.auth.getUser()).user;
    if(!user)throw new Error('Sign in as the owner.');
    const authorized=dataOrThrow(await client.rpc('sam_b_is_owner'));
    if(authorized!==true) throw new Error('This signed-in account is not a lore editor.');
    return user;
  }
  return {
    async signIn(email,password){
      dataOrThrow(await client.auth.signInWithPassword({email,password}));
      try{await requireOwner();}catch(err){await client.auth.signOut({scope:'local'});throw err;}
    },
    async signOut(){dataOrThrow(await client.auth.signOut({scope:'local'}));},
    async requireOwner(){return requireOwner()},
    async loadDrafts(){
      await requireOwner();
      return dataOrThrow(await client.from('sam_b_lore_drafts').select('id,title,triggers,answer,link,link_label,updated_at').order('id')).map(asRecord);
    },
    async loadPublished(){
      await requireOwner();
      return dataOrThrow(await client.from('sam_b_lore_published').select(publishedFields).order('id')).map(asRecord);
    },
    async saveDraft(input){
      await requireOwner();
      const row={...validateRecord(input),updated_at:new Date().toISOString()};
      dataOrThrow(await client.from('sam_b_lore_drafts').upsert(row,{onConflict:'id'}));
    },
    async publish(id){
      await requireOwner();
      if(!/^[a-z0-9][a-z0-9-]{0,79}$/.test(id))throw new Error('Invalid topic ID.');
      dataOrThrow(await client.rpc('sam_b_publish',{p_id:id}));
    },
    async unpublish(id){
      await requireOwner();
      if(!/^[a-z0-9][a-z0-9-]{0,79}$/.test(id))throw new Error('Invalid topic ID.');
      dataOrThrow(await client.rpc('sam_b_unpublish',{p_id:id}));
    },
    async deleteDraft(id){
      await requireOwner();
      if(!/^[a-z0-9][a-z0-9-]{0,79}$/.test(id))throw new Error('Invalid topic ID.');
      dataOrThrow(await client.from('sam_b_lore_drafts').delete().eq('id',id));
      // Published records deliberately preserved. Unpublish separately.
    },
  };
}
