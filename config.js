// config.js
const SUPABASE_CONFIG = {
    URL: 'https://txcjohxofwcvrqvsbqfx.supabase.co/rest/v1/',
    ANON_KEY: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InR4Y2pvaHhvZndjdnJxdnNicWZ4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYxMDA5MjYsImV4cCI6MjExMTY3NjkyNn0.q6-RyuYstb7X8Blvr9657k8ZVMoU96h2V6HIYSlMYXs',
    BUCKET_NAME: 'bukti_administrasi'
};

// Inisialisasi Client Supabase
let supabaseClient = null;

function initSupabase() {
    if (
        SUPABASE_CONFIG.URL.includes('https://txcjohxofwcvrqvsbqfx.supabase.co/rest/v1/') ||
        SUPABASE_CONFIG.ANON_KEY.includes('eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InR4Y2pvaHhvZndjdnJxdnNicWZ4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYxMDA5MjYsImV4cCI6MjExMTY3NjkyNn0.q6-RyuYstb7X8Blvr9657k8ZVMoU96h2V6HIYSlMYXs')
    ) {
        console.warn('Kredensial Supabase belum diatur di config.js.');
        return null;
    }
    if (typeof window.supabase !== 'undefined') {
        supabaseClient = window.supabase.createClient(
            SUPABASE_CONFIG.URL,
            SUPABASE_CONFIG.ANON_KEY
        );
        return supabaseClient;
    }
    return null;
}
