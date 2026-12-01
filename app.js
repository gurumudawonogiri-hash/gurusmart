// app.js
let db = null;
let supervisiMode = false;
let currentProfilId = null;

document.addEventListener('DOMContentLoaded', async () => {
    // Set tanggal hari ini pada input tanggal
    const today = new Date().toISOString().split('T')[0];
    if (document.getElementById('presensi-tanggal')) document.getElementById('presensi-tanggal').value = today;
    if (document.getElementById('jurnal-tanggal')) document.getElementById('jurnal-tanggal').value = today;
    if (document.getElementById('bukti-tanggal')) document.getElementById('bukti-tanggal').value = today;

    db = initSupabase();
    const statusEl = document.getElementById('db-status');

    if (!db) {
        statusEl.innerHTML = `<span class="w-2 h-2 rounded-full bg-red-500"></span> Config Supabase belum diisi`;
        showToast('Harap isi URL & Anon Key Supabase di file config.js', 'error');
        return;
    }

    statusEl.innerHTML = `<span class="w-2 h-2 rounded-full bg-emerald-400"></span> Terhubung ke Cloud`;
    
    // Muat semua data awal
    await Promise.all([
        loadProfil(),
        loadPerangkat(),
        loadSiswa(),
        loadJurnal(),
        loadNilai(),
        loadBukti()
    ]);

    setupEventListeners();
});

// ==============================================================================
// NAVIGASI & UI HELPERS
// ==============================================================================
function switchTab(tabName) {
    document.querySelectorAll('.tab-section').forEach(sec => sec.classList.add('hidden'));
    document.getElementById(`tab-${tabName}`).classList.remove('hidden');

    document.querySelectorAll('.nav-btn').forEach(btn => {
        btn.classList.remove('bg-blue-600', 'text-white', 'font-medium');
        btn.classList.add('text-slate-300');
    });
    const activeBtn = document.querySelector(`.nav-btn[data-tab="${tabName}"]`);
    if (activeBtn) {
        activeBtn.classList.add('bg-blue-600', 'text-white', 'font-medium');
        activeBtn.classList.remove('text-slate-300');
    }

    const titles = {
        dashboard: 'Dasbor Administrasi Guru',
        perangkat: 'Perangkat Pembelajaran (Kurikulum Merdeka)',
        kelas: 'Data Siswa & Presensi Harian',
        jurnal: 'Jurnal Mengajar Harian',
        asesmen: 'Asesmen & Buku Nilai Siswa',
        bukti: 'Gudang Bukti Administrasi & e-Kinerja',
        profil: 'Pengaturan Profil Guru & Kop Sekolah'
    };
    document.getElementById('page-title').textContent = titles[tabName] || 'Administrasi Guru';
}

function toggleSupervisiMode() {
    supervisiMode = !supervisiMode;
    const btn = document.getElementById('btn-supervisi');
    const editControls = document.querySelectorAll('.edit-control');

    if (supervisiMode) {
        btn.innerHTML = `<i class="fa-solid fa-lock"></i> Mode Supervisi: ON (Read-Only)`;
        btn.classList.replace('bg-blue-50', 'bg-amber-100');
        btn.classList.replace('text-blue-700', 'text-amber-800');
        editControls.forEach(el => el.classList.add('hidden'));
        showToast('Mode Supervisi aktif: Form input disembunyikan agar tampilan siap diperiksa.', 'info');
    } else {
        btn.innerHTML = `<i class="fa-solid fa-eye"></i> Mode Supervisi: OFF`;
        btn.classList.replace('bg-amber-100', 'bg-blue-50');
        btn.classList.replace('text-amber-800', 'text-blue-700');
        editControls.forEach(el => el.classList.remove('hidden'));
    }
}

function toggleBuktiInput() {
    const tipe = document.getElementById('bukti-tipe').value;
    document.getElementById('input-file-wrapper').classList.toggle('hidden', tipe !== 'UPLOAD');
    document.getElementById('input-link-wrapper').classList.toggle('hidden', tipe !== 'LINK');
}

function showToast(message, type = 'success') {
    const container = document.getElementById('toast-container');
    const colors = {
        success: 'bg-emerald-600 text-white',
        error: 'bg-red-600 text-white',
        info: 'bg-slate-800 text-white'
    };
    const toast = document.createElement('div');
    toast.className = `${colors[type]} px-4 py-3 rounded-lg shadow-lg text-xs font-medium transition-opacity duration-300`;
    toast.textContent = message;
    container.appendChild(toast);
    setTimeout(() => {
        toast.style.opacity = '0';
        setTimeout(() => toast.remove(), 300);
    }, 3500);
}

// ==============================================================================
// EVENT LISTENERS FORM
// ==============================================================================
function setupEventListeners() {
    // 1. Simpan Profil
    document.getElementById('form-profil').addEventListener('submit', async (e) => {
        e.preventDefault();
        const payload = {
            nama_guru: document.getElementById('prof-nama').value,
            nip_guru: document.getElementById('prof-nip').value,
            jabatan: document.getElementById('prof-jabatan').value,
            nama_sekolah: document.getElementById('prof-sekolah').value,
            alamat_sekolah: document.getElementById('prof-alamat').value,
            nama_kepsek: document.getElementById('prof-kepsek').value,
            nip_kepsek: document.getElementById('prof-nip-kepsek').value,
            tahun_ajaran: document.getElementById('prof-ta').value,
            semester: document.getElementById('prof-semester').value,
            updated_at: new Date().toISOString()
        };

        let res;
        if (currentProfilId) {
            res = await db.from('profil_guru').update(payload).eq('id', currentProfilId);
        } else {
            res = await db.from('profil_guru').insert([payload]);
        }

        if (res.error) return showToast('Gagal menyimpan profil: ' + res.error.message, 'error');
        showToast('Profil & Kop Sekolah berhasil diperbarui!');
        loadProfil();
    });

    // 2. Simpan Perangkat Ajar
    document.getElementById('form-perangkat').addEventListener('submit', async (e) => {
        e.preventDefault();
        const payload = {
            jenis_dokumen: document.getElementById('pa-jenis').value,
            mata_pelajaran: document.getElementById('pa-mapel').value,
            fase_kelas: document.getElementById('pa-kelas').value,
            judul_materi: document.getElementById('pa-judul').value,
            alokasi_waktu: document.getElementById('pa-waktu').value,
            konten_json: { uraian: document.getElementById('pa-konten').value }
        };
        const { error } = await db.from('perangkat_ajar').insert([payload]);
        if (error) return showToast('Gagal menyimpan perangkat: ' + error.message, 'error');
        e.target.reset();
        showToast('Perangkat pembelajaran berhasil disimpan!');
        loadPerangkat();
    });

    // 3. Simpan Siswa
    document.getElementById('form-siswa').addEventListener('submit', async (e) => {
        e.preventDefault();
        const payload = {
            nisn: document.getElementById('siswa-nisn').value,
            nama_lengkap: document.getElementById('siswa-nama').value,
            jenis_kelamin: document.getElementById('siswa-jk').value,
            kelas: document.getElementById('siswa-kelas').value
        };
        const { error } = await db.from('siswa').insert([payload]);
        if (error) return showToast('Gagal menambah siswa: ' + error.message, 'error');
        e.target.reset();
        showToast('Data siswa berhasil ditambahkan!');
        loadSiswa();
    });

    // 4. Simpan Jurnal Mengajar
    document.getElementById('form-jurnal').addEventListener('submit', async (e) => {
        e.preventDefault();
        const payload = {
            tanggal: document.getElementById('jurnal-tanggal').value,
            jam_ke: document.getElementById('jurnal-jam').value,
            kelas: document.getElementById('jurnal-kelas').value,
            mata_pelajaran: document.getElementById('jurnal-mapel').value,
            materi_pokok: document.getElementById('jurnal-materi').value,
            refleksi_kendala: document.getElementById('jurnal-refleksi').value
        };
        const { error } = await db.from('jurnal_mengajar').insert([payload]);
        if (error) return showToast('Gagal menyimpan jurnal: ' + error.message, 'error');
        e.target.reset();
        document.getElementById('jurnal-tanggal').value = new Date().toISOString().split('T')[0];
        showToast('Jurnal mengajar tercatat!');
        loadJurnal();
    });

    // 5. Simpan Nilai
    document.getElementById('form-nilai').addEventListener('submit', async (e) => {
        e.preventDefault();
        const payload = {
            siswa_id: document.getElementById('nilai-siswa-id').value,
            mata_pelajaran: document.getElementById('nilai-mapel').value,
            jenis_asesmen: document.getElementById('nilai-jenis').value,
            judul_penilaian: document.getElementById('nilai-judul').value,
            skor: parseFloat(document.getElementById('nilai-skor').value)
        };
        const { error } = await db.from('nilai_siswa').insert([payload]);
        if (error) return showToast('Gagal menyimpan nilai: ' + error.message, 'error');
        document.getElementById('nilai-skor').value = '';
        showToast('Nilai asesmen berhasil disimpan!');
        loadNilai();
    });

    // 6. Simpan Bukti Administrasi (Upload File / Link)
    document.getElementById('form-bukti').addEventListener('submit', async (e) => {
        e.preventDefault();
        const btn = document.getElementById('btn-submit-bukti');
        btn.disabled = true;
        btn.textContent = 'Mengunggah...';

        try {
            const tipe = document.getElementById('bukti-tipe').value;
            let finalUrl = '';

            if (tipe === 'UPLOAD') {
                const fileInput = document.getElementById('bukti-file');
                if (!fileInput.files.length) throw new Error('Pilih file terlebih dahulu.');
                const file = fileInput.files[0];
                const filePath = `${Date.now()}_${file.name.replace(/\s+/g, '_')}`;

                const { error: uploadError } = await db.storage
                    .from(SUPABASE_CONFIG.BUCKET_NAME)
                    .upload(filePath, file);

                if (uploadError) throw uploadError;

                const { data: publicUrlData } = db.storage
                    .from(SUPABASE_CONFIG.BUCKET_NAME)
                    .getPublicUrl(filePath);

                finalUrl = publicUrlData.publicUrl;
            } else {
                finalUrl = document.getElementById('bukti-link').value;
                if (!finalUrl) throw new Error('Masukkan URL tautan bukti.');
            }

            const rawTags = document.getElementById('bukti-tags').value;
            const tagsArray = rawTags ? rawTags.split(',').map(t => t.trim().toLowerCase()).filter(Boolean) : [];

            const payload = {
                judul_bukti: document.getElementById('bukti-judul').value,
                kategori: document.getElementById('bukti-kategori').value,
                tanggal_kegiatan: document.getElementById('bukti-tanggal').value,
                tipe_file: tipe,
                url_file: finalUrl,
                tags: tagsArray
            };

            const { error: dbError } = await db.from('bukti_administrasi').insert([payload]);
            if (dbError) throw dbError;

            e.target.reset();
            toggleBuktiInput();
            showToast('Bukti administrasi berhasil disimpan ke cloud!');
            loadBukti();
        } catch (err) {
            showToast('Gagal menyimpan bukti: ' + err.message, 'error');
        } finally {
            btn.disabled = false;
            btn.textContent = 'Simpan ke Gudang Bukti';
        }
    });
}

// ==============================================================================
// FUNGSI LOAD DATA (READ & RENDER)
// ==============================================================================
async function loadProfil() {
    const { data } = await db.from('profil_guru').select('*').limit(1);
    if (data && data.length > 0) {
        const p = data[0];
        currentProfilId = p.id;
        document.getElementById('prof-nama').value = p.nama_guru || '';
        document.getElementById('prof-nip').value = p.nip_guru || '';
        document.getElementById('prof-jabatan').value = p.jabatan || '';
        document.getElementById('prof-sekolah').value = p.nama_sekolah || '';
        document.getElementById('prof-alamat').value = p.alamat_sekolah || '';
        document.getElementById('prof-kepsek').value = p.nama_kepsek || '';
        document.getElementById('prof-nip-kepsek').value = p.nip_kepsek || '';
        document.getElementById('prof-ta').value = p.tahun_ajaran || '2026/2027';
        document.getElementById('prof-semester').value = p.semester || '1 (Ganjil)';

        // Update Header & Print Kop
        document.getElementById('header-school-info').textContent = `${p.nama_sekolah} • ${p.nama_guru} (${p.tahun_ajaran})`;
        document.getElementById('print-nama-sekolah').textContent = p.nama_sekolah;
        document.getElementById('print-alamat-sekolah').textContent = p.alamat_sekolah || '';
        document.getElementById('print-tahun-ajaran').textContent = `Tahun Ajaran ${p.tahun_ajaran} - Semester ${p.semester}`;
        document.getElementById('print-nama-kepsek').textContent = p.nama_kepsek || '........................................';
        document.getElementById('print-nip-kepsek').textContent = `NIP. ${p.nip_kepsek || '-'}`;
        document.getElementById('print-nama-guru').textContent = p.nama_guru || '........................................';
        document.getElementById('print-nip-guru').textContent = `NIP. ${p.nip_guru || '-'}`;
    }
}

async function loadPerangkat() {
    const filter = document.getElementById('filter-perangkat').value;
    let query = db.from('perangkat_ajar').select('*').order('created_at', { ascending: false });
    if (filter !== 'ALL') query = query.eq('jenis_dokumen', filter);

    const { data } = await query;
    const tbody = document.getElementById('list-perangkat');
    tbody.innerHTML = '';

    document.getElementById('stat-perangkat').textContent = data ? data.length : 0;

    (data || []).forEach(item => {
        tbody.innerHTML += `
            <tr>
                <td class="p-3"><span class="px-2 py-1 text-xs font-semibold rounded bg-blue-50 text-blue-700">${item.jenis_dokumen}</span></td>
                <td class="p-3"><div class="font-medium">${item.mata_pelajaran}</div><div class="text-xs text-slate-500">${item.fase_kelas}</div></td>
                <td class="p-3"><div class="font-medium">${item.judul_materi}</div><div class="text-xs text-slate-600 mt-1">${item.konten_json?.uraian || '-'}</div></td>
                <td class="p-3 text-xs">${item.alokasi_waktu || '-'}</td>
                <td class="p-3 no-print">
                    <button onclick="hapusData('perangkat_ajar', '${item.id}', loadPerangkat)" class="text-red-500 hover:text-red-700 text-xs"><i class="fa-solid fa-trash"></i></button>
                </td>
            </tr>
        `;
    });
}

async function loadSiswa() {
    const { data } = await db.from('siswa').select('*').order('nama_lengkap', { ascending: true });
    const tbody = document.getElementById('list-siswa');
    const selectNilai = document.getElementById('nilai-siswa-id');
    tbody.innerHTML = '';
    selectNilai.innerHTML = '<option value="">-- Pilih Siswa --</option>';

    document.getElementById('stat-siswa').textContent = data ? data.length : 0;

    (data || []).forEach((s, idx) => {
        selectNilai.innerHTML += `<option value="${s.id}">${s.nama_lengkap} (${s.kelas})</option>`;
        tbody.innerHTML += `
            <tr data-siswa-id="${s.id}">
                <td class="p-2.5">${idx + 1}</td>
                <td class="p-2.5 font-medium">${s.nama_lengkap} <span class="text-xs text-slate-400 block">${s.nisn || ''}</span></td>
                <td class="p-2.5">${s.jenis_kelamin}</td>
                <td class="p-2.5">
                    <select class="presensi-status border border-slate-300 rounded px-2 py-1 text-xs">
                        <option value="H">Hadir (H)</option>
                        <option value="S">Sakit (S)</option>
                        <option value="I">Izin (I)</option>
                        <option value="A">Alpa (A)</option>
                    </select>
                </td>
                <td class="p-2.5 no-print">
                    <button onclick="hapusData('siswa', '${s.id}', loadSiswa)" class="text-red-500 hover:text-red-700 text-xs"><i class="fa-solid fa-trash"></i></button>
                </td>
            </tr>
        `;
    });
}

async function simpanPresensiMassal() {
    const tanggal = document.getElementById('presensi-tanggal').value;
    const rows = document.querySelectorAll('#list-siswa tr');
    if (!rows.length) return showToast('Belum ada data siswa.', 'error');

    const records = Array.from(rows).map(row => ({
        tanggal: tanggal,
        siswa_id: row.getAttribute('data-siswa-id'),
        status: row.querySelector('.presensi-status').value
    }));

    const { error } = await db.from('presensi_siswa').upsert(records, { onConflict: 'tanggal,siswa_id' });
    if (error) return showToast('Gagal menyimpan presensi: ' + error.message, 'error');
    showToast(`Presensi tanggal ${tanggal} berhasil disimpan!`);
}

async function loadJurnal() {
    const { data } = await db.from('jurnal_mengajar').select('*').order('tanggal', { ascending: false });
    const tbody = document.getElementById('list-jurnal');
    tbody.innerHTML = '';

    document.getElementById('stat-jurnal').textContent = data ? data.length : 0;

    (data || []).forEach(j => {
        tbody.innerHTML += `
            <tr>
                <td class="p-3 text-xs"><div class="font-semibold">${j.tanggal}</div><div class="text-slate-500">Jam ke-${j.jam_ke}</div></td>
                <td class="p-3"><div class="font-medium">${j.mata_pelajaran}</div><div class="text-xs text-slate-500">${j.kelas}</div></td>
                <td class="p-3">${j.materi_pokok}</td>
                <td class="p-3 text-xs text-slate-600">${j.refleksi_kendala || '-'}</td>
                <td class="p-3 no-print">
                    <button onclick="hapusData('jurnal_mengajar', '${j.id}', loadJurnal)" class="text-red-500 hover:text-red-700 text-xs"><i class="fa-solid fa-trash"></i></button>
                </td>
            </tr>
        `;
    });
}

async function loadNilai() {
    const { data } = await db.from('nilai_siswa').select('*, siswa(nama_lengkap, kelas)').order('tanggal_penilaian', { ascending: false });
    const tbody = document.getElementById('list-nilai');
    tbody.innerHTML = '';

    (data || []).forEach(n => {
        const predikat = n.skor >= 90 ? 'Sangat Baik' : n.skor >= 75 ? 'Baik' : 'Perlu Bimbingan';
        tbody.innerHTML += `
            <tr>
                <td class="p-3 font-medium">${n.siswa?.nama_lengkap || 'Siswa'}</td>
                <td class="p-3">${n.mata_pelajaran}</td>
                <td class="p-3"><div class="text-xs font-semibold text-blue-600">${n.jenis_asesmen}</div><div>${n.judul_penilaian}</div></td>
                <td class="p-3 font-bold">${n.skor}</td>
                <td class="p-3 text-xs">${predikat}</td>
                <td class="p-3 no-print">
                    <button onclick="hapusData('nilai_siswa', '${n.id}', loadNilai)" class="text-red-500 hover:text-red-700 text-xs"><i class="fa-solid fa-trash"></i></button>
                </td>
            </tr>
        `;
    });
}

async function loadBukti() {
    const keyword = document.getElementById('search-bukti').value.toLowerCase();
    const { data } = await db.from('bukti_administrasi').select('*').order('tanggal_kegiatan', { ascending: false });
    const grid = document.getElementById('grid-bukti');
    grid.innerHTML = '';

    document.getElementById('stat-bukti').textContent = data ? data.length : 0;

    const filtered = (data || []).filter(item => {
        const matchTitle = item.judul_bukti.toLowerCase().includes(keyword);
        const matchTag = (item.tags || []).some(t => t.includes(keyword));
        return matchTitle || matchTag;
    });

    filtered.forEach(b => {
        const tagsHtml = (b.tags || []).map(t => `<span class="px-2 py-0.5 bg-slate-100 text-slate-600 rounded text-[10px]">#${t}</span>`).join(' ');
        grid.innerHTML += `
            <div class="border border-slate-200 rounded-xl p-4 flex flex-col justify-between bg-slate-50/50">
                <div>
                    <div class="flex justify-between items-start gap-2 mb-2">
                        <span class="px-2 py-0.5 text-[11px] font-semibold rounded bg-amber-100 text-amber-800">${b.kategori}</span>
                        <span class="text-[11px] text-slate-400">${b.tanggal_kegiatan}</span>
                    </div>
                    <h4 class="font-bold text-slate-800 text-sm mb-2">${b.judul_bukti}</h4>
                    <div class="flex flex-wrap gap-1 mb-3">${tagsHtml}</div>
                </div>
                <div class="pt-3 border-t border-slate-200 flex justify-between items-center text-xs">
                    <a href="${b.url_file}" target="_blank" class="text-blue-600 font-semibold hover:underline flex items-center gap-1">
                        <i class="fa-solid fa-arrow-up-right-from-square"></i> Buka Bukti
                    </a>
                    <button onclick="hapusData('bukti_administrasi', '${b.id}', loadBukti)" class="text-red-500 hover:text-red-700 no-print">
                        <i class="fa-solid fa-trash"></i>
                    </button>
                </div>
            </div>
        `;
    });
}

async function hapusData(table, id, callback) {
    if (!confirm('Hapus data ini secara permanen?')) return;
    const { error } = await db.from(table).delete().eq('id', id);
    if (error) return showToast('Gagal menghapus: ' + error.message, 'error');
    showToast('Data berhasil dihapus.');
    if (callback) callback();
}
