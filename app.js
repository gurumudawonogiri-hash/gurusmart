// =========================================================================
// 1. KONFIGURASI SUPABASE (WAJIB DIISI URL & ANON KEY PROYEK ANDA)
// =========================================================================
const SUPABASE_URL = 'https://irfhbkknldsnzxnrbish.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImlyZmhia2tubGRzbnp4bnJiaXNoIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYzMjk0ODYsImV4cCI6MjExMTkwNTQ4Nn0.1E_w7jAFP5iBzThoDR1W7O1nlgl8E6jNxJPiA5ff2Qc';

const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// Client kedua tanpa penyimpanan sesi agar KS bisa membuatkan akun Guru/KS Baru tanpa ter-logout
const accountCreatorClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: { persistSession: false, autoRefreshToken: false }
});

// =========================================================================
// 2. STATE APLIKASI & UTILITAS UI
// =========================================================================
let currentUser = null;
let currentTab = 'dashboard';
let selectedMapelKelas = 1;
let monitorKelasFilter = 'ALL';
let currentEditSubmitHandler = null;

function showToast(msg, isError = false) {
  const toast = document.getElementById('toast');
  const msgEl = document.getElementById('toast-msg');
  msgEl.textContent = msg;
  toast.classList.remove('hidden', 'border-emerald-500', 'border-rose-500');
  toast.classList.add(isError ? 'border-rose-500' : 'border-emerald-500');
  setTimeout(() => toast.classList.add('hidden'), 3500);
}

function openEditModal(title, fieldsHtml, onSubmitFn) {
  document.getElementById('edit-modal-title').textContent = title;
  document.getElementById('edit-modal-fields').innerHTML = fieldsHtml;
  currentEditSubmitHandler = onSubmitFn;
  document.getElementById('edit-modal').classList.remove('hidden');
  lucide.createIcons();
}

function closeEditModal() {
  document.getElementById('edit-modal').classList.add('hidden');
  currentEditSubmitHandler = null;
}

document.getElementById('edit-modal-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  if (currentEditSubmitHandler) {
    await currentEditSubmitHandler();
  }
});

// =========================================================================
// 2B. FITUR GANTI KATA SANDI (UNTUK KEPALA SEKOLAH & GURU)
// =========================================================================
function openPasswordModal() {
  document.getElementById('new-password-input').value = '';
  document.getElementById('confirm-password-input').value = '';
  document.getElementById('password-modal').classList.remove('hidden');
  lucide.createIcons();
}

function closePasswordModal() {
  document.getElementById('password-modal').classList.add('hidden');
}

document.getElementById('password-modal-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const newPassword = document.getElementById('new-password-input').value;
  const confirmPassword = document.getElementById('confirm-password-input').value;

  if (newPassword !== confirmPassword) {
    return showToast('Konfirmasi kata sandi tidak cocok!', true);
  }

  const btn = document.getElementById('btn-save-password');
  btn.disabled = true;
  btn.textContent = 'Menyimpan...';

  const { error } = await supabaseClient.auth.updateUser({ password: newPassword });

  btn.disabled = false;
  btn.textContent = 'Perbarui Kata Sandi';

  if (error) {
    return showToast('Gagal mengganti kata sandi: ' + error.message, true);
  }

  closePasswordModal();
  showToast('Kata sandi akun Anda berhasil diperbarui!');
});

// =========================================================================
// 3. AUTENTIKASI: LOGIN & PEMBUATAN AKUN SUPER ADMIN (KEPALA SEKOLAH)
// =========================================================================
function switchAuthTab(tab) {
  const loginForm = document.getElementById('supabase-login-form');
  const regForm = document.getElementById('register-ks-form');
  const btnLogin = document.getElementById('tab-btn-login');
  const btnReg = document.getElementById('tab-btn-register');

  if (tab === 'login') {
    loginForm.classList.remove('hidden');
    regForm.classList.add('hidden');
    btnLogin.className = 'py-3 text-emerald-700 border-b-2 border-emerald-600 bg-white';
    btnReg.className = 'py-3 text-slate-500 hover:text-slate-800';
  } else {
    loginForm.classList.add('hidden');
    regForm.classList.remove('hidden');
    btnReg.className = 'py-3 text-emerald-700 border-b-2 border-emerald-600 bg-white';
    btnLogin.className = 'py-3 text-slate-500 hover:text-slate-800';
  }
}

async function checkInitialSuperAdmin() {
  try {
    const { data, error } = await supabaseClient.rpc('has_super_admin');
    const btnReg = document.getElementById('tab-btn-register');
    const tabsContainer = document.getElementById('auth-tabs');
    if (!error && data === true) {
      btnReg.classList.add('hidden');
      tabsContainer.classList.remove('grid-cols-2');
      tabsContainer.classList.add('grid-cols-1');
    } else {
      btnReg.classList.remove('hidden');
      tabsContainer.classList.remove('grid-cols-1');
      tabsContainer.classList.add('grid-cols-2');
    }
  } catch (err) {
    console.warn('Menunggu konfigurasi Supabase:', err.message);
  }
}
checkInitialSuperAdmin();

document.getElementById('register-ks-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const btn = document.getElementById('btn-reg-ks-submit');
  btn.disabled = true;
  btn.textContent = 'Membuat Akun...';

  const nama = document.getElementById('reg-ks-nama').value.trim();
  const nip = document.getElementById('reg-ks-nip').value.trim();
  const email = document.getElementById('reg-ks-email').value.trim();
  const password = document.getElementById('reg-ks-password').value;

  const { data: exists } = await supabaseClient.rpc('has_super_admin');
  if (exists === true) {
    btn.disabled = false;
    btn.textContent = 'Buat Akun Super Admin';
    return alert('Akun Kepala Sekolah sudah terdaftar. Silakan login menggunakan akun tersebut.');
  }

  const { data: authData, error: authErr } = await supabaseClient.auth.signUp({ email, password });
  if (authErr) {
    btn.disabled = false;
    btn.textContent = 'Buat Akun Super Admin';
    return alert('Gagal mendaftar: ' + authErr.message);
  }

  const userId = authData.user.id;
  const { error: profErr } = await supabaseClient.from('profiles').insert({
    id: userId,
    email: email,
    nama_lengkap: nama,
    role: 'super_admin'
  });

  if (profErr) {
    btn.disabled = false;
    btn.textContent = 'Buat Akun Super Admin';
    return alert('Gagal menyimpan profil KS: ' + profErr.message);
  }

  await supabaseClient.from('kepala_sekolah').insert({
    nama_lengkap: nama,
    nip: nip,
    pangkat_golongan: '-',
    periode_menjabat: '-',
    no_hp: '-'
  });

  showToast('Akun Super Admin Kepala Sekolah berhasil dibuat!');
  await loadUserSession(userId);
});

document.getElementById('supabase-login-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const btn = document.getElementById('btn-login-submit');
  btn.disabled = true;
  btn.textContent = 'Memverifikasi...';

  const email = document.getElementById('login-email').value.trim();
  const password = document.getElementById('login-password').value;

  const { data, error } = await supabaseClient.auth.signInWithPassword({ email, password });
  btn.disabled = false;
  btn.textContent = 'Masuk ke Sistem';

  if (error) return alert('Login gagal: ' + error.message);
  await loadUserSession(data.user.id);
});

async function loadUserSession(userId) {
  const { data: profile, error } = await supabaseClient
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .single();

  if (error || !profile) {
    await supabaseClient.auth.signOut();
    return alert('Akses akun Anda telah dinonaktifkan atau dipindahkan.');
  }

  currentUser = {
    id: profile.id,
    email: profile.email,
    name: profile.nama_lengkap,
    role: profile.role,
    jenis_guru: profile.jenis_guru,
    kelas: profile.kelas_ampu,
    mapel: profile.mapel_ampu,
    agama: profile.agama_ampu
  };

  document.getElementById('login-screen').classList.add('hidden');
  document.getElementById('app-screen').classList.remove('hidden');
  document.getElementById('user-name-display').textContent = currentUser.name;

  let roleLabel = 'Super Admin (Kepala Sekolah)';
  if (currentUser.role === 'guru') {
    if (currentUser.jenis_guru === 'wali_kelas') roleLabel = `Wali Kelas ${currentUser.kelas}`;
    else if (currentUser.jenis_guru === 'mapel_pjok') roleLabel = `Guru Mapel PJOK (Kelas 1–6)`;
    else if (currentUser.jenis_guru === 'mapel_agama') roleLabel = `Guru ${currentUser.mapel} (${currentUser.agama})`;
  }
  document.getElementById('user-role-display').textContent = roleLabel;

  renderSidebar();
  await navigate('dashboard');
}

async function logout() {
  await supabaseClient.auth.signOut();
  currentUser = null;
  document.getElementById('app-screen').classList.add('hidden');
  document.getElementById('login-screen').classList.remove('hidden');
  switchAuthTab('login');
  await checkInitialSuperAdmin();
}

// =========================================================================
// 4. NAVIGASI SIDEBAR & ROUTER
// =========================================================================
function renderSidebar() {
  const menuEl = document.getElementById('sidebar-menu');
  let menus = [];

  if (currentUser.role === 'super_admin') {
    menus = [
      { id: 'dashboard', label: 'Dashboard Sekolah', icon: 'layout-dashboard' },
      { id: 'master_data', label: 'Data Master & Akun Guru', icon: 'database' },
      { id: 'pekerjaan_ks', label: 'Pekerjaan Kepala Sekolah', icon: 'briefcase' },
      { id: 'supervisi_guru', label: 'Supervisi Guru', icon: 'clipboard-check' },
      { id: 'monitoring_guru', label: 'Monitoring Pekerjaan Guru', icon: 'eye' }
    ];
  } else if (currentUser.jenis_guru === 'wali_kelas') {
    menus = [
      { id: 'dashboard', label: `Dashboard Kelas ${currentUser.kelas}`, icon: 'layout-dashboard' },
      { id: 'siswa_kelas', label: `Data Siswa Kelas ${currentUser.kelas}`, icon: 'users' },
      { id: 'presensi_kelas', label: 'Presensi Harian & Rekap', icon: 'calendar-check' },
      { id: 'jurnal_kelas', label: 'Jurnal Mengajar Harian', icon: 'book-open-check' },
      { id: 'perangkat_kelas', label: 'Perangkat Pembelajaran', icon: 'folder-git-2' },
      { id: 'nilai_kelas', label: 'Daftar Nilai Siswa', icon: 'award' }
    ];
  } else {
    menus = [
      { id: 'dashboard', label: `Dashboard ${currentUser.mapel}`, icon: 'layout-dashboard' },
      { id: 'siswa_mapel', label: currentUser.jenis_guru === 'mapel_agama' ? `Siswa (${currentUser.agama})` : 'Daftar Siswa Kelas 1–6', icon: 'users' },
      { id: 'jurnal_mapel', label: 'Jurnal Mengajar Harian', icon: 'book-open-check' },
      { id: 'perangkat_mapel', label: `Perangkat Ajar ${currentUser.mapel}`, icon: 'folder-git-2' },
      { id: 'nilai_mapel', label: `Input Nilai ${currentUser.mapel}`, icon: 'award' }
    ];
  }

  menuEl.innerHTML = menus.map(m => `
    <button onclick="navigate('${m.id}')" id="nav-${m.id}"
      class="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-left transition hover:bg-slate-800 hover:text-white">
      <i data-lucide="${m.icon}" class="w-4 h-4 shrink-0"></i>
      <span class="font-medium">${m.label}</span>
    </button>
  `).join('');
  lucide.createIcons();
}

async function navigate(tabId) {
  currentTab = tabId;
  document.querySelectorAll('#sidebar-menu button').forEach(b => b.classList.remove('tab-active'));
  const activeBtn = document.getElementById(`nav-${tabId}`);
  if (activeBtn) activeBtn.classList.add('tab-active');

  const container = document.getElementById('main-content');
  container.innerHTML = `<div class="p-8 text-center text-xs text-slate-400">Memuat data dari server...</div>`;

  const titles = {
    dashboard: ['Dashboard Utama', 'Ringkasan data sekolah secara real-time'],
    master_data: ['Data Master, Serah Terima KS & Akun Guru', 'Kelola profil Kepala Sekolah, serah terima jabatan, buat akun login Guru, data Siswa, dan Komite'],
    pekerjaan_ks: ['Pekerjaan & Administrasi Kepala Sekolah', 'Program kerja, SK pembagian tugas, dan agenda komite'],
    supervisi_guru: ['Supervisi Akademik Guru', 'Instrumen penilaian perencanaan, pelaksanaan, dan asesmen guru'],
    monitoring_guru: ['Monitoring Pekerjaan & Jurnal Guru', 'Periksa jurnal mengajar harian guru, tautan Google Drive perangkat ajar, dan rekap nilai'],
    siswa_kelas: [`Manajemen Siswa Kelas ${currentUser.kelas}`, 'Tambah, edit, dan hapus data siswa khusus kelas ampuan Anda'],
    presensi_kelas: [`Presensi Siswa Kelas ${currentUser.kelas}`, 'Pencatatan kehadiran harian (H/S/I/A), edit tanggal, dan rekapitulasi'],
    jurnal_kelas: [`Jurnal Mengajar Harian — Kelas ${currentUser.kelas}`, 'Catat pelaksanaan pembelajaran harian untuk dikirim dan diperiksa oleh Kepala Sekolah'],
    perangkat_kelas: [`Perangkat Pembelajaran Kelas ${currentUser.kelas}`, 'Unggah tautan Google Drive Modul/RPP, TP/ATP, Prota & Promes, serta KKTP'],
    nilai_kelas: [`Daftar Nilai Siswa — Kelas ${currentUser.kelas}`, 'Kelola nilai Formatif (TP), Sumatif, dan SAS'],
    siswa_mapel: [`Daftar Peserta Didik — ${currentUser.mapel}`, currentUser.jenis_guru === 'mapel_agama' ? `Menampilkan khusus siswa beragama ${currentUser.agama} per kelas` : 'Daftar siswa aktif Kelas 1–6'],
    jurnal_mapel: [`Jurnal Mengajar Harian — ${currentUser.mapel}`, 'Catat jurnal mengajar harian lintas kelas untuk dikirim dan diperiksa oleh Kepala Sekolah'],
    perangkat_mapel: [`Perangkat Pembelajaran — ${currentUser.mapel}`, 'Unggah tautan Google Drive Modul/RPP, TP/ATP, Prota & Promes, serta KKTP'],
    nilai_mapel: [`Daftar Nilai ${currentUser.mapel}`, currentUser.jenis_guru === 'mapel_agama' ? `Kelola nilai khusus siswa beragama ${currentUser.agama}` : 'Kelola nilai PJOK per kelas']
  };

  document.getElementById('page-title').textContent = titles[tabId][0];
  document.getElementById('page-subtitle').textContent = titles[tabId][1];

  if (tabId === 'dashboard') await renderDashboard(container);
  else if (tabId === 'master_data') await renderMasterData(container);
  else if (tabId === 'pekerjaan_ks') await renderPekerjaanKS(container);
  else if (tabId === 'supervisi_guru') await renderSupervisiGuru(container);
  else if (tabId === 'monitoring_guru') await renderMonitoringGuru(container);
  else if (tabId === 'siswa_kelas') await renderSiswaKelas(container, currentUser.kelas);
  else if (tabId === 'presensi_kelas') await renderPresensiKelas(container, currentUser.kelas);
  else if (tabId === 'jurnal_kelas') await renderJurnalGuru(container, currentUser.kelas, null);
  else if (tabId === 'perangkat_kelas') await renderPerangkatKelas(container, currentUser.kelas);
  else if (tabId === 'nilai_kelas') await renderNilaiKelas(container, currentUser.kelas);
  else if (tabId === 'siswa_mapel') await renderSiswaMapel(container);
  else if (tabId === 'jurnal_mapel') await renderJurnalGuru(container, null, currentUser.mapel);
  else if (tabId === 'perangkat_mapel') await renderPerangkatMapel(container);
  else if (tabId === 'nilai_mapel') await renderNilaiMapel(container);

  lucide.createIcons();
}

async function deleteRecord(table, id) {
  if (!confirm('Apakah Anda yakin ingin menghapus data ini secara permanen?')) return;
  const { error } = await supabaseClient.from(table).delete().eq('id', id);
  if (error) return showToast('Gagal menghapus: ' + error.message, true);
  showToast('Data berhasil dihapus');
  await navigate(currentTab);
}

// =========================================================================
// 5. DASHBOARD
// =========================================================================
async function renderDashboard(el) {
  if (currentUser.role === 'super_admin') {
    const [{ data: siswa }, { data: guru }, { data: perangkat }, { data: jurnal }] = await Promise.all([
      supabaseClient.from('siswa').select('id, kelas'),
      supabaseClient.from('guru').select('id'),
      supabaseClient.from('perangkat_pembelajaran').select('id'),
      supabaseClient.from('jurnal_guru').select('id')
    ]);

    const sList = siswa || [];
    const gList = guru || [];
    const pList = perangkat || [];
    const jList = jurnal || [];

    const perKelas = [1, 2, 3, 4, 5, 6].map(k => ({
      kelas: k,
      jumlah: sList.filter(s => s.kelas === k).length
    }));

    el.innerHTML = `
      <div class="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div class="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
          <p class="text-xs font-semibold text-slate-500 uppercase">Total Siswa (Kelas 1–6)</p>
          <p class="text-3xl font-bold text-slate-800 mt-2">${sList.length}</p>
        </div>
        <div class="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
          <p class="text-xs font-semibold text-slate-500 uppercase">Total Akun Guru</p>
          <p class="text-3xl font-bold text-emerald-600 mt-2">${gList.length}</p>
        </div>
        <div class="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
          <p class="text-xs font-semibold text-slate-500 uppercase">Perangkat Ajar Terunggah</p>
          <p class="text-3xl font-bold text-blue-600 mt-2">${pList.length}</p>
        </div>
        <div class="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
          <p class="text-xs font-semibold text-slate-500 uppercase">Jurnal Harian Guru</p>
          <p class="text-3xl font-bold text-amber-600 mt-2">${jList.length}</p>
        </div>
      </div>

      <div class="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
        <h3 class="text-sm font-bold text-slate-800 mb-4">Sebaran Jumlah Siswa Per Kelas</h3>
        <div class="grid grid-cols-2 md:grid-cols-6 gap-3">
          ${perKelas.map(item => `
            <div class="bg-slate-50 border border-slate-200 rounded-xl p-4 text-center">
              <span class="text-xs font-semibold text-slate-500">KELAS ${item.kelas}</span>
              <p class="text-2xl font-bold text-slate-800 mt-1">${item.jumlah}</p>
              <span class="text-[11px] text-emerald-600">Siswa</span>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  } else if (currentUser.jenis_guru === 'wali_kelas') {
    const k = currentUser.kelas;
    const [{ data: siswaK }, { data: jurnalK }, { data: perangkatK }, { data: nilaiK }] = await Promise.all([
      supabaseClient.from('siswa').select('id').eq('kelas', k),
      supabaseClient.from('jurnal_guru').select('id').eq('guru_id', currentUser.id),
      supabaseClient.from('perangkat_pembelajaran').select('id').eq('kelas', k),
      supabaseClient.from('nilai_siswa').select('id').eq('kelas', k)
    ]);

    el.innerHTML = `
      <div class="bg-emerald-900 text-white p-6 rounded-2xl shadow-md">
        <span class="text-xs uppercase tracking-wider bg-emerald-500/20 text-emerald-300 px-3 py-1 rounded-full font-semibold">Wali Kelas ${k}</span>
        <h2 class="text-xl font-bold mt-2">Selamat Datang, ${currentUser.name}</h2>
        <p class="text-xs text-emerald-100 mt-1">Kelola data siswa, presensi, jurnal mengajar harian, perangkat pembelajaran (termasuk KKTP), dan daftar nilai Kelas ${k}.</p>
      </div>
      <div class="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div class="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
          <p class="text-xs font-semibold text-slate-500 uppercase">Siswa Kelas ${k}</p>
          <p class="text-3xl font-bold text-slate-800 mt-2">${(siswaK || []).length} Siswa</p>
        </div>
        <div class="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
          <p class="text-xs font-semibold text-slate-500 uppercase">Jurnal Mengajar</p>
          <p class="text-3xl font-bold text-amber-600 mt-2">${(jurnalK || []).length} Entri</p>
        </div>
        <div class="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
          <p class="text-xs font-semibold text-slate-500 uppercase">Perangkat Ajar</p>
          <p class="text-3xl font-bold text-blue-600 mt-2">${(perangkatK || []).length} Dokumen</p>
        </div>
        <div class="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
          <p class="text-xs font-semibold text-slate-500 uppercase">Entri Nilai</p>
          <p class="text-3xl font-bold text-emerald-600 mt-2">${(nilaiK || []).length} Data</p>
        </div>
      </div>
    `;
  } else {
    const [{ data: siswaAll }, { data: jurnalM }, { data: perangkatM }, { data: nilaiM }] = await Promise.all([
      supabaseClient.from('siswa').select('id'),
      supabaseClient.from('jurnal_guru').select('id').eq('guru_id', currentUser.id),
      supabaseClient.from('perangkat_pembelajaran').select('id').eq('mata_pelajaran', currentUser.mapel),
      supabaseClient.from('nilai_siswa').select('id').eq('mata_pelajaran', currentUser.mapel)
    ]);

    el.innerHTML = `
      <div class="bg-slate-900 text-white p-6 rounded-2xl shadow-md">
        <span class="text-xs uppercase tracking-wider bg-amber-500/20 text-amber-300 px-3 py-1 rounded-full font-semibold">Guru ${currentUser.mapel}</span>
        <h2 class="text-xl font-bold mt-2">Selamat Datang, ${currentUser.name}</h2>
        <p class="text-xs text-slate-300 mt-1">
          ${currentUser.jenis_guru === 'mapel_agama'
            ? `Sistem otomatis menampilkan peserta didik beragama <b>${currentUser.agama}</b> dari Kelas 1 hingga Kelas 6.`
            : 'Anda dapat mengisi jurnal mengajar harian, mengunggah perangkat ajar (termasuk KKTP), dan menginput nilai PJOK untuk Kelas 1–6.'}
        </p>
      </div>
      <div class="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div class="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
          <p class="text-xs font-semibold text-slate-500 uppercase">Peserta Didik Ampuan</p>
          <p class="text-3xl font-bold text-slate-800 mt-2">${(siswaAll || []).length} Siswa</p>
        </div>
        <div class="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
          <p class="text-xs font-semibold text-slate-500 uppercase">Jurnal Mengajar</p>
          <p class="text-3xl font-bold text-amber-600 mt-2">${(jurnalM || []).length} Entri</p>
        </div>
        <div class="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
          <p class="text-xs font-semibold text-slate-500 uppercase">Perangkat ${currentUser.mapel}</p>
          <p class="text-3xl font-bold text-blue-600 mt-2">${(perangkatM || []).length} Dokumen</p>
        </div>
        <div class="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
          <p class="text-xs font-semibold text-slate-500 uppercase">Nilai Terinput</p>
          <p class="text-3xl font-bold text-emerald-600 mt-2">${(nilaiM || []).length} Data</p>
        </div>
      </div>
    `;
  }
}

// =========================================================================
// 6. DATA MASTER, SERAH TERIMA JABATAN KS & PEMBUATAN AKUN GURU
// =========================================================================
async function renderMasterData(el) {
  const [{ data: ksList }, { data: guruList }, { data: komiteList }, { data: siswaList }] = await Promise.all([
    supabaseClient.from('kepala_sekolah').select('*').limit(1),
    supabaseClient.from('guru').select('*').order('created_at', { ascending: true }),
    supabaseClient.from('komite_sekolah').select('*').order('created_at', { ascending: true }),
    supabaseClient.from('siswa').select('*').order('kelas', { ascending: true }).order('nama_lengkap', { ascending: true })
  ]);

  const ks = (ksList && ksList[0]) || { id: null, nama_lengkap: '', nip: '', pangkat_golongan: '', periode_menjabat: '', no_hp: '' };
  const guruDenganAkun = (guruList || []).filter(g => g.user_id);

  el.innerHTML = `
    <!-- 1. PROFIL KEPALA SEKOLAH -->
    <div class="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
      <h3 class="text-base font-bold text-slate-800 mb-4">1. Profil Kepala Sekolah</h3>
      <form onsubmit="saveKS(event, '${ks.id || ''}')" class="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div>
          <label class="text-xs font-semibold text-slate-600">Nama Lengkap & Gelar</label>
          <input id="ks-nama" value="${ks.nama_lengkap || ''}" class="w-full mt-1 px-3 py-2 border rounded-lg text-sm" required />
        </div>
        <div>
          <label class="text-xs font-semibold text-slate-600">NIP</label>
          <input id="ks-nip" value="${ks.nip || ''}" class="w-full mt-1 px-3 py-2 border rounded-lg text-sm" />
        </div>
        <div>
          <label class="text-xs font-semibold text-slate-600">Pangkat / Golongan</label>
          <input id="ks-pangkat" value="${ks.pangkat_golongan || ''}" class="w-full mt-1 px-3 py-2 border rounded-lg text-sm" />
        </div>
        <div>
          <label class="text-xs font-semibold text-slate-600">Periode Menjabat</label>
          <input id="ks-periode" value="${ks.periode_menjabat || ''}" class="w-full mt-1 px-3 py-2 border rounded-lg text-sm" />
        </div>
        <div>
          <label class="text-xs font-semibold text-slate-600">Nomor HP</label>
          <input id="ks-hp" value="${ks.no_hp || ''}" class="w-full mt-1 px-3 py-2 border rounded-lg text-sm" />
        </div>
        <div class="flex items-end">
          <button type="submit" class="w-full bg-emerald-600 hover:bg-emerald-700 text-white py-2 rounded-lg text-sm font-semibold">Simpan / Perbarui Profil KS</button>
        </div>
      </form>
    </div>

    <!-- 1B. SERAH TERIMA JABATAN KEPALA SEKOLAH (TRANSFER SUPER ADMIN) -->
    <div class="bg-amber-50/70 p-6 rounded-xl border border-amber-200 shadow-sm">
      <div class="flex items-start gap-3 mb-4">
        <div class="p-2 bg-amber-100 text-amber-800 rounded-lg shrink-0">
          <i data-lucide="arrow-left-right" class="w-5 h-5"></i>
        </div>
        <div>
          <h3 class="text-base font-bold text-slate-800">Serah Terima Jabatan Kepala Sekolah (Transfer Akun Super Admin)</h3>
          <p class="text-xs text-slate-600 mt-0.5">
            Gunakan fitur ini saat terjadi mutasi atau pergantian Kepala Sekolah. Seluruh data siswa, guru, jurnal, dan nilai tetap aman, sementara hak akses <b>Super Admin</b> dipindahkan ke Kepala Sekolah baru.
          </p>
        </div>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <form onsubmit="transferSuperAdminNew(event, '${ks.id || ''}')" class="bg-white p-4 rounded-xl border border-amber-200 space-y-3">
          <h4 class="text-xs font-bold text-slate-800 uppercase tracking-wide border-b pb-2">Opsi A: KS Baru dari Luar Sekolah (Akun Baru)</h4>
          <div class="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            <input id="tf-new-nama" placeholder="Nama & Gelar KS Baru" class="px-3 py-2 border rounded-lg text-xs" required />
            <input id="tf-new-nip" placeholder="NIP KS Baru" class="px-3 py-2 border rounded-lg text-xs" />
            <input type="email" id="tf-new-email" placeholder="Email Login KS Baru" class="px-3 py-2 border rounded-lg text-xs" required />
            <input type="password" id="tf-new-pass" minlength="6" placeholder="Kata Sandi Baru (min 6)" class="px-3 py-2 border rounded-lg text-xs" required />
          </div>
          <button type="submit" id="btn-tf-new" class="w-full bg-amber-600 hover:bg-amber-700 text-white py-2 rounded-lg text-xs font-semibold transition">
            Transfer Super Admin ke Akun KS Baru
          </button>
        </form>

        <form onsubmit="transferSuperAdminFromGuru(event, '${ks.id || ''}')" class="bg-white p-4 rounded-xl border border-amber-200 space-y-3 flex flex-col justify-between">
          <div class="space-y-3">
            <h4 class="text-xs font-bold text-slate-800 uppercase tracking-wide border-b pb-2">Opsi B: Promosi dari Guru Terdaftar di Sekolah Ini</h4>
            <p class="text-[11px] text-slate-500">Pilih guru yang ditunjuk menjadi Kepala Sekolah / Plt. Email dan kata sandinya tetap menggunakan akun yang sudah ada.</p>
            <select id="tf-guru-select" class="w-full px-3 py-2 border rounded-lg text-xs font-semibold" required>
              <option value="">-- Pilih Akun Guru Penerima Jabatan --</option>
              ${guruDenganAkun.map(g => `<option value="${g.id}|${g.user_id}|${g.nama_lengkap}|${g.nip_nuptk || ''}">${g.nama_lengkap} (${g.email_login})</option>`).join('')}
            </select>
          </div>
          <button type="submit" id="btn-tf-guru" class="w-full bg-slate-900 hover:bg-slate-800 text-white py-2 rounded-lg text-xs font-semibold transition">
            Alihkan Hak Super Admin ke Guru Terpilih
          </button>
        </form>
      </div>
    </div>

    <!-- 2. MANAJEMEN GURU & PEMBUATAN AKUN LOGIN GURU -->
    <div class="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
      <div class="mb-4">
        <h3 class="text-base font-bold text-slate-800">2. Data Guru & Pembuatan Akun Login Guru</h3>
        <p class="text-xs text-slate-500">Kepala Sekolah membuatkan Email dan Kata Sandi agar guru dapat masuk sesuai kelas atau mata pelajarannya.</p>
      </div>

      <form onsubmit="createGuruWithAccount(event)" class="grid grid-cols-1 md:grid-cols-6 gap-2.5 mb-5 bg-slate-50 p-4 rounded-xl border border-slate-200">
        <input id="g-nama" placeholder="Nama Guru & Gelar" class="px-3 py-2 border rounded-lg text-xs" required />
        <input id="g-nip" placeholder="NIP / NUPTK" class="px-3 py-2 border rounded-lg text-xs" />
        <select id="g-jenis" onchange="toggleFormGuruFields()" class="px-3 py-2 border rounded-lg text-xs font-semibold" required>
          <option value="wali_kelas">Wali Kelas (1–6)</option>
          <option value="mapel_pjok">Guru Mapel PJOK</option>
          <option value="mapel_agama">Guru Mapel Agama</option>
        </select>
        <select id="g-kelas" class="px-3 py-2 border rounded-lg text-xs">
          ${[1,2,3,4,5,6].map(k => `<option value="${k}">Kelas ${k}</option>`).join('')}
        </select>
        <select id="g-agama" class="hidden px-3 py-2 border rounded-lg text-xs">
          <option value="Islam">Agama Islam</option>
          <option value="Kristen">Agama Kristen</option>
          <option value="Katolik">Agama Katolik</option>
          <option value="Hindu">Agama Hindu</option>
          <option value="Buddha">Agama Buddha</option>
          <option value="Khonghucu">Agama Khonghucu</option>
        </select>
        <input type="email" id="g-email" placeholder="Email Login Guru" class="px-3 py-2 border rounded-lg text-xs" required />
        <input type="password" id="g-password" minlength="6" placeholder="Password (min 6)" class="px-3 py-2 border rounded-lg text-xs" required />
        <button type="submit" id="btn-create-guru" class="md:col-span-6 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-semibold py-2.5">
          + Buat Akun & Simpan Data Guru
        </button>
      </form>

      <div class="overflow-x-auto">
        <table class="w-full text-left border-collapse text-xs">
          <thead>
            <tr class="bg-slate-100 text-slate-600 border-b">
              <th class="p-3">Nama Guru</th>
              <th class="p-3">NIP/NUPTK</th>
              <th class="p-3">Email Login</th>
              <th class="p-3">Penugasan</th>
              <th class="p-3 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody>
            ${(guruList || []).length === 0 ? `<tr><td colspan="5" class="p-4 text-center text-slate-400">Belum ada data guru.</td></tr>` :
              guruList.map(g => {
                const tugas = g.jenis_guru === 'wali_kelas' ? `Wali Kelas ${g.kelas_ampu}` : g.mapel_ampu;
                return `
                  <tr class="border-b hover:bg-slate-50">
                    <td class="p-3 font-semibold">${g.nama_lengkap}</td>
                    <td class="p-3">${g.nip_nuptk || '-'}</td>
                    <td class="p-3 text-blue-700 font-medium">${g.email_login}</td>
                    <td class="p-3"><span class="px-2 py-0.5 bg-emerald-100 text-emerald-800 rounded font-semibold">${tugas}</span></td>
                    <td class="p-3 text-right space-x-2">
                      <button onclick='editGuru(${JSON.stringify(g)})' class="text-blue-600 hover:underline font-semibold">Edit</button>
                      <button onclick="deleteRecord('guru', '${g.id}')" class="text-rose-600 hover:underline font-semibold">Hapus</button>
                    </td>
                  </tr>
                `;
              }).join('')}
          </tbody>
        </table>
      </div>
    </div>

    <!-- 3. DATA KOMITE SEKOLAH -->
    <div class="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
      <h3 class="text-base font-bold text-slate-800 mb-4">3. Data Pengurus Komite Sekolah</h3>
      <form onsubmit="addKomite(event)" class="grid grid-cols-1 md:grid-cols-5 gap-3 mb-4 bg-slate-50 p-3 rounded-lg">
        <input id="k-nama" placeholder="Nama Pengurus Komite" class="px-3 py-2 border rounded-lg text-xs" required />
        <input id="k-jabatan" placeholder="Jabatan (Ketua/Sekretaris)" class="px-3 py-2 border rounded-lg text-xs" required />
        <input id="k-unsur" placeholder="Unsur Perwakilan" class="px-3 py-2 border rounded-lg text-xs" />
        <input id="k-hp" placeholder="No. HP" class="px-3 py-2 border rounded-lg text-xs" />
        <button type="submit" class="bg-slate-900 text-white rounded-lg text-xs font-semibold py-2">+ Tambah Komite</button>
      </form>
      <div class="overflow-x-auto">
        <table class="w-full text-left border-collapse text-xs">
          <thead>
            <tr class="bg-slate-100 text-slate-600 border-b">
              <th class="p-3">Nama Pengurus</th>
              <th class="p-3">Jabatan</th>
              <th class="p-3">Unsur Perwakilan</th>
              <th class="p-3">No. HP</th>
              <th class="p-3 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody>
            ${(komiteList || []).length === 0 ? `<tr><td colspan="5" class="p-4 text-center text-slate-400">Belum ada data komite sekolah.</td></tr>` :
              komiteList.map(k => `
                <tr class="border-b hover:bg-slate-50">
                  <td class="p-3 font-semibold">${k.nama_pengurus}</td>
                  <td class="p-3">${k.jabatan_komite}</td>
                  <td class="p-3">${k.unsur_perwakilan || '-'}</td>
                  <td class="p-3">${k.no_hp || '-'}</td>
                  <td class="p-3 text-right space-x-2">
                    <button onclick='editKomite(${JSON.stringify(k)})' class="text-blue-600 hover:underline font-semibold">Edit</button>
                    <button onclick="deleteRecord('komite_sekolah', '${k.id}')" class="text-rose-600 hover:underline font-semibold">Hapus</button>
                  </td>
                </tr>
              `).join('')}
          </tbody>
        </table>
      </div>
    </div>

    <!-- 4. DATA INDUK SELURUH SISWA -->
    <div class="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
      <h3 class="text-base font-bold text-slate-800 mb-4">4. Data Induk Seluruh Siswa (Kelas 1–6)</h3>
      <form onsubmit="addSiswa(event, null)" class="grid grid-cols-1 md:grid-cols-7 gap-2 mb-4 bg-slate-50 p-3 rounded-lg">
        <input id="s-nisn" placeholder="NISN" class="px-3 py-2 border rounded-lg text-xs" required />
        <input id="s-nama" placeholder="Nama Lengkap Siswa" class="px-3 py-2 border rounded-lg text-xs" required />
        <select id="s-jk" class="px-3 py-2 border rounded-lg text-xs">
          <option value="L">Laki-laki (L)</option>
          <option value="P">Perempuan (P)</option>
        </select>
        <select id="s-agama" class="px-3 py-2 border rounded-lg text-xs font-semibold">
          <option value="Islam">Islam</option>
          <option value="Kristen">Kristen</option>
          <option value="Katolik">Katolik</option>
          <option value="Hindu">Hindu</option>
          <option value="Buddha">Buddha</option>
          <option value="Khonghucu">Khonghucu</option>
        </select>
        <select id="s-kelas" class="px-3 py-2 border rounded-lg text-xs" required>
          ${[1,2,3,4,5,6].map(k => `<option value="${k}">Kelas ${k}</option>`).join('')}
        </select>
        <input id="s-wali" placeholder="Nama Orang Tua/Wali" class="px-3 py-2 border rounded-lg text-xs" />
        <button type="submit" class="bg-emerald-600 text-white rounded-lg text-xs font-semibold py-2">+ Tambah Siswa</button>
      </form>
      <div class="overflow-x-auto">
        <table class="w-full text-left border-collapse text-xs">
          <thead>
            <tr class="bg-slate-100 text-slate-600 border-b">
              <th class="p-3">NISN</th>
              <th class="p-3">Nama Siswa</th>
              <th class="p-3">L/P</th>
              <th class="p-3">Agama</th>
              <th class="p-3">Kelas</th>
              <th class="p-3">Orang Tua/Wali</th>
              <th class="p-3 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody>
            ${(siswaList || []).length === 0 ? `<tr><td colspan="7" class="p-4 text-center text-slate-400">Belum ada data siswa.</td></tr>` :
              siswaList.map(s => `
                <tr class="border-b hover:bg-slate-50">
                  <td class="p-3">${s.nisn}</td>
                  <td class="p-3 font-semibold">${s.nama_lengkap}</td>
                  <td class="p-3">${s.jenis_kelamin}</td>
                  <td class="p-3"><span class="px-2 py-0.5 bg-amber-100 text-amber-800 rounded font-medium">${s.agama}</span></td>
                  <td class="p-3"><span class="px-2 py-0.5 bg-slate-200 rounded font-semibold">Kelas ${s.kelas}</span></td>
                  <td class="p-3">${s.nama_wali || '-'}</td>
                  <td class="p-3 text-right space-x-2">
                    <button onclick='editSiswa(${JSON.stringify(s)}, true)' class="text-blue-600 hover:underline font-semibold">Edit</button>
                    <button onclick="deleteRecord('siswa', '${s.id}')" class="text-rose-600 hover:underline font-semibold">Hapus</button>
                  </td>
                </tr>
              `).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

// =========================================================================
// HANDLER SERAH TERIMA JABATAN KEPALA SEKOLAH (TRANSFER SUPER ADMIN)
// =========================================================================
async function transferSuperAdminNew(e, ksRecordId) {
  e.preventDefault();
  const namaBaru = document.getElementById('tf-new-nama').value.trim();
  const nipBaru = document.getElementById('tf-new-nip').value.trim();
  const emailBaru = document.getElementById('tf-new-email').value.trim();
  const passBaru = document.getElementById('tf-new-pass').value;

  if (!confirm(`PERINGATAN SERAH TERIMA JABATAN:\n\nHak akses Super Admin akan dipindahkan ke:\nNama: ${namaBaru}\nEmail: ${emailBaru}\n\nAkun Anda saat ini (${currentUser.email}) akan otomatis keluar dan tidak lagi memiliki akses Super Admin. Lanjutkan?`)) {
    return;
  }

  const btn = document.getElementById('btn-tf-new');
  btn.disabled = true;
  btn.textContent = 'Memproses Serah Terima...';

  const { data: authRes, error: authErr } = await accountCreatorClient.auth.signUp({
    email: emailBaru,
    password: passBaru
  });

  if (authErr) {
    btn.disabled = false;
    btn.textContent = 'Transfer Super Admin ke Akun KS Baru';
    return alert('Gagal membuat akun Kepala Sekolah baru: ' + authErr.message);
  }

  const newKsUserId = authRes.user.id;

  const { error: profErr } = await supabaseClient.from('profiles').insert({
    id: newKsUserId,
    email: emailBaru,
    nama_lengkap: namaBaru,
    role: 'super_admin'
  });

  if (profErr) {
    btn.disabled = false;
    btn.textContent = 'Transfer Super Admin ke Akun KS Baru';
    return alert('Gagal menetapkan hak Super Admin baru: ' + profErr.message);
  }

  const ksPayload = {
    nama_lengkap: namaBaru,
    nip: nipBaru,
    pangkat_golongan: '-',
    periode_menjabat: new Date().getFullYear() + ' - Sekarang',
    no_hp: '-'
  };
  if (ksRecordId) {
    await supabaseClient.from('kepala_sekolah').update(ksPayload).eq('id', ksRecordId);
  } else {
    await supabaseClient.from('kepala_sekolah').insert(ksPayload);
  }

  await supabaseClient.from('profiles').delete().eq('id', currentUser.id);

  alert(`Serah terima jabatan berhasil!\nSilakan login kembali menggunakan akun Kepala Sekolah baru:\nEmail: ${emailBaru}`);
  await logout();
}

async function transferSuperAdminFromGuru(e, ksRecordId) {
  e.preventDefault();
  const rawVal = document.getElementById('tf-guru-select').value;
  if (!rawVal) return;

  const [guruTableId, guruUserId, namaBaru, nipBaru] = rawVal.split('|');

  if (!confirm(`PERINGATAN SERAH TERIMA JABATAN:\n\nGuru "${namaBaru}" akan diangkat menjadi Super Admin (Kepala Sekolah) baru, dan akses Super Admin Anda (${currentUser.email}) akan dicabut.\n\nLanjutkan?`)) {
    return;
  }

  const btn = document.getElementById('btn-tf-guru');
  btn.disabled = true;
  btn.textContent = 'Mengalihkan Hak Akses...';

  const { error: upErr } = await supabaseClient.from('profiles').update({
    role: 'super_admin',
    jenis_guru: null,
    kelas_ampu: null,
    mapel_ampu: null,
    agama_ampu: null
  }).eq('id', guruUserId);

  if (upErr) {
    btn.disabled = false;
    btn.textContent = 'Alihkan Hak Super Admin ke Guru Terpilih';
    return alert('Gagal mengalihkan hak akses: ' + upErr.message);
  }

  const ksPayload = {
    nama_lengkap: namaBaru,
    nip: nipBaru || '-',
    periode_menjabat: new Date().getFullYear() + ' - Sekarang'
  };
  if (ksRecordId) {
    await supabaseClient.from('kepala_sekolah').update(ksPayload).eq('id', ksRecordId);
  } else {
    await supabaseClient.from('kepala_sekolah').insert(ksPayload);
  }

  await supabaseClient.from('guru').delete().eq('id', guruTableId);
  await supabaseClient.from('profiles').delete().eq('id', currentUser.id);

  alert(`Serah terima jabatan berhasil!\n"${namaBaru}" kini resmi menjadi Super Admin. Silakan login menggunakan akun tersebut.`);
  await logout();
}

function toggleFormGuruFields() {
  const jenis = document.getElementById('g-jenis').value;
  const kelasEl = document.getElementById('g-kelas');
  const agamaEl = document.getElementById('g-agama');
  if (jenis === 'wali_kelas') {
    kelasEl.classList.remove('hidden');
    agamaEl.classList.add('hidden');
  } else if (jenis === 'mapel_agama') {
    kelasEl.classList.add('hidden');
    agamaEl.classList.remove('hidden');
  } else {
    kelasEl.classList.add('hidden');
    agamaEl.classList.add('hidden');
  }
}

async function saveKS(e, existingId) {
  e.preventDefault();
  const payload = {
    nama_lengkap: document.getElementById('ks-nama').value,
    nip: document.getElementById('ks-nip').value,
    pangkat_golongan: document.getElementById('ks-pangkat').value,
    periode_menjabat: document.getElementById('ks-periode').value,
    no_hp: document.getElementById('ks-hp').value
  };
  const { error } = existingId
    ? await supabaseClient.from('kepala_sekolah').update(payload).eq('id', existingId)
    : await supabaseClient.from('kepala_sekolah').insert(payload);

  if (error) return showToast('Gagal menyimpan profil KS: ' + error.message, true);
  showToast('Profil Kepala Sekolah berhasil disimpan');
}

async function createGuruWithAccount(e) {
  e.preventDefault();
  const btn = document.getElementById('btn-create-guru');
  btn.disabled = true;
  btn.textContent = 'Mendaftarkan Akun Guru...';

  const nama = document.getElementById('g-nama').value.trim();
  const nip = document.getElementById('g-nip').value.trim();
  const jenis = document.getElementById('g-jenis').value;
  const email = document.getElementById('g-email').value.trim();
  const password = document.getElementById('g-password').value;

  const kelasVal = jenis === 'wali_kelas' ? parseInt(document.getElementById('g-kelas').value) : null;
  const agamaVal = jenis === 'mapel_agama' ? document.getElementById('g-agama').value : null;
  const mapelVal = jenis === 'mapel_pjok' ? 'PJOK' : (jenis === 'mapel_agama' ? `Pendidikan Agama ${agamaVal}` : null);
  const jabatanVal = jenis === 'wali_kelas' ? `Wali Kelas ${kelasVal}` : `Guru ${mapelVal}`;

  const { data: authRes, error: authErr } = await accountCreatorClient.auth.signUp({ email, password });
  if (authErr) {
    btn.disabled = false;
    btn.textContent = '+ Buat Akun & Simpan Data Guru';
    return alert('Gagal membuat akun login guru: ' + authErr.message);
  }

  const newUserId = authRes.user.id;

  const { error: profErr } = await supabaseClient.from('profiles').insert({
    id: newUserId,
    email: email,
    nama_lengkap: nama,
    role: 'guru',
    jenis_guru: jenis,
    kelas_ampu: kelasVal,
    mapel_ampu: mapelVal,
    agama_ampu: agamaVal
  });

  if (profErr) {
    btn.disabled = false;
    btn.textContent = '+ Buat Akun & Simpan Data Guru';
    return alert('Gagal menyimpan hak akses guru: ' + profErr.message);
  }

  await supabaseClient.from('guru').insert({
    user_id: newUserId,
    nama_lengkap: nama,
    nip_nuptk: nip,
    jenis_guru: jenis,
    jabatan: jabatanVal,
    email_login: email,
    kelas_ampu: kelasVal,
    mapel_ampu: mapelVal,
    agama_ampu: agamaVal
  });

  showToast(`Akun login untuk ${nama} berhasil dibuat!`);
  await navigate('master_data');
}

function editGuru(g) {
  openEditModal('Edit Data & Penugasan Guru', `
    <div>
      <label class="text-xs font-semibold text-slate-600">Nama Lengkap & Gelar</label>
      <input id="edit-g-nama" value="${g.nama_lengkap}" class="w-full mt-1 px-3 py-2 border rounded-lg text-xs" required />
    </div>
    <div>
      <label class="text-xs font-semibold text-slate-600">NIP / NUPTK</label>
      <input id="edit-g-nip" value="${g.nip_nuptk || ''}" class="w-full mt-1 px-3 py-2 border rounded-lg text-xs" />
    </div>
    <div>
      <label class="text-xs font-semibold text-slate-600">Jenis Penugasan</label>
      <select id="edit-g-jenis" class="w-full mt-1 px-3 py-2 border rounded-lg text-xs">
        <option value="wali_kelas" ${g.jenis_guru === 'wali_kelas' ? 'selected' : ''}>Wali Kelas (1–6)</option>
        <option value="mapel_pjok" ${g.jenis_guru === 'mapel_pjok' ? 'selected' : ''}>Guru Mapel PJOK</option>
        <option value="mapel_agama" ${g.jenis_guru === 'mapel_agama' ? 'selected' : ''}>Guru Mapel Agama</option>
      </select>
    </div>
    <div class="grid grid-cols-2 gap-2">
      <div>
        <label class="text-xs font-semibold text-slate-600">Kelas Ampu (Jika Wali Kelas)</label>
        <select id="edit-g-kelas" class="w-full mt-1 px-3 py-2 border rounded-lg text-xs">
          ${[1,2,3,4,5,6].map(k => `<option value="${k}" ${g.kelas_ampu === k ? 'selected' : ''}>Kelas ${k}</option>`).join('')}
        </select>
      </div>
      <div>
        <label class="text-xs font-semibold text-slate-600">Agama (Jika Guru Agama)</label>
        <select id="edit-g-agama" class="w-full mt-1 px-3 py-2 border rounded-lg text-xs">
          ${['Islam','Kristen','Katolik','Hindu','Buddha','Khonghucu'].map(a => `<option value="${a}" ${g.agama_ampu === a ? 'selected' : ''}>${a}</option>`).join('')}
        </select>
      </div>
    </div>
  `, async () => {
    const nama = document.getElementById('edit-g-nama').value;
    const nip = document.getElementById('edit-g-nip').value;
    const jenis = document.getElementById('edit-g-jenis').value;
    const kelasVal = jenis === 'wali_kelas' ? parseInt(document.getElementById('edit-g-kelas').value) : null;
    const agamaVal = jenis === 'mapel_agama' ? document.getElementById('edit-g-agama').value : null;
    const mapelVal = jenis === 'mapel_pjok' ? 'PJOK' : (jenis === 'mapel_agama' ? `Pendidikan Agama ${agamaVal}` : null);
    const jabatanVal = jenis === 'wali_kelas' ? `Wali Kelas ${kelasVal}` : `Guru ${mapelVal}`;

    await supabaseClient.from('guru').update({
      nama_lengkap: nama,
      nip_nuptk: nip,
      jenis_guru: jenis,
      jabatan: jabatanVal,
      kelas_ampu: kelasVal,
      mapel_ampu: mapelVal,
      agama_ampu: agamaVal
    }).eq('id', g.id);

    if (g.user_id) {
      await supabaseClient.from('profiles').update({
        nama_lengkap: nama,
        jenis_guru: jenis,
        kelas_ampu: kelasVal,
        mapel_ampu: mapelVal,
        agama_ampu: agamaVal
      }).eq('id', g.user_id);
    }

    closeEditModal();
    showToast('Data guru diperbarui');
    await navigate('master_data');
  });
}

async function addKomite(e) {
  e.preventDefault();
  const { error } = await supabaseClient.from('komite_sekolah').insert({
    nama_pengurus: document.getElementById('k-nama').value,
    jabatan_komite: document.getElementById('k-jabatan').value,
    unsur_perwakilan: document.getElementById('k-unsur').value,
    no_hp: document.getElementById('k-hp').value
  });
  if (error) return showToast('Gagal menambah komite: ' + error.message, true);
  showToast('Pengurus komite ditambahkan');
  await navigate('master_data');
}

function editKomite(k) {
  openEditModal('Edit Pengurus Komite Sekolah', `
    <div>
      <label class="text-xs font-semibold text-slate-600">Nama Pengurus</label>
      <input id="edit-k-nama" value="${k.nama_pengurus}" class="w-full mt-1 px-3 py-2 border rounded-lg text-xs" required />
    </div>
    <div>
      <label class="text-xs font-semibold text-slate-600">Jabatan Komite</label>
      <input id="edit-k-jabatan" value="${k.jabatan_komite}" class="w-full mt-1 px-3 py-2 border rounded-lg text-xs" required />
    </div>
    <div>
      <label class="text-xs font-semibold text-slate-600">Unsur Perwakilan</label>
      <input id="edit-k-unsur" value="${k.unsur_perwakilan || ''}" class="w-full mt-1 px-3 py-2 border rounded-lg text-xs" />
    </div>
    <div>
      <label class="text-xs font-semibold text-slate-600">No. HP</label>
      <input id="edit-k-hp" value="${k.no_hp || ''}" class="w-full mt-1 px-3 py-2 border rounded-lg text-xs" />
    </div>
  `, async () => {
    await supabaseClient.from('komite_sekolah').update({
      nama_pengurus: document.getElementById('edit-k-nama').value,
      jabatan_komite: document.getElementById('edit-k-jabatan').value,
      unsur_perwakilan: document.getElementById('edit-k-unsur').value,
      no_hp: document.getElementById('edit-k-hp').value
    }).eq('id', k.id);
    closeEditModal();
    showToast('Data komite diperbarui');
    await navigate('master_data');
  });
}

// =========================================================================
// 7. PEKERJAAN KEPALA SEKOLAH & SUPERVISI
// =========================================================================
async function renderPekerjaanKS(el) {
  const { data: list } = await supabaseClient.from('pekerjaan_ks').select('*').order('tanggal', { ascending: false });

  el.innerHTML = `
    <div class="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
      <h3 class="text-base font-bold text-slate-800 mb-4">Tambah Agenda / Pekerjaan Kepala Sekolah</h3>
      <form onsubmit="addPekerjaanKS(event)" class="grid grid-cols-1 md:grid-cols-5 gap-3 bg-slate-50 p-4 rounded-xl">
        <select id="pks-kat" class="px-3 py-2 border rounded-lg text-xs">
          <option value="Program Kerja">Program Kerja Sekolah</option>
          <option value="SK Pembagian Tugas">SK Pembagian Tugas</option>
          <option value="Rapat Komite">Rapat Komite Sekolah</option>
          <option value="Evaluasi & Rapor Pendidikan">Evaluasi & Rapor Pendidikan</option>
        </select>
        <input id="pks-judul" placeholder="Judul Kegiatan / Dokumen" class="px-3 py-2 border rounded-lg text-xs" required />
        <input id="pks-nomor" placeholder="Nomor SK / Surat" class="px-3 py-2 border rounded-lg text-xs" />
        <input type="date" id="pks-tgl" class="px-3 py-2 border rounded-lg text-xs" required />
        <input id="pks-link" placeholder="Link Google Drive Arsip" class="px-3 py-2 border rounded-lg text-xs" />
        <input id="pks-ket" placeholder="Catatan / Ringkasan Hasil" class="md:col-span-4 px-3 py-2 border rounded-lg text-xs" />
        <button type="submit" class="bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold py-2">Simpan Agenda</button>
      </form>
    </div>

    <div class="bg-white p-6 rounded-xl border border-slate-200 shadow-sm overflow-x-auto">
      <table class="w-full text-left border-collapse text-xs">
        <thead>
          <tr class="bg-slate-100 text-slate-600 border-b">
            <th class="p-3">Tanggal</th>
            <th class="p-3">Kategori</th>
            <th class="p-3">Judul Kegiatan</th>
            <th class="p-3">Nomor</th>
            <th class="p-3">Keterangan</th>
            <th class="p-3">Arsip</th>
            <th class="p-3 text-right">Aksi</th>
          </tr>
        </thead>
        <tbody>
          ${(list || []).length === 0 ? `<tr><td colspan="7" class="p-4 text-center text-slate-400">Belum ada pekerjaan kepala sekolah yang dicatat.</td></tr>` :
            list.map(p => `
              <tr class="border-b hover:bg-slate-50">
                <td class="p-3">${p.tanggal}</td>
                <td class="p-3"><span class="px-2 py-0.5 bg-blue-100 text-blue-800 rounded font-semibold">${p.kategori}</span></td>
                <td class="p-3 font-semibold">${p.judul_kegiatan}</td>
                <td class="p-3">${p.nomor_dokumen || '-'}</td>
                <td class="p-3">${p.keterangan || '-'}</td>
                <td class="p-3">${p.link_dokumen ? `<a href="${p.link_dokumen}" target="_blank" class="text-emerald-600 font-semibold underline">Buka Drive</a>` : '-'}</td>
                <td class="p-3 text-right space-x-2">
                  <button onclick='editPekerjaanKS(${JSON.stringify(p)})' class="text-blue-600 hover:underline font-semibold">Edit</button>
                  <button onclick="deleteRecord('pekerjaan_ks', '${p.id}')" class="text-rose-600 hover:underline font-semibold">Hapus</button>
                </td>
              </tr>
            `).join('')}
        </tbody>
      </table>
    </div>
  `;
}

async function addPekerjaanKS(e) {
  e.preventDefault();
  const { error } = await supabaseClient.from('pekerjaan_ks').insert({
    kategori: document.getElementById('pks-kat').value,
    judul_kegiatan: document.getElementById('pks-judul').value,
    nomor_dokumen: document.getElementById('pks-nomor').value,
    tanggal: document.getElementById('pks-tgl').value,
    link_dokumen: document.getElementById('pks-link').value,
    keterangan: document.getElementById('pks-ket').value
  });
  if (error) return showToast('Gagal menyimpan: ' + error.message, true);
  showToast('Pekerjaan Kepala Sekolah tersimpan');
  await navigate('pekerjaan_ks');
}

function editPekerjaanKS(p) {
  openEditModal('Edit Pekerjaan Kepala Sekolah', `
    <div>
      <label class="text-xs font-semibold text-slate-600">Kategori</label>
      <input id="edit-pks-kat" value="${p.kategori}" class="w-full mt-1 px-3 py-2 border rounded-lg text-xs" required />
    </div>
    <div>
      <label class="text-xs font-semibold text-slate-600">Judul Kegiatan</label>
      <input id="edit-pks-judul" value="${p.judul_kegiatan}" class="w-full mt-1 px-3 py-2 border rounded-lg text-xs" required />
    </div>
    <div class="grid grid-cols-2 gap-2">
      <div>
        <label class="text-xs font-semibold text-slate-600">Nomor SK / Surat</label>
        <input id="edit-pks-nomor" value="${p.nomor_dokumen || ''}" class="w-full mt-1 px-3 py-2 border rounded-lg text-xs" />
      </div>
      <div>
        <label class="text-xs font-semibold text-slate-600">Tanggal</label>
        <input type="date" id="edit-pks-tgl" value="${p.tanggal}" class="w-full mt-1 px-3 py-2 border rounded-lg text-xs" required />
      </div>
    </div>
    <div>
      <label class="text-xs font-semibold text-slate-600">Link Drive</label>
      <input id="edit-pks-link" value="${p.link_dokumen || ''}" class="w-full mt-1 px-3 py-2 border rounded-lg text-xs" />
    </div>
    <div>
      <label class="text-xs font-semibold text-slate-600">Keterangan</label>
      <input id="edit-pks-ket" value="${p.keterangan || ''}" class="w-full mt-1 px-3 py-2 border rounded-lg text-xs" />
    </div>
  `, async () => {
    await supabaseClient.from('pekerjaan_ks').update({
      kategori: document.getElementById('edit-pks-kat').value,
      judul_kegiatan: document.getElementById('edit-pks-judul').value,
      nomor_dokumen: document.getElementById('edit-pks-nomor').value,
      tanggal: document.getElementById('edit-pks-tgl').value,
      link_dokumen: document.getElementById('edit-pks-link').value,
      keterangan: document.getElementById('edit-pks-ket').value
    }).eq('id', p.id);
    closeEditModal();
    showToast('Agenda diperbarui');
    await navigate('pekerjaan_ks');
  });
}

async function renderSupervisiGuru(el) {
  const [{ data: guruList }, { data: supList }] = await Promise.all([
    supabaseClient.from('guru').select('*').order('nama_lengkap', { ascending: true }),
    supabaseClient.from('supervisi_guru').select('*').order('tanggal_supervisi', { ascending: false })
  ]);

  el.innerHTML = `
    <div class="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
      <h3 class="text-base font-bold text-slate-800 mb-4">Input Hasil Supervisi Akademik Guru</h3>
      <form onsubmit="addSupervisi(event)" class="grid grid-cols-1 md:grid-cols-4 gap-3 bg-slate-50 p-4 rounded-xl">
        <select id="sup-guru" class="px-3 py-2 border rounded-lg text-xs" required>
          <option value="">-- Pilih Guru yang Disupervisi --</option>
          ${(guruList || []).map(g => {
            const ket = g.jenis_guru === 'wali_kelas' ? `Wali Kelas ${g.kelas_ampu}` : g.mapel_ampu;
            return `<option value="${g.nama_lengkap}|${ket}">${g.nama_lengkap} (${ket})</option>`;
          }).join('')}
        </select>
        <input type="date" id="sup-tgl" class="px-3 py-2 border rounded-lg text-xs" required />
        <input type="number" id="sup-p1" min="0" max="100" placeholder="Skor Perencanaan (0-100)" class="px-3 py-2 border rounded-lg text-xs" required />
        <input type="number" id="sup-p2" min="0" max="100" placeholder="Skor Pelaksanaan (0-100)" class="px-3 py-2 border rounded-lg text-xs" required />
        <input type="number" id="sup-p3" min="0" max="100" placeholder="Skor Asesmen/Nilai (0-100)" class="px-3 py-2 border rounded-lg text-xs" required />
        <input id="sup-temuan" placeholder="Catatan Temuan" class="px-3 py-2 border rounded-lg text-xs" required />
        <input id="sup-rekom" placeholder="Rekomendasi Tindak Lanjut" class="px-3 py-2 border rounded-lg text-xs" required />
        <button type="submit" class="bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold py-2">Simpan Supervisi</button>
      </form>
    </div>

    <div class="bg-white p-6 rounded-xl border border-slate-200 shadow-sm overflow-x-auto">
      <table class="w-full text-left border-collapse text-xs">
        <thead>
          <tr class="bg-slate-100 text-slate-600 border-b">
            <th class="p-3">Tanggal</th>
            <th class="p-3">Nama Guru</th>
            <th class="p-3">Tugas</th>
            <th class="p-3">Rata-Rata</th>
            <th class="p-3">Catatan & Rekomendasi</th>
            <th class="p-3 text-right">Aksi</th>
          </tr>
        </thead>
        <tbody>
          ${(supList || []).length === 0 ? `<tr><td colspan="6" class="p-4 text-center text-slate-400">Belum ada data supervisi guru.</td></tr>` :
            supList.map(s => {
              const avg = ((Number(s.skor_perencanaan) + Number(s.skor_pelaksanaan) + Number(s.skor_penilaian)) / 3).toFixed(1);
              return `
                <tr class="border-b hover:bg-slate-50">
                  <td class="p-3">${s.tanggal_supervisi}</td>
                  <td class="p-3 font-semibold">${s.nama_guru}</td>
                  <td class="p-3">${s.keterangan_ampu}</td>
                  <td class="p-3"><span class="px-2 py-0.5 bg-emerald-100 text-emerald-800 rounded font-bold">${avg}</span></td>
                  <td class="p-3">${s.catatan_temuan} — <i>${s.rekomendasi}</i></td>
                  <td class="p-3 text-right space-x-2">
                    <button onclick='editSupervisi(${JSON.stringify(s)})' class="text-blue-600 hover:underline font-semibold">Edit</button>
                    <button onclick="deleteRecord('supervisi_guru', '${s.id}')" class="text-rose-600 hover:underline font-semibold">Hapus</button>
                  </td>
                </tr>
              `;
            }).join('')}
        </tbody>
      </table>
    </div>
  `;
}

async function addSupervisi(e) {
  e.preventDefault();
  const [nama_guru, keterangan_ampu] = document.getElementById('sup-guru').value.split('|');
  const { error } = await supabaseClient.from('supervisi_guru').insert({
    nama_guru,
    keterangan_ampu,
    tanggal_supervisi: document.getElementById('sup-tgl').value,
    skor_perencanaan: Number(document.getElementById('sup-p1').value),
    skor_pelaksanaan: Number(document.getElementById('sup-p2').value),
    skor_penilaian: Number(document.getElementById('sup-p3').value),
    catatan_temuan: document.getElementById('sup-temuan').value,
    rekomendasi: document.getElementById('sup-rekom').value
  });
  if (error) return showToast('Gagal menyimpan supervisi: ' + error.message, true);
  showToast('Data supervisi tersimpan');
  await navigate('supervisi_guru');
}

function editSupervisi(s) {
  openEditModal('Edit Hasil Supervisi Guru', `
    <div>
      <label class="text-xs font-semibold text-slate-600">Tanggal Supervisi</label>
      <input type="date" id="edit-sup-tgl" value="${s.tanggal_supervisi}" class="w-full mt-1 px-3 py-2 border rounded-lg text-xs" required />
    </div>
    <div class="grid grid-cols-3 gap-2">
      <div>
        <label class="text-xs font-semibold text-slate-600">Perencanaan</label>
        <input type="number" id="edit-sup-p1" value="${s.skor_perencanaan}" class="w-full mt-1 px-3 py-2 border rounded-lg text-xs" required />
      </div>
      <div>
        <label class="text-xs font-semibold text-slate-600">Pelaksanaan</label>
        <input type="number" id="edit-sup-p2" value="${s.skor_pelaksanaan}" class="w-full mt-1 px-3 py-2 border rounded-lg text-xs" required />
      </div>
      <div>
        <label class="text-xs font-semibold text-slate-600">Penilaian</label>
        <input type="number" id="edit-sup-p3" value="${s.skor_penilaian}" class="w-full mt-1 px-3 py-2 border rounded-lg text-xs" required />
      </div>
    </div>
    <div>
      <label class="text-xs font-semibold text-slate-600">Catatan Temuan</label>
      <input id="edit-sup-temuan" value="${s.catatan_temuan}" class="w-full mt-1 px-3 py-2 border rounded-lg text-xs" required />
    </div>
    <div>
      <label class="text-xs font-semibold text-slate-600">Rekomendasi</label>
      <input id="edit-sup-rekom" value="${s.rekomendasi}" class="w-full mt-1 px-3 py-2 border rounded-lg text-xs" required />
    </div>
  `, async () => {
    await supabaseClient.from('supervisi_guru').update({
      tanggal_supervisi: document.getElementById('edit-sup-tgl').value,
      skor_perencanaan: Number(document.getElementById('edit-sup-p1').value),
      skor_pelaksanaan: Number(document.getElementById('edit-sup-p2').value),
      skor_penilaian: Number(document.getElementById('edit-sup-p3').value),
      catatan_temuan: document.getElementById('edit-sup-temuan').value,
      rekomendasi: document.getElementById('edit-sup-rekom').value
    }).eq('id', s.id);
    closeEditModal();
    showToast('Data supervisi diperbarui');
    await navigate('supervisi_guru');
  });
}

// =========================================================================
// 8. MONITORING PEKERJAAN & JURNAL HARIAN GURU (SUPER ADMIN / KS)
// =========================================================================
async function renderMonitoringGuru(el) {
  let qJurnal = supabaseClient.from('jurnal_guru').select('*').order('tanggal', { ascending: false }).order('created_at', { ascending: false });
  let qPerangkat = supabaseClient.from('perangkat_pembelajaran').select('*').order('created_at', { ascending: false });
  let qNilai = supabaseClient.from('nilai_siswa').select('*, siswa(nama_lengkap, agama)');

  if (monitorKelasFilter !== 'ALL') {
    qJurnal = qJurnal.eq('kelas', Number(monitorKelasFilter));
    qPerangkat = qPerangkat.eq('kelas', Number(monitorKelasFilter));
    qNilai = qNilai.eq('kelas', Number(monitorKelasFilter));
  }

  const [{ data: jurnalList }, { data: perangkatList }, { data: nilaiList }] = await Promise.all([qJurnal, qPerangkat, qNilai]);

  el.innerHTML = `
    <div class="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-wrap items-center justify-between gap-3">
      <div class="flex items-center gap-2">
        <span class="text-xs font-bold text-slate-600">Filter Kelas:</span>
        <select onchange="monitorKelasFilter = this.value; navigate('monitoring_guru')" class="px-3 py-1.5 border rounded-lg text-xs font-semibold">
          <option value="ALL" ${monitorKelasFilter === 'ALL' ? 'selected' : ''}>Semua Kelas (1–6)</option>
          ${[1,2,3,4,5,6].map(k => `<option value="${k}" ${Number(monitorKelasFilter) === k ? 'selected' : ''}>Kelas ${k}</option>`).join('')}
        </select>
      </div>
      <span class="text-xs text-slate-500">Kepala Sekolah dapat memeriksa jurnal mengajar harian guru, perangkat ajar Google Drive, dan rekap nilai.</span>
    </div>

    <!-- 1. PEMERIKSAAN JURNAL MENGAJAR HARIAN GURU -->
    <div class="bg-white p-6 rounded-xl border border-slate-200 shadow-sm overflow-x-auto">
      <div class="flex justify-between items-center mb-3">
        <h3 class="text-sm font-bold text-slate-800">1. Pemeriksaan Jurnal Mengajar Harian Guru</h3>
        <span class="text-xs text-slate-500">Total: ${(jurnalList || []).length} Entri</span>
      </div>
      <table class="w-full text-left border-collapse text-xs">
        <thead>
          <tr class="bg-slate-100 text-slate-600 border-b">
            <th class="p-3">Tanggal & Jam</th>
            <th class="p-3">Guru & Kelas</th>
            <th class="p-3">Mapel & Materi Pokok</th>
            <th class="p-3">Kegiatan & Refleksi</th>
            <th class="p-3">Catatan KS</th>
            <th class="p-3">Status Pemeriksaan</th>
          </tr>
        </thead>
        <tbody>
          ${(jurnalList || []).length === 0 ? `<tr><td colspan="6" class="p-4 text-center text-slate-400">Belum ada jurnal harian yang ditulis guru.</td></tr>` :
            jurnalList.map(j => `
              <tr class="border-b hover:bg-slate-50 align-top">
                <td class="p-3 whitespace-nowrap">
                  <div class="font-semibold">${j.tanggal}</div>
                  <div class="text-[11px] text-slate-500">Jam ke: ${j.jam_ke || '-'}</div>
                </td>
                <td class="p-3">
                  <div class="font-semibold">${j.guru_nama}</div>
                  <span class="inline-block mt-0.5 px-2 py-0.5 bg-slate-200 rounded text-[11px] font-bold">Kelas ${j.kelas}</span>
                </td>
                <td class="p-3">
                  <div class="font-bold text-emerald-700">${j.mata_pelajaran}</div>
                  <div class="mt-0.5">${j.materi_pokok}</div>
                </td>
                <td class="p-3 max-w-xs">
                  <p>${j.kegiatan_pembelajaran}</p>
                  ${j.catatan_refleksi ? `<p class="mt-1 text-[11px] text-slate-500 italic">Refleksi: ${j.catatan_refleksi}</p>` : ''}
                </td>
                <td class="p-3">
                  <div class="text-[11px] text-slate-700 mb-1">${j.catatan_ks || '<span class="text-slate-400 italic">Belum ada catatan</span>'}</div>
                  <button onclick='beriCatatanJurnalKS(${JSON.stringify(j)})' class="text-blue-600 hover:underline font-semibold text-[11px]">+ Tulis Catatan</button>
                </td>
                <td class="p-3">
                  <select onchange="verifikasiJurnal('${j.id}', this.value)" class="px-2 py-1 border rounded text-xs font-semibold">
                    <option value="Menunggu Pemeriksaan" ${j.status_verifikasi === 'Menunggu Pemeriksaan' ? 'selected' : ''}>Menunggu Pemeriksaan</option>
                    <option value="Sudah Diperiksa" ${j.status_verifikasi === 'Sudah Diperiksa' ? 'selected' : ''}>Sudah Diperiksa</option>
                    <option value="Perlu Tindak Lanjut" ${j.status_verifikasi === 'Perlu Tindak Lanjut' ? 'selected' : ''}>Perlu Tindak Lanjut</option>
                  </select>
                </td>
              </tr>
            `).join('')}
        </tbody>
      </table>
    </div>

    <!-- 2. PERANGKAT PEMBELAJARAN GURU -->
    <div class="bg-white p-6 rounded-xl border border-slate-200 shadow-sm overflow-x-auto">
      <h3 class="text-sm font-bold text-slate-800 mb-3">2. Perangkat Pembelajaran Guru (Google Drive)</h3>
      <table class="w-full text-left border-collapse text-xs">
        <thead>
          <tr class="bg-slate-100 text-slate-600 border-b">
            <th class="p-3">Kelas</th>
            <th class="p-3">Nama Guru</th>
            <th class="p-3">Dokumen & Mapel</th>
            <th class="p-3">Link Google Drive</th>
            <th class="p-3">Status Verifikasi</th>
          </tr>
        </thead>
        <tbody>
          ${(perangkatList || []).length === 0 ? `<tr><td colspan="5" class="p-4 text-center text-slate-400">Belum ada perangkat pembelajaran.</td></tr>` :
            perangkatList.map(p => `
              <tr class="border-b hover:bg-slate-50">
                <td class="p-3 font-bold">Kelas ${p.kelas}</td>
                <td class="p-3">${p.guru_nama}</td>
                <td class="p-3">${p.jenis_dokumen} — <b>${p.mata_pelajaran}</b></td>
                <td class="p-3">
                  <a href="${p.link_drive}" target="_blank" class="inline-flex items-center gap-1 bg-blue-600 hover:bg-blue-700 text-white px-3 py-1 rounded-lg font-semibold">
                    <i data-lucide="external-link" class="w-3.5 h-3.5"></i> Buka Drive
                  </a>
                </td>
                <td class="p-3">
                  <select onchange="verifikasiPerangkat('${p.id}', this.value)" class="px-2 py-1 border rounded text-xs font-semibold">
                    <option value="Menunggu Pemeriksaan" ${p.status_verifikasi === 'Menunggu Pemeriksaan' ? 'selected' : ''}>Menunggu Pemeriksaan</option>
                    <option value="Sudah Diperiksa" ${p.status_verifikasi === 'Sudah Diperiksa' ? 'selected' : ''}>Sudah Diperiksa</option>
                    <option value="Perlu Revisi" ${p.status_verifikasi === 'Perlu Revisi' ? 'selected' : ''}>Perlu Revisi</option>
                  </select>
                </td>
              </tr>
            `).join('')}
        </tbody>
      </table>
    </div>

    <!-- 3. REKAPITULASI NILAI SISWA -->
    <div class="bg-white p-6 rounded-xl border border-slate-200 shadow-sm overflow-x-auto">
      <h3 class="text-sm font-bold text-slate-800 mb-3">3. Rekapitulasi Nilai Siswa</h3>
      <table class="w-full text-left border-collapse text-xs">
        <thead>
          <tr class="bg-slate-100 text-slate-600 border-b">
            <th class="p-3">Kelas</th>
            <th class="p-3">Nama Siswa</th>
            <th class="p-3">Agama</th>
            <th class="p-3">Mata Pelajaran</th>
            <th class="p-3 text-center">Nilai Akhir</th>
          </tr>
        </thead>
        <tbody>
          ${(nilaiList || []).length === 0 ? `<tr><td colspan="5" class="p-4 text-center text-slate-400">Belum ada data nilai siswa.</td></tr>` :
            nilaiList.map(n => `
              <tr class="border-b hover:bg-slate-50">
                <td class="p-3 font-bold">Kelas ${n.kelas}</td>
                <td class="p-3">${n.siswa ? n.siswa.nama_lengkap : '-'}</td>
                <td class="p-3">${n.siswa ? n.siswa.agama : '-'}</td>
                <td class="p-3 font-semibold">${n.mata_pelajaran}</td>
                <td class="p-3 text-center font-bold text-emerald-700">${n.nilai_akhir}</td>
              </tr>
            `).join('')}
        </tbody>
      </table>
    </div>
  `;
}

async function verifikasiJurnal(id, status) {
  await supabaseClient.from('jurnal_guru').update({ status_verifikasi: status }).eq('id', id);
  showToast(`Status jurnal diperbarui: ${status}`);
}

function beriCatatanJurnalKS(j) {
  openEditModal('Catatan Pemeriksaan Jurnal Kepala Sekolah', `
    <div>
      <label class="text-xs font-semibold text-slate-600">Guru & Tanggal</label>
      <p class="text-xs font-bold text-slate-800 mt-1">${j.guru_nama} — Kelas ${j.kelas} (${j.tanggal})</p>
    </div>
    <div>
      <label class="text-xs font-semibold text-slate-600">Catatan / Arahan Kepala Sekolah</label>
      <textarea id="edit-jurnal-ks-note" rows="3" placeholder="Tuliskan catatan apresiasi atau arahan tindak lanjut..." class="w-full mt-1 px-3 py-2 border rounded-lg text-xs">${j.catatan_ks || ''}</textarea>
    </div>
  `, async () => {
    await supabaseClient.from('jurnal_guru').update({
      catatan_ks: document.getElementById('edit-jurnal-ks-note').value,
      status_verifikasi: 'Sudah Diperiksa'
    }).eq('id', j.id);
    closeEditModal();
    showToast('Catatan pemeriksaan jurnal disimpan');
    await navigate('monitoring_guru');
  });
}

async function verifikasiPerangkat(id, status) {
  await supabaseClient.from('perangkat_pembelajaran').update({ status_verifikasi: status }).eq('id', id);
  showToast(`Status verifikasi diperbarui: ${status}`);
}

// =========================================================================
// 9. MODUL JURNAL MENGAJAR HARIAN GURU (WALI KELAS & GURU MAPEL)
// =========================================================================
async function renderJurnalGuru(el, lockedKelas, lockedMapel) {
  const { data: jurnalList } = await supabaseClient
    .from('jurnal_guru')
    .select('*')
    .eq('guru_id', currentUser.id)
    .order('tanggal', { ascending: false })
    .order('created_at', { ascending: false });

  const today = new Date().toISOString().split('T')[0];

  el.innerHTML = `
    <div class="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
      <h3 class="text-sm font-bold text-slate-800 mb-3">Tulis Jurnal Mengajar Harian</h3>
      <form onsubmit="addJurnalGuru(event, ${lockedKelas}, ${lockedMapel ? `'${lockedMapel}'` : 'null'})" class="grid grid-cols-1 md:grid-cols-4 gap-3 bg-slate-50 p-4 rounded-xl">
        <div>
          <label class="text-[11px] font-semibold text-slate-600">Tanggal Mengajar</label>
          <input type="date" id="jr-tgl" value="${today}" class="w-full mt-1 px-3 py-2 border rounded-lg text-xs" required />
        </div>
        <div>
          <label class="text-[11px] font-semibold text-slate-600">Jam Pelajaran Ke-</label>
          <input id="jr-jam" placeholder="Contoh: 1 - 3" class="w-full mt-1 px-3 py-2 border rounded-lg text-xs" required />
        </div>
        ${lockedKelas ? `
          <div>
            <label class="text-[11px] font-semibold text-slate-600">Mata Pelajaran</label>
            <input id="jr-mapel" placeholder="Contoh: Matematika / IPAS" class="w-full mt-1 px-3 py-2 border rounded-lg text-xs" required />
          </div>
          <div>
            <label class="text-[11px] font-semibold text-slate-600">Kelas</label>
            <input value="Kelas ${lockedKelas}" disabled class="w-full mt-1 px-3 py-2 border bg-slate-200 text-slate-600 rounded-lg text-xs font-semibold" />
          </div>
        ` : `
          <div>
            <label class="text-[11px] font-semibold text-slate-600">Pilih Kelas</label>
            <select id="jr-kelas" class="w-full mt-1 px-3 py-2 border rounded-lg text-xs font-semibold" required>
              ${[1,2,3,4,5,6].map(k => `<option value="${k}">Kelas ${k}</option>`).join('')}
            </select>
          </div>
          <div>
            <label class="text-[11px] font-semibold text-slate-600">Mata Pelajaran</label>
            <input value="${lockedMapel}" disabled class="w-full mt-1 px-3 py-2 border bg-slate-200 text-slate-600 rounded-lg text-xs font-semibold" />
          </div>
        `}
        <div class="md:col-span-4">
          <label class="text-[11px] font-semibold text-slate-600">Materi Pokok / Tujuan Pembelajaran (TP)</label>
          <input id="jr-materi" placeholder="Tuliskan materi pokok atau TP yang diajarkan hari ini" class="w-full mt-1 px-3 py-2 border rounded-lg text-xs" required />
        </div>
        <div class="md:col-span-2">
          <label class="text-[11px] font-semibold text-slate-600">Uraian Kegiatan Pembelajaran</label>
          <textarea id="jr-kegiatan" rows="2" placeholder="Ringkasan kegiatan pendahuluan, inti, dan penutup..." class="w-full mt-1 px-3 py-2 border rounded-lg text-xs" required></textarea>
        </div>
        <div class="md:col-span-2">
          <label class="text-[11px] font-semibold text-slate-600">Catatan / Refleksi & Kendala Siswa (Opsional)</label>
          <textarea id="jr-refleksi" rows="2" placeholder="Misal: 2 siswa perlu pendampingan tambahan, alat peraga berfungsi baik..." class="w-full mt-1 px-3 py-2 border rounded-lg text-xs"></textarea>
        </div>
        <div class="md:col-span-4 flex justify-end">
          <button type="submit" class="bg-emerald-600 hover:bg-emerald-700 text-white px-5 py-2.5 rounded-lg text-xs font-semibold">
            + Simpan & Kirim Jurnal ke Kepala Sekolah
          </button>
        </div>
      </form>
    </div>

    <div class="bg-white p-6 rounded-xl border border-slate-200 shadow-sm overflow-x-auto">
      <h3 class="text-sm font-bold text-slate-800 mb-3">Riwayat Jurnal Mengajar Harian Anda</h3>
      <table class="w-full text-left border-collapse text-xs">
        <thead>
          <tr class="bg-slate-100 text-slate-600 border-b">
            <th class="p-3">Tanggal & Jam</th>
            ${!lockedKelas ? '<th class="p-3">Kelas</th>' : ''}
            <th class="p-3">Mata Pelajaran</th>
            <th class="p-3">Materi Pokok</th>
            <th class="p-3">Kegiatan & Refleksi</th>
            <th class="p-3">Status & Catatan KS</th>
            <th class="p-3 text-right no-print">Aksi</th>
          </tr>
        </thead>
        <tbody>
          ${(jurnalList || []).length === 0 ? `<tr><td colspan="7" class="p-4 text-center text-slate-400">Belum ada jurnal mengajar harian yang ditulis.</td></tr>` :
            jurnalList.map(j => {
              const badgeColor = j.status_verifikasi === 'Sudah Diperiksa'
                ? 'bg-emerald-100 text-emerald-800'
                : (j.status_verifikasi === 'Perlu Tindak Lanjut' ? 'bg-rose-100 text-rose-800' : 'bg-amber-100 text-amber-800');
              return `
                <tr class="border-b hover:bg-slate-50 align-top">
                  <td class="p-3 whitespace-nowrap">
                    <div class="font-semibold">${j.tanggal}</div>
                    <div class="text-[11px] text-slate-500">Jam ke: ${j.jam_ke || '-'}</div>
                  </td>
                  ${!lockedKelas ? `<td class="p-3 font-bold">Kelas ${j.kelas}</td>` : ''}
                  <td class="p-3 font-semibold">${j.mata_pelajaran}</td>
                  <td class="p-3">${j.materi_pokok}</td>
                  <td class="p-3 max-w-xs">
                    <p>${j.kegiatan_pembelajaran}</p>
                    ${j.catatan_refleksi ? `<p class="mt-1 text-[11px] text-slate-500 italic">Refleksi: ${j.catatan_refleksi}</p>` : ''}
                  </td>
                  <td class="p-3">
                    <span class="px-2 py-0.5 rounded font-semibold ${badgeColor}">${j.status_verifikasi}</span>
                    ${j.catatan_ks ? `<p class="mt-1 text-[11px] text-blue-700 bg-blue-50 p-1.5 rounded"><b>KS:</b> ${j.catatan_ks}</p>` : ''}
                  </td>
                  <td class="p-3 text-right space-x-2 whitespace-nowrap no-print">
                    <button onclick='editJurnalGuru(${JSON.stringify(j)})' class="text-blue-600 hover:underline font-semibold">Edit</button>
                    <button onclick="deleteRecord('jurnal_guru', '${j.id}')" class="text-rose-600 hover:underline font-semibold">Hapus</button>
                  </td>
                </tr>
              `;
            }).join('')}
        </tbody>
      </table>
    </div>
  `;
}

async function addJurnalGuru(e, lockedKelas, lockedMapel) {
  e.preventDefault();
  const kelas = lockedKelas || parseInt(document.getElementById('jr-kelas').value);
  const mapel = lockedMapel || document.getElementById('jr-mapel').value;

  const { error } = await supabaseClient.from('jurnal_guru').insert({
    guru_id: currentUser.id,
    guru_nama: currentUser.name,
    kelas: kelas,
    tanggal: document.getElementById('jr-tgl').value,
    jam_ke: document.getElementById('jr-jam').value,
    mata_pelajaran: mapel,
    materi_pokok: document.getElementById('jr-materi').value,
    kegiatan_pembelajaran: document.getElementById('jr-kegiatan').value,
    catatan_refleksi: document.getElementById('jr-refleksi').value
  });

  if (error) return showToast('Gagal menyimpan jurnal: ' + error.message, true);
  showToast('Jurnal mengajar harian berhasil dikirim ke Kepala Sekolah');
  await navigate(currentTab);
}

function editJurnalGuru(j) {
  openEditModal('Edit Jurnal Mengajar Harian', `
    <div class="grid grid-cols-2 gap-2">
      <div>
        <label class="text-xs font-semibold text-slate-600">Tanggal</label>
        <input type="date" id="edit-jr-tgl" value="${j.tanggal}" class="w-full mt-1 px-3 py-2 border rounded-lg text-xs" required />
      </div>
      <div>
        <label class="text-xs font-semibold text-slate-600">Jam Ke-</label>
        <input id="edit-jr-jam" value="${j.jam_ke || ''}" class="w-full mt-1 px-3 py-2 border rounded-lg text-xs" required />
      </div>
    </div>
    <div>
      <label class="text-xs font-semibold text-slate-600">Materi Pokok / TP</label>
      <input id="edit-jr-materi" value="${j.materi_pokok}" class="w-full mt-1 px-3 py-2 border rounded-lg text-xs" required />
    </div>
    <div>
      <label class="text-xs font-semibold text-slate-600">Kegiatan Pembelajaran</label>
      <textarea id="edit-jr-kegiatan" rows="3" class="w-full mt-1 px-3 py-2 border rounded-lg text-xs" required>${j.kegiatan_pembelajaran}</textarea>
    </div>
    <div>
      <label class="text-xs font-semibold text-slate-600">Catatan / Refleksi</label>
      <textarea id="edit-jr-refleksi" rows="2" class="w-full mt-1 px-3 py-2 border rounded-lg text-xs">${j.catatan_refleksi || ''}</textarea>
    </div>
  `, async () => {
    await supabaseClient.from('jurnal_guru').update({
      tanggal: document.getElementById('edit-jr-tgl').value,
      jam_ke: document.getElementById('edit-jr-jam').value,
      materi_pokok: document.getElementById('edit-jr-materi').value,
      kegiatan_pembelajaran: document.getElementById('edit-jr-kegiatan').value,
      catatan_refleksi: document.getElementById('edit-jr-refleksi').value
    }).eq('id', j.id);
    closeEditModal();
    showToast('Jurnal mengajar diperbarui');
    await navigate(currentTab);
  });
}

// =========================================================================
// 10. MODUL WALI KELAS (SISWA, PRESENSI, PERANGKAT + KKTP, NILAI)
// =========================================================================
async function renderSiswaKelas(el, kelas) {
  const { data: siswaKelas } = await supabaseClient
    .from('siswa')
    .select('*')
    .eq('kelas', kelas)
    .order('nama_lengkap', { ascending: true });

  el.innerHTML = `
    <div class="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
      <h3 class="text-sm font-bold text-slate-800 mb-3">Tambah Siswa Baru ke Kelas ${kelas}</h3>
      <form onsubmit="addSiswa(event, ${kelas})" class="grid grid-cols-1 md:grid-cols-6 gap-2.5 bg-slate-50 p-3 rounded-lg">
        <input id="s-nisn" placeholder="NISN Siswa" class="px-3 py-2 border rounded-lg text-xs" required />
        <input id="s-nama" placeholder="Nama Lengkap Siswa" class="px-3 py-2 border rounded-lg text-xs" required />
        <select id="s-jk" class="px-3 py-2 border rounded-lg text-xs">
          <option value="L">Laki-laki (L)</option>
          <option value="P">Perempuan (P)</option>
        </select>
        <select id="s-agama" class="px-3 py-2 border rounded-lg text-xs font-semibold">
          <option value="Islam">Islam</option>
          <option value="Kristen">Kristen</option>
          <option value="Katolik">Katolik</option>
          <option value="Hindu">Hindu</option>
          <option value="Buddha">Buddha</option>
          <option value="Khonghucu">Khonghucu</option>
        </select>
        <input id="s-wali" placeholder="Nama Orang Tua/Wali" class="px-3 py-2 border rounded-lg text-xs" />
        <button type="submit" class="bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold py-2">+ Simpan Siswa</button>
      </form>
    </div>

    <div class="bg-white p-6 rounded-xl border border-slate-200 shadow-sm overflow-x-auto">
      <table class="w-full text-left border-collapse text-xs">
        <thead>
          <tr class="bg-slate-100 text-slate-600 border-b">
            <th class="p-3">No</th>
            <th class="p-3">NISN</th>
            <th class="p-3">Nama Lengkap</th>
            <th class="p-3">L/P</th>
            <th class="p-3">Agama</th>
            <th class="p-3">Orang Tua/Wali</th>
            <th class="p-3 text-right">Aksi</th>
          </tr>
        </thead>
        <tbody>
          ${(siswaKelas || []).length === 0 ? `<tr><td colspan="7" class="p-4 text-center text-slate-400">Belum ada siswa di Kelas ${kelas}.</td></tr>` :
            siswaKelas.map((s, idx) => `
              <tr class="border-b hover:bg-slate-50">
                <td class="p-3">${idx + 1}</td>
                <td class="p-3">${s.nisn}</td>
                <td class="p-3 font-semibold">${s.nama_lengkap}</td>
                <td class="p-3">${s.jenis_kelamin}</td>
                <td class="p-3"><span class="px-2 py-0.5 bg-amber-100 text-amber-800 rounded font-medium">${s.agama}</span></td>
                <td class="p-3">${s.nama_wali || '-'}</td>
                <td class="p-3 text-right space-x-2">
                  <button onclick='editSiswa(${JSON.stringify(s)}, false)' class="text-blue-600 hover:underline font-semibold">Edit</button>
                  <button onclick="deleteRecord('siswa', '${s.id}')" class="text-rose-600 hover:underline font-semibold">Hapus</button>
                </td>
              </tr>
            `).join('')}
        </tbody>
      </table>
    </div>
  `;
}

async function addSiswa(e, lockedKelas) {
  e.preventDefault();
  const kelas = lockedKelas || parseInt(document.getElementById('s-kelas').value);
  const { error } = await supabaseClient.from('siswa').insert({
    nisn: document.getElementById('s-nisn').value,
    nama_lengkap: document.getElementById('s-nama').value,
    jenis_kelamin: document.getElementById('s-jk').value,
    agama: document.getElementById('s-agama').value,
    kelas: kelas,
    nama_wali: document.getElementById('s-wali').value
  });
  if (error) return showToast('Gagal menyimpan siswa: ' + error.message, true);
  showToast('Data siswa berhasil ditambahkan');
  await navigate(currentTab);
}

function editSiswa(s, allowChangeKelas) {
  openEditModal('Edit Biodata Siswa', `
    <div>
      <label class="text-xs font-semibold text-slate-600">NISN</label>
      <input id="edit-s-nisn" value="${s.nisn}" class="w-full mt-1 px-3 py-2 border rounded-lg text-xs" required />
    </div>
    <div>
      <label class="text-xs font-semibold text-slate-600">Nama Lengkap</label>
      <input id="edit-s-nama" value="${s.nama_lengkap}" class="w-full mt-1 px-3 py-2 border rounded-lg text-xs" required />
    </div>
    <div class="grid grid-cols-2 gap-2">
      <div>
        <label class="text-xs font-semibold text-slate-600">Jenis Kelamin</label>
        <select id="edit-s-jk" class="w-full mt-1 px-3 py-2 border rounded-lg text-xs">
          <option value="L" ${s.jenis_kelamin === 'L' ? 'selected' : ''}>Laki-laki (L)</option>
          <option value="P" ${s.jenis_kelamin === 'P' ? 'selected' : ''}>Perempuan (P)</option>
        </select>
      </div>
      <div>
        <label class="text-xs font-semibold text-slate-600">Agama</label>
        <select id="edit-s-agama" class="w-full mt-1 px-3 py-2 border rounded-lg text-xs">
          ${['Islam','Kristen','Katolik','Hindu','Buddha','Khonghucu'].map(a => `<option value="${a}" ${s.agama === a ? 'selected' : ''}>${a}</option>`).join('')}
        </select>
      </div>
    </div>
    ${allowChangeKelas ? `
      <div>
        <label class="text-xs font-semibold text-slate-600">Kelas</label>
        <select id="edit-s-kelas" class="w-full mt-1 px-3 py-2 border rounded-lg text-xs">
          ${[1,2,3,4,5,6].map(k => `<option value="${k}" ${s.kelas === k ? 'selected' : ''}>Kelas ${k}</option>`).join('')}
        </select>
      </div>
    ` : ''}
    <div>
      <label class="text-xs font-semibold text-slate-600">Nama Orang Tua / Wali</label>
      <input id="edit-s-wali" value="${s.nama_wali || ''}" class="w-full mt-1 px-3 py-2 border rounded-lg text-xs" />
    </div>
  `, async () => {
    const payload = {
      nisn: document.getElementById('edit-s-nisn').value,
      nama_lengkap: document.getElementById('edit-s-nama').value,
      jenis_kelamin: document.getElementById('edit-s-jk').value,
      agama: document.getElementById('edit-s-agama').value,
      nama_wali: document.getElementById('edit-s-wali').value
    };
    if (allowChangeKelas) payload.kelas = parseInt(document.getElementById('edit-s-kelas').value);

    await supabaseClient.from('siswa').update(payload).eq('id', s.id);
    closeEditModal();
    showToast('Biodata siswa diperbarui');
    await navigate(currentTab);
  });
}

async function renderPresensiKelas(el, kelas) {
  const [{ data: siswaKelas }, { data: presensiList }] = await Promise.all([
    supabaseClient.from('siswa').select('*').eq('kelas', kelas).order('nama_lengkap', { ascending: true }),
    supabaseClient.from('presensi_siswa').select('*, siswa(nama_lengkap)').eq('kelas', kelas).order('tanggal', { ascending: false })
  ]);

  const today = new Date().toISOString().split('T')[0];

  el.innerHTML = `
    <div class="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
      <div class="flex flex-wrap items-center justify-between gap-3 mb-4">
        <h3 class="text-sm font-bold text-slate-800">Input / Edit Presensi Harian — Kelas ${kelas}</h3>
        <input type="date" id="presensi-tanggal" value="${today}" class="px-3 py-2 border rounded-lg text-xs font-semibold" />
      </div>
      ${(siswaKelas || []).length === 0 ? `<p class="text-xs text-slate-400">Tambahkan data siswa terlebih dahulu sebelum mengisi presensi.</p>` : `
        <form onsubmit="simpanPresensi(event, ${kelas})">
          <table class="w-full text-left border-collapse text-xs">
            <thead>
              <tr class="bg-slate-100 text-slate-600 border-b">
                <th class="p-3">Nama Siswa</th>
                <th class="p-3">Status Kehadiran</th>
              </tr>
            </thead>
            <tbody>
              ${siswaKelas.map(s => `
                <tr class="border-b">
                  <td class="p-3 font-semibold">${s.nama_lengkap}</td>
                  <td class="p-3 flex gap-4">
                    <label class="flex items-center gap-1"><input type="radio" name="abs-${s.id}" value="H" checked /> Hadir (H)</label>
                    <label class="flex items-center gap-1 text-amber-600"><input type="radio" name="abs-${s.id}" value="S" /> Sakit (S)</label>
                    <label class="flex items-center gap-1 text-blue-600"><input type="radio" name="abs-${s.id}" value="I" /> Izin (I)</label>
                    <label class="flex items-center gap-1 text-rose-600"><input type="radio" name="abs-${s.id}" value="A" /> Alpa (A)</label>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
          <div class="mt-4 flex justify-end">
            <button type="submit" class="bg-emerald-600 text-white px-5 py-2 rounded-lg text-xs font-semibold">Simpan Presensi</button>
          </div>
        </form>
      `}
    </div>

    <div class="bg-white p-6 rounded-xl border border-slate-200 shadow-sm overflow-x-auto">
      <h3 class="text-sm font-bold text-slate-800 mb-3">Riwayat Presensi Siswa Kelas ${kelas}</h3>
      <table class="w-full text-left border-collapse text-xs">
        <thead>
          <tr class="bg-slate-100 text-slate-600 border-b">
            <th class="p-3">Tanggal</th>
            <th class="p-3">Nama Siswa</th>
            <th class="p-3">Status</th>
            <th class="p-3 text-right">Aksi</th>
          </tr>
        </thead>
        <tbody>
          ${(presensiList || []).length === 0 ? `<tr><td colspan="4" class="p-4 text-center text-slate-400">Belum ada riwayat presensi.</td></tr>` :
            presensiList.map(p => `
              <tr class="border-b hover:bg-slate-50">
                <td class="p-3">${p.tanggal}</td>
                <td class="p-3 font-semibold">${p.siswa ? p.siswa.nama_lengkap : '-'}</td>
                <td class="p-3 font-bold">${p.status}</td>
                <td class="p-3 text-right space-x-2">
                  <button onclick='editPresensiItem(${JSON.stringify(p)})' class="text-blue-600 hover:underline font-semibold">Edit</button>
                  <button onclick="deleteRecord('presensi_siswa', '${p.id}')" class="text-rose-600 hover:underline font-semibold">Hapus</button>
                </td>
              </tr>
            `).join('')}
        </tbody>
      </table>
    </div>
  `;
}

async function simpanPresensi(e, kelas) {
  e.preventDefault();
  const tanggal = document.getElementById('presensi-tanggal').value;
  const { data: siswaKelas } = await supabaseClient.from('siswa').select('id').eq('kelas', kelas);

  const records = (siswaKelas || []).map(s => ({
    siswa_id: s.id,
    kelas: kelas,
    tanggal: tanggal,
    status: document.querySelector(`input[name="abs-${s.id}"]:checked`).value
  }));

  const { error } = await supabaseClient.from('presensi_siswa').upsert(records, { onConflict: 'siswa_id,tanggal' });
  if (error) return showToast('Gagal menyimpan presensi: ' + error.message, true);
  showToast('Presensi harian tersimpan');
  await navigate('presensi_kelas');
}

function editPresensiItem(p) {
  openEditModal('Edit Status Kehadiran Siswa', `
    <div>
      <label class="text-xs font-semibold text-slate-600">Status Kehadiran (${p.tanggal})</label>
      <select id="edit-pres-status" class="w-full mt-1 px-3 py-2 border rounded-lg text-xs">
        <option value="H" ${p.status === 'H' ? 'selected' : ''}>Hadir (H)</option>
        <option value="S" ${p.status === 'S' ? 'selected' : ''}>Sakit (S)</option>
        <option value="I" ${p.status === 'I' ? 'selected' : ''}>Izin (I)</option>
        <option value="A" ${p.status === 'A' ? 'selected' : ''}>Alpa (A)</option>
      </select>
    </div>
  `, async () => {
    await supabaseClient.from('presensi_siswa').update({
      status: document.getElementById('edit-pres-status').value
    }).eq('id', p.id);
    closeEditModal();
    showToast('Status presensi diperbarui');
    await navigate('presensi_kelas');
  });
}

async function renderPerangkatKelas(el, kelas) {
  const { data: list } = await supabaseClient.from('perangkat_pembelajaran').select('*').eq('kelas', kelas).order('created_at', { ascending: false });

  el.innerHTML = `
    <div class="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
      <h3 class="text-sm font-bold text-slate-800 mb-3">Unggah Link Google Drive Perangkat Pembelajaran (Kelas ${kelas})</h3>
      <form onsubmit="addPerangkat(event, ${kelas}, null)" class="grid grid-cols-1 md:grid-cols-5 gap-3 bg-slate-50 p-4 rounded-xl">
        <select id="pp-jenis" class="px-3 py-2 border rounded-lg text-xs font-semibold">
          <option value="Modul Ajar / RPP">Modul Ajar / RPP</option>
          <option value="TP / ATP">TP / ATP</option>
          <option value="Prota & Promes">Prota & Promes</option>
          <option value="KKTP">KKTP (Kriteria Ketercapaian TP)</option>
        </select>
        <input id="pp-mapel" placeholder="Mata Pelajaran" class="px-3 py-2 border rounded-lg text-xs" required />
        <input id="pp-sem" value="Genap 2026/2027" class="px-3 py-2 border rounded-lg text-xs" required />
        <input type="url" id="pp-link" placeholder="https://drive.google.com/..." class="px-3 py-2 border rounded-lg text-xs" required />
        <button type="submit" class="bg-emerald-600 text-white rounded-lg text-xs font-semibold py-2">+ Kirim ke KS</button>
      </form>
    </div>
    ${renderTablePerangkat(list || [], false)}
  `;
}

async function renderNilaiKelas(el, kelas) {
  const [{ data: siswaKelas }, { data: nilaiKelas }] = await Promise.all([
    supabaseClient.from('siswa').select('*').eq('kelas', kelas).order('nama_lengkap', { ascending: true }),
    supabaseClient.from('nilai_siswa').select('*, siswa(nama_lengkap, agama)').eq('kelas', kelas)
  ]);

  el.innerHTML = `
    <div class="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
      <h3 class="text-sm font-bold text-slate-800 mb-3">Input Nilai Siswa — Kelas ${kelas}</h3>
      <form onsubmit="addNilai(event, ${kelas}, null)" class="grid grid-cols-1 md:grid-cols-8 gap-2 bg-slate-50 p-3 rounded-xl">
        <select id="n-siswa" class="md:col-span-2 px-3 py-2 border rounded-lg text-xs" required>
          <option value="">-- Pilih Siswa Kelas ${kelas} --</option>
          ${(siswaKelas || []).map(s => `<option value="${s.id}">${s.nama_lengkap}</option>`).join('')}
        </select>
        <select id="n-mapel" class="px-3 py-2 border rounded-lg text-xs">
          <option value="Pendidikan Pancasila">Pend. Pancasila</option>
          <option value="Bahasa Indonesia">Bahasa Indonesia</option>
          <option value="Matematika">Matematika</option>
          <option value="IPAS">IPAS</option>
          <option value="Seni Budaya">Seni Budaya</option>
        </select>
        <input type="number" id="n-tp1" min="0" max="100" placeholder="TP 1" class="px-2 py-2 border rounded-lg text-xs" required />
        <input type="number" id="n-tp2" min="0" max="100" placeholder="TP 2" class="px-2 py-2 border rounded-lg text-xs" required />
        <input type="number" id="n-tp3" min="0" max="100" placeholder="TP 3" class="px-2 py-2 border rounded-lg text-xs" required />
        <input type="number" id="n-slm" min="0" max="100" placeholder="Sumatif LM" class="px-2 py-2 border rounded-lg text-xs" required />
        <input type="number" id="n-sas" min="0" max="100" placeholder="SAS" class="px-2 py-2 border rounded-lg text-xs" required />
        <button type="submit" class="md:col-span-8 bg-emerald-600 text-white rounded-lg text-xs font-semibold py-2 mt-1">Simpan Nilai</button>
      </form>
    </div>
    ${renderTableNilai(nilaiKelas || [], `Kelas_${kelas}`)}
  `;
}

// =========================================================================
// 11. MODUL GURU MAPEL PJOK & GURU AGAMA
// =========================================================================
function renderSelectorKelasMapel() {
  return `
    <div class="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-wrap items-center justify-between gap-3">
      <div class="flex items-center gap-2">
        <span class="text-xs font-bold text-slate-700">Pilih Jenjang Kelas:</span>
        <div class="flex gap-1.5">
          ${[1,2,3,4,5,6].map(k => `
            <button onclick="selectedMapelKelas = ${k}; navigate('${currentTab}')"
              class="px-3 py-1.5 rounded-lg text-xs font-bold transition ${selectedMapelKelas === k ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}">
              Kelas ${k}
            </button>
          `).join('')}
        </div>
      </div>
      <span class="text-xs font-semibold px-3 py-1 rounded-full ${currentUser.jenis_guru === 'mapel_agama' ? 'bg-amber-100 text-amber-800' : 'bg-blue-100 text-blue-800'}">
        ${currentUser.jenis_guru === 'mapel_agama' ? `Filter Otomatis: Khusus Siswa Beragama ${currentUser.agama}` : 'Mata Pelajaran: PJOK (Semua Siswa)'}
      </span>
    </div>
  `;
}

async function renderSiswaMapel(el) {
  let query = supabaseClient.from('siswa').select('*').eq('kelas', selectedMapelKelas).order('nama_lengkap', { ascending: true });
  if (currentUser.jenis_guru === 'mapel_agama') {
    query = query.eq('agama', currentUser.agama);
  }
  const { data: siswaFiltered } = await query;

  el.innerHTML = `
    ${renderSelectorKelasMapel()}
    <div class="bg-white p-6 rounded-xl border border-slate-200 shadow-sm overflow-x-auto">
      <h3 class="text-sm font-bold text-slate-800 mb-3">
        Daftar Peserta Didik Kelas ${selectedMapelKelas} — ${currentUser.mapel} (${(siswaFiltered || []).length} Siswa)
      </h3>
      <table class="w-full text-left border-collapse text-xs">
        <thead>
          <tr class="bg-slate-100 text-slate-600 border-b">
            <th class="p-3">No</th>
            <th class="p-3">NISN</th>
            <th class="p-3">Nama Lengkap</th>
            <th class="p-3">L/P</th>
            <th class="p-3">Agama</th>
            <th class="p-3">Kelas</th>
          </tr>
        </thead>
        <tbody>
          ${(siswaFiltered || []).length === 0
            ? `<tr><td colspan="6" class="p-5 text-center text-slate-400">Tidak ada siswa yang sesuai kriteria di Kelas ${selectedMapelKelas}.</td></tr>`
            : siswaFiltered.map((s, i) => `
              <tr class="border-b hover:bg-slate-50">
                <td class="p-3">${i + 1}</td>
                <td class="p-3">${s.nisn}</td>
                <td class="p-3 font-semibold">${s.nama_lengkap}</td>
                <td class="p-3">${s.jenis_kelamin}</td>
                <td class="p-3"><span class="px-2 py-0.5 bg-amber-100 text-amber-800 rounded font-medium">${s.agama}</span></td>
                <td class="p-3">Kelas ${s.kelas}</td>
              </tr>
            `).join('')}
        </tbody>
      </table>
    </div>
  `;
}

async function renderPerangkatMapel(el) {
  const { data: list } = await supabaseClient
    .from('perangkat_pembelajaran')
    .select('*')
    .eq('mata_pelajaran', currentUser.mapel)
    .order('kelas', { ascending: true });

  el.innerHTML = `
    <div class="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
      <h3 class="text-sm font-bold text-slate-800 mb-3">Unggah Link Google Drive Perangkat Ajar — ${currentUser.mapel}</h3>
      <form onsubmit="addPerangkat(event, null, '${currentUser.mapel}')" class="grid grid-cols-1 md:grid-cols-5 gap-3 bg-slate-50 p-4 rounded-xl">
        <select id="pp-kelas-mapel" class="px-3 py-2 border rounded-lg text-xs font-semibold" required>
          ${[1,2,3,4,5,6].map(k => `<option value="${k}">Untuk Kelas ${k}</option>`).join('')}
        </select>
        <select id="pp-jenis" class="px-3 py-2 border rounded-lg text-xs font-semibold">
          <option value="Modul Ajar / RPP">Modul Ajar / RPP</option>
          <option value="TP / ATP">TP / ATP</option>
          <option value="Prota & Promes">Prota & Promes</option>
          <option value="KKTP">KKTP (Kriteria Ketercapaian TP)</option>
        </select>
        <input id="pp-sem" value="Genap 2026/2027" class="px-3 py-2 border rounded-lg text-xs" required />
        <input type="url" id="pp-link" placeholder="https://drive.google.com/..." class="px-3 py-2 border rounded-lg text-xs" required />
        <button type="submit" class="bg-emerald-600 text-white rounded-lg text-xs font-semibold py-2">+ Kirim ke KS</button>
      </form>
    </div>
    ${renderTablePerangkat(list || [], true)}
  `;
}

async function renderNilaiMapel(el) {
  let qSiswa = supabaseClient.from('siswa').select('*').eq('kelas', selectedMapelKelas).order('nama_lengkap', { ascending: true });
  if (currentUser.jenis_guru === 'mapel_agama') qSiswa = qSiswa.eq('agama', currentUser.agama);

  const [{ data: siswaFiltered }, { data: nilaiFiltered }] = await Promise.all([
    qSiswa,
    supabaseClient.from('nilai_siswa').select('*, siswa(nama_lengkap, agama)').eq('kelas', selectedMapelKelas).eq('mata_pelajaran', currentUser.mapel)
  ]);

  el.innerHTML = `
    ${renderSelectorKelasMapel()}

    <div class="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
      <h3 class="text-sm font-bold text-slate-800 mb-3">
        Input Nilai ${currentUser.mapel} — Kelas ${selectedMapelKelas}
      </h3>
      <form onsubmit="addNilai(event, ${selectedMapelKelas}, '${currentUser.mapel}')" class="grid grid-cols-1 md:grid-cols-8 gap-2 bg-slate-50 p-3 rounded-xl">
        <select id="n-siswa" class="md:col-span-3 px-3 py-2 border rounded-lg text-xs" required>
          <option value="">-- Pilih Siswa Kelas ${selectedMapelKelas} (${(siswaFiltered || []).length} siswa) --</option>
          ${(siswaFiltered || []).map(s => `<option value="${s.id}">${s.nama_lengkap} (${s.agama})</option>`).join('')}
        </select>
        <input type="number" id="n-tp1" min="0" max="100" placeholder="TP 1" class="px-2 py-2 border rounded-lg text-xs" required />
        <input type="number" id="n-tp2" min="0" max="100" placeholder="TP 2" class="px-2 py-2 border rounded-lg text-xs" required />
        <input type="number" id="n-tp3" min="0" max="100" placeholder="TP 3" class="px-2 py-2 border rounded-lg text-xs" required />
        <input type="number" id="n-slm" min="0" max="100" placeholder="Sumatif LM" class="px-2 py-2 border rounded-lg text-xs" required />
        <input type="number" id="n-sas" min="0" max="100" placeholder="SAS" class="px-2 py-2 border rounded-lg text-xs" required />
        <button type="submit" class="md:col-span-8 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold py-2 mt-1">
          Simpan Nilai ${currentUser.mapel}
        </button>
      </form>
    </div>

    ${renderTableNilai(nilaiFiltered || [], `${currentUser.mapel.replace(/\s+/g, '_')}_Kelas_${selectedMapelKelas}`)}
  `;
}

// =========================================================================
// 12. TABEL & HANDLER EDIT/HAPUS PERANGKAT & NILAI
// =========================================================================
function renderTablePerangkat(list, showKelasCol = false) {
  return `
    <div class="bg-white p-6 rounded-xl border border-slate-200 shadow-sm overflow-x-auto">
      <table class="w-full text-left border-collapse text-xs">
        <thead>
          <tr class="bg-slate-100 text-slate-600 border-b">
            ${showKelasCol ? '<th class="p-3">Kelas</th>' : ''}
            <th class="p-3">Jenis Dokumen</th>
            <th class="p-3">Mata Pelajaran</th>
            <th class="p-3">Semester / TA</th>
            <th class="p-3">Link Google Drive</th>
            <th class="p-3">Status KS</th>
            <th class="p-3 text-right">Aksi</th>
          </tr>
        </thead>
        <tbody>
          ${list.length === 0 ? `<tr><td colspan="7" class="p-4 text-center text-slate-400">Belum ada perangkat pembelajaran yang diunggah.</td></tr>` :
            list.map(p => `
              <tr class="border-b hover:bg-slate-50">
                ${showKelasCol ? `<td class="p-3 font-bold">Kelas ${p.kelas}</td>` : ''}
                <td class="p-3 font-semibold">${p.jenis_dokumen}</td>
                <td class="p-3">${p.mata_pelajaran}</td>
                <td class="p-3">${p.semester_ta}</td>
                <td class="p-3"><a href="${p.link_drive}" target="_blank" class="text-blue-600 underline font-semibold">Lihat Tautan Drive</a></td>
                <td class="p-3"><span class="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-semibold">${p.status_verifikasi}</span></td>
                <td class="p-3 text-right space-x-2">
                  <button onclick='editPerangkat(${JSON.stringify(p)})' class="text-blue-600 hover:underline font-semibold">Edit</button>
                  <button onclick="deleteRecord('perangkat_pembelajaran', '${p.id}')" class="text-rose-600 hover:underline font-semibold">Hapus</button>
                </td>
              </tr>
            `).join('')}
        </tbody>
      </table>
    </div>
  `;
}

async function addPerangkat(e, lockedKelas, lockedMapel) {
  e.preventDefault();
  const kelas = lockedKelas || parseInt(document.getElementById('pp-kelas-mapel').value);
  const mapel = lockedMapel || document.getElementById('pp-mapel').value;

  const { error } = await supabaseClient.from('perangkat_pembelajaran').insert({
    guru_nama: currentUser.name,
    kelas: kelas,
    jenis_dokumen: document.getElementById('pp-jenis').value,
    mata_pelajaran: mapel,
    semester_ta: document.getElementById('pp-sem').value,
    link_drive: document.getElementById('pp-link').value
  });
  if (error) return showToast('Gagal mengunggah: ' + error.message, true);
  showToast('Perangkat pembelajaran terkirim');
  await navigate(currentTab);
}

function editPerangkat(p) {
  openEditModal('Edit Perangkat Pembelajaran', `
    <div>
      <label class="text-xs font-semibold text-slate-600">Jenis Dokumen</label>
      <select id="edit-pp-jenis" class="w-full mt-1 px-3 py-2 border rounded-lg text-xs font-semibold">
        <option value="Modul Ajar / RPP" ${p.jenis_dokumen === 'Modul Ajar / RPP' ? 'selected' : ''}>Modul Ajar / RPP</option>
        <option value="TP / ATP" ${p.jenis_dokumen === 'TP / ATP' || p.jenis_dokumen === 'ATP' ? 'selected' : ''}>TP / ATP</option>
        <option value="Prota & Promes" ${p.jenis_dokumen === 'Prota & Promes' ? 'selected' : ''}>Prota & Promes</option>
        <option value="KKTP" ${p.jenis_dokumen === 'KKTP' ? 'selected' : ''}>KKTP (Kriteria Ketercapaian TP)</option>
      </select>
    </div>
    <div>
      <label class="text-xs font-semibold text-slate-600">Semester / Tahun Ajaran</label>
      <input id="edit-pp-sem" value="${p.semester_ta}" class="w-full mt-1 px-3 py-2 border rounded-lg text-xs" required />
    </div>
    <div>
      <label class="text-xs font-semibold text-slate-600">URL Link Google Drive</label>
      <input type="url" id="edit-pp-link" value="${p.link_drive}" class="w-full mt-1 px-3 py-2 border rounded-lg text-xs" required />
    </div>
  `, async () => {
    await supabaseClient.from('perangkat_pembelajaran').update({
      jenis_dokumen: document.getElementById('edit-pp-jenis').value,
      semester_ta: document.getElementById('edit-pp-sem').value,
      link_drive: document.getElementById('edit-pp-link').value
    }).eq('id', p.id);
    closeEditModal();
    showToast('Perangkat pembelajaran diperbarui');
    await navigate(currentTab);
  });
}

function renderTableNilai(nilaiList, exportPrefix) {
  return `
    <div class="bg-white p-6 rounded-xl border border-slate-200 shadow-sm overflow-x-auto">
      <div class="flex justify-between items-center mb-3">
        <h3 class="text-sm font-bold text-slate-800">Rekapitulasi Nilai</h3>
        <button onclick="exportNilaiExcel('${exportPrefix}')" class="bg-slate-900 hover:bg-slate-800 text-white px-3 py-1.5 rounded-lg text-xs font-semibold">
          Unduh Excel (.xlsx)
        </button>
      </div>
      <table id="tabel-nilai-export" class="w-full text-left border-collapse text-xs">
        <thead>
          <tr class="bg-slate-100 text-slate-600 border-b">
            <th class="p-3">Nama Siswa</th>
            <th class="p-3">Agama</th>
            <th class="p-3">Mata Pelajaran</th>
            <th class="p-3 text-center">TP 1</th>
            <th class="p-3 text-center">TP 2</th>
            <th class="p-3 text-center">TP 3</th>
            <th class="p-3 text-center">Sumatif LM</th>
            <th class="p-3 text-center">SAS</th>
            <th class="p-3 text-center">Nilai Akhir</th>
            <th class="p-3 text-right no-print">Aksi</th>
          </tr>
        </thead>
        <tbody>
          ${nilaiList.length === 0 ? `<tr><td colspan="10" class="p-4 text-center text-slate-400">Belum ada data nilai siswa.</td></tr>` :
            nilaiList.map(n => `
              <tr class="border-b hover:bg-slate-50">
                <td class="p-3 font-semibold">${n.siswa ? n.siswa.nama_lengkap : '-'}</td>
                <td class="p-3">${n.siswa ? n.siswa.agama : '-'}</td>
                <td class="p-3">${n.mata_pelajaran}</td>
                <td class="p-3 text-center">${n.tp1}</td>
                <td class="p-3 text-center">${n.tp2}</td>
                <td class="p-3 text-center">${n.tp3}</td>
                <td class="p-3 text-center">${n.sumatif_lm}</td>
                <td class="p-3 text-center">${n.sas}</td>
                <td class="p-3 text-center font-bold text-emerald-700">${n.nilai_akhir}</td>
                <td class="p-3 text-right space-x-2 no-print">
                  <button onclick='editNilai(${JSON.stringify(n)})' class="text-blue-600 hover:underline font-semibold">Edit</button>
                  <button onclick="deleteRecord('nilai_siswa', '${n.id}')" class="text-rose-600 hover:underline font-semibold">Hapus</button>
                </td>
              </tr>
            `).join('')}
        </tbody>
      </table>
    </div>
  `;
}

async function addNilai(e, kelas, lockedMapel) {
  e.preventDefault();
  const mapel = lockedMapel || document.getElementById('n-mapel').value;
  const { error } = await supabaseClient.from('nilai_siswa').upsert({
    siswa_id: document.getElementById('n-siswa').value,
    kelas: kelas,
    mata_pelajaran: mapel,
    tp1: Number(document.getElementById('n-tp1').value),
    tp2: Number(document.getElementById('n-tp2').value),
    tp3: Number(document.getElementById('n-tp3').value),
    sumatif_lm: Number(document.getElementById('n-slm').value),
    sas: Number(document.getElementById('n-sas').value)
  }, { onConflict: 'siswa_id,mata_pelajaran' });

  if (error) return showToast('Gagal menyimpan nilai: ' + error.message, true);
  showToast(`Nilai ${mapel} tersimpan`);
  await navigate(currentTab);
}

function editNilai(n) {
  openEditModal(`Edit Nilai — ${n.mata_pelajaran}`, `
    <div class="grid grid-cols-3 gap-2">
      <div>
        <label class="text-xs font-semibold text-slate-600">TP 1</label>
        <input type="number" id="edit-n-tp1" min="0" max="100" value="${n.tp1}" class="w-full mt-1 px-3 py-2 border rounded-lg text-xs" required />
      </div>
      <div>
        <label class="text-xs font-semibold text-slate-600">TP 2</label>
        <input type="number" id="edit-n-tp2" min="0" max="100" value="${n.tp2}" class="w-full mt-1 px-3 py-2 border rounded-lg text-xs" required />
      </div>
      <div>
        <label class="text-xs font-semibold text-slate-600">TP 3</label>
        <input type="number" id="edit-n-tp3" min="0" max="100" value="${n.tp3}" class="w-full mt-1 px-3 py-2 border rounded-lg text-xs" required />
      </div>
    </div>
    <div class="grid grid-cols-2 gap-2">
      <div>
        <label class="text-xs font-semibold text-slate-600">Sumatif Lingkup Materi</label>
        <input type="number" id="edit-n-slm" min="0" max="100" value="${n.sumatif_lm}" class="w-full mt-1 px-3 py-2 border rounded-lg text-xs" required />
      </div>
      <div>
        <label class="text-xs font-semibold text-slate-600">SAS</label>
        <input type="number" id="edit-n-sas" min="0" max="100" value="${n.sas}" class="w-full mt-1 px-3 py-2 border rounded-lg text-xs" required />
      </div>
    </div>
  `, async () => {
    await supabaseClient.from('nilai_siswa').update({
      tp1: Number(document.getElementById('edit-n-tp1').value),
      tp2: Number(document.getElementById('edit-n-tp2').value),
      tp3: Number(document.getElementById('edit-n-tp3').value),
      sumatif_lm: Number(document.getElementById('edit-n-slm').value),
      sas: Number(document.getElementById('edit-n-sas').value)
    }).eq('id', n.id);
    closeEditModal();
    showToast('Nilai siswa diperbarui');
    await navigate(currentTab);
  });
}

function exportNilaiExcel(prefix) {
  const table = document.getElementById('tabel-nilai-export');
  const wb = XLSX.utils.table_to_book(table, { sheet: 'Daftar Nilai' });
  XLSX.writeFile(wb, `Nilai_${prefix}.xlsx`);
}

lucide.createIcons();
