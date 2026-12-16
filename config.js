
const SUPABASE_URL = "https://qvwohcsdeuxdpvmickhx.supabase.co";

const SUPABASE_ANON_KEY = "sb_publishable_nCB3eohz3rLdj5z8pn4nvQ_r6Occ4hn";

window.supabaseClient = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_ANON_KEY
);
