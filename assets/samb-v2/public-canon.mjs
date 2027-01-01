import {createPublicCanonClient} from './sam-b-supabase-adapter.mjs';
import {config} from './backend-config.mjs';
const client=createPublicCanonClient(globalThis.supabase.createClient,config);
export const loadPublished=()=>client.loadPublished();