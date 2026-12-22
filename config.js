/* The site's settings. Edit the values between quotes.
   With supabase_anon_key empty the site runs on example data (a demo), which is how the preview works. */
window.AUY_CONFIG = {
  /* Supabase dashboard > Project Settings > API: the Project URL and the anon (public) key. NEVER the service key. */
  supabase_url: 'https://tvrmzyxhmktjoymmsusk.supabase.co',
  supabase_anon_key: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InR2cm16eXhobWt0am95bW1zdXNrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTE0NDE3MjQsImV4cCI6MjEwNzAxNzcyNH0.0SOnabohd5QoVDtpYMhwhFt-h53bD8OpKhaWt_jqCeA',
  /* the email_domain line of the server's supabase.txt */
  email_domain: 'players.auyamaland.invalid',

  /* true while a new version of the mod is on its way: the site says so and nothing can be downloaded */
  mod_updating: false,

  /* the players' jar in this folder: what the download button gives (tools/season/publish-update.sh keeps it) */
  mod_file: 'auyamaland-1.1.1.jar',

  /* what players type in Minecraft's multiplayer list; shown in the install guide */
  server_address: '',

  /* the season's clock (Venezuela) */
  time_zone: 'America/Caracas',

  /* death notices (push.js, sw.js): the public half of the server's VAPID key pair. Public by design; the private
     half stays with the server that sends the notices. */
  vapid_public_key: 'BHVSh2h9PFSB2iUEzqSurGG7vA9IOFGtAXoyeyfOXLs1MklDxCP9iVSK_TJWpEUr26GuiMetse6BztxutFOJ_aI'
};
/* the same key under its own name */
window.VAPID_PUBLIC_KEY = window.AUY_CONFIG.vapid_public_key;
