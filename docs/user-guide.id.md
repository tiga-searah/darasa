# Panduan Penggunaan Darasa (Bahasa Indonesia)

> Bahasa lain: [Read in English](./user-guide.en.md) | [Indeks Dokumentasi](./README.md)

**Darasa** adalah direktori kuliner berbasis kurasi komunitas untuk Kabupaten Batang, Jawa Tengah. Warga dan pengunjung bisa mencari warung tradisional, jajanan kaki lima, kedai minuman, hingga usaha kuliner rumahan di kawasan perkotaan maupun sekitar Kawasan Industri Terpadu Batang (KITB).

## Daftar Isi

1. [Peran Pengguna](#1-peran-pengguna)
2. [Navigasi, Tema, dan Pintasan Keyboard](#2-navigasi-tema-dan-pintasan-keyboard)
3. [Daftar Akun, Masuk, dan Pengaturan Profil](#3-daftar-akun-masuk-dan-pengaturan-profil)
4. [Mencari dan Menjelajahi Tempat Kuliner](#4-mencari-dan-menjelajahi-tempat-kuliner)
5. [Detail Tempat, Peta, dan Daftar Disimpan](#5-detail-tempat-peta-dan-daftar-disimpan)
6. [Berkontribusi dan Sistem XP](#6-berkontribusi-dan-sistem-xp)
7. [Klaim Usaha dan Dasbor Usahamu](#7-klaim-usaha-dan-dasbor-usahamu)
8. [Konsol Verifikasi Admin](#8-konsol-verifikasi-admin)
9. [Pertanyaan yang Sering Muncul](#9-pertanyaan-yang-sering-muncul)

---

## 1. Peran Pengguna

Darasa membagi akses ke dalam empat peran:

1. **Pengunjung (tanpa login)** dapat membuka **Beranda** (`/`), **Jelajah** (`/explore`), **Hidden Gems** (`/hidden-gem`), dan halaman detail tempat (`/places/:slug`). Anda bisa melihat foto, alamat, jam buka, kisaran harga, peta, skor peringkat, ulasan, serta balasan pemilik, dan mengganti tema (**Light**, **Dark**, atau **System**).
2. **Warga Terdaftar (`user`)** mendapat semua akses pengunjung, ditambah kemampuan menyimpan tempat ke **Disimpan** (`/bookmarks`), menyukai ulasan, mendaftarkan tempat baru, menulis ulasan, mengusulkan pembaruan info, mengunggah foto tempat, mengumpulkan XP, dan mengajukan klaim usaha.
3. **Pemilik Usaha (`owner`)** diberikan otomatis begitu klaim usaha pertama pengguna disetujui admin. Peran ini membuka halaman **Usahamu** (`/owner`) untuk mengedit profil usaha yang diklaim, memantau ringkasan performa, dan membalas ulasan pelanggan.
4. **Administrator (`admin`)** membuka menu **Verifikasi Admin** (`/admin`) untuk memproses klaim usaha, memverifikasi atau menyunting data tempat, meninjau usulan edit komunitas, menghapus ulasan yang melanggar aturan, dan mengelola pengguna.

---

## 2. Navigasi, Tema, dan Pintasan Keyboard

### Tampilan Desktop dan Mobile

Pada layar desktop, **sidebar kiri** memuat tautan ke **Beranda**, **Jelajah**, **Hidden Gems**, **Kontribusi**, dan **Disimpan**. Akun pemilik usaha juga melihat menu **Usahamu**, sedangkan akun admin melihat **Verifikasi Admin**. Anda bisa menciutkan atau memperluas sidebar dari tombol lipat atau menekan tombol `[`. Di bagian atas terdapat kolom pencarian global untuk mencari tempat berdasarkan nama, kategori, atau kawasan, serta tombol **Masuk** atau menu profil di pojok kanan atas untuk membuka **Pengaturan Akun** dan keluar akun. Pilihan tema (**Light**, **Dark**, **System**) berada di bagian bawah sidebar.

Pada layar mobile, menu utama berpindah ke bilah navigasi bawah: **Beranda**, **Jelajah**, **Hidden Gems**, **Kontribusi**, dan **Lainnya** (`/more`). Buka **Lainnya** untuk mengakses **Disimpan**, **Usahamu**, **Verifikasi Admin**, dan pengaturan tema tampilan.

### Pintasan Keyboard

Tekan `?` di luar kolom input untuk membuka dialog **Pintasan Keyboard**. Di dalam dialog ini terdapat sakelar untuk mengaktifkan atau mematikan pintasan satu tombol.

| Pintasan                | Fungsi                                      |
| :---------------------- | :------------------------------------------ |
| `Ctrl / ⌘ + K` atau `/` | Memfokuskan kolom pencarian global          |
| `?`                     | Membuka atau menutup daftar pintasan        |
| `Esc`                   | Menutup saran pencarian atau dialog aktif   |
| `[`                     | Menciutkan atau memperluas sidebar desktop  |
| `G` lalu `H`            | Pindah ke **Beranda** (`/`)                 |
| `G` lalu `E`            | Pindah ke **Jelajah** (`/explore`)          |
| `G` lalu `G`            | Pindah ke **Hidden Gems** (`/hidden-gem`)   |
| `G` lalu `C`            | Pindah ke **Kontribusi** (`/contribute`)    |
| `G` lalu `B`            | Pindah ke **Disimpan** (`/bookmarks`)       |
| `G` lalu `S`            | Pindah ke **Pengaturan Akun** (`/settings`) |
| `↑` / `↓`               | Memilih saran di pencarian global           |
| `←` / `→`               | Menggeser slide populer atau rak di Beranda |
| `Home` / `End`          | Melompat ke awal atau akhir rak Beranda     |

---

## 3. Daftar Akun, Masuk, dan Pengaturan Profil

### Membuat Akun (`/register`)

Buka halaman **Daftar Akun** dari pojok kanan atas atau menu profil. Anda bisa mendaftar dengan dua cara: mengisi **Nama lengkap** (2 sampai 80 karakter), alamat email valid, dan kata sandi (6 sampai 72 karakter), atau langsung masuk memakai tombol **Google** (Google OAuth).

### Masuk Akun (`/login`)

Masuk menggunakan email dan kata sandi yang sudah terdaftar, atau klik tombol **Google** jika akun Anda terhubung dengan Google OAuth.

### Pengaturan Akun (`/settings`)

Setelah masuk, buka **Pengaturan Akun** lewat menu profil atau tekan `G` lalu `S`. Di halaman ini Anda dapat mengganti foto profil (JPG, PNG, atau WebP, maksimal 5 MB) atau menghapusnya, memperbarui nama tampilan dan alamat email, serta mengganti kata sandi (6 sampai 72 karakter). Jika akun sebelumnya memakai kata sandi, masukkan kata sandi lama sebelum menyimpan kata sandi baru.

---

## 4. Mencari dan Menjelajahi Tempat Kuliner

### Beranda (`/`)

Halaman utama merangkum kuliner Batang ke dalam lima bagian:

- **Popular Spotlight:** Menampilkan hingga 5 tempat teratas berdasarkan jumlah ulasan, rating, dan _Explore Score_.
- **Pembaruan Komunitas Terbaru:** Memuat ulasan terbaru dan tempat yang baru ditambahkan warga.
- **Hidden Gem Batang:** Rak horizontal berisi tempat berating tinggi yang belum banyak terekspos.
- **Baru Ditambahkan:** Daftar tempat kuliner yang paling baru masuk ke direktori.
- **Direktori Kategori dan Kawasan:** Klik salah satu kategori atau kawasan untuk langsung membuka **Jelajah** dengan filter tersebut aktif.

### Jelajah (`/explore`)

Gunakan **Jelajah** untuk menyaring daftar tempat secara rinci. Anda dapat mengetik kata kunci (mencocokkan nama, kategori, kawasan, alamat, dan deskripsi) lalu menggabungkannya dengan filter berikut:

- **Kategori:** `Makanan berat`, `Minuman`, `Street food`, `Dessert`.
- **Kawasan Batang:** `Batang Kota`, `KITB / Gringsing`, `Sigandu & Klidang`, `Bandar`, `Limpung`, `Subah`, `Tulis`.
- **Kisaran Harga:** `< Rp 25.000`, `Rp 25.000 - Rp 50.000`, `Rp 50.000 - Rp 100.000`, `> Rp 100.000`.
- **Rating Minimum:** `Semua Rating`, `2.0+`, `2.5+`, `3.0+`, `3.5+`, `4.0+`, `4.5+`.
- **Status Verifikasi:** `Terverifikasi Pemilik`, `Terverifikasi Komunitas`, atau `Belum Terverifikasi`.
- **Filter Tambahan:** Hanya _Hidden Gem_ dan hanya tempat yang sudah Anda simpan.

Daftar hasil dapat diurutkan berdasarkan `Explore Score` (bawaan), `Rating Tertinggi`, `Ulasan Terbanyak`, `Paling Sering Dilihat`, `Terbaru Ditambahkan`, `Nama A-Z`, atau `Nama Z-A`. Gunakan tombol pengalih tampilan untuk berpindah antara daftar **Grid** dan **Peta Interaktif**.

### Hidden Gems (`/hidden-gem`)

Halaman **Hidden Gems** dibuat supaya warung kecil berkualitas tidak tenggelam oleh tempat makan yang sudah ramai ulasan. Agar masuk ke daftar ini, tempat harus memiliki rating rata-rata minimal **4.0** dan paling sedikit **1 ulasan tertulis**. Urutannya memakai _Hidden Gem Score_, yang memberi bobot lebih besar kepada tempat berating tinggi dengan jumlah ulasan dan kunjungan halaman (_views_) yang masih rendah. Daftar ini juga mendukung filter kata kunci, kategori, kawasan, status verifikasi, serta tampilan Grid atau Peta.

---

## 5. Detail Tempat, Peta, dan Daftar Disimpan

Klik kartu tempat untuk membuka halaman **Detail Tempat** (`/places/:slug`). Halaman ini memuat galeri foto, kategori, lencana verifikasi, rating rata-rata, jumlah ulasan, jumlah dilihat, deskripsi, alamat, kawasan, jam buka (WIB), kisaran harga, nomor telepon atau WhatsApp (jika diisi), serta nilai **Explore Score** dan **Hidden Gem Score**.

Anda bisa melakukan tindakan berikut di halaman detail:

1. **Menyimpan ke Disimpan:** Klik **Simpan** (perlu login) untuk memasukkan tempat ke halaman **Disimpan** (`/bookmarks`). Di `/bookmarks`, Anda bisa mencari lagi daftar simpanan dan berpindah antara tampilan Grid atau Peta.
2. **Membaca dan menyaring ulasan:** Klik batang bintang `1` sampai `5` pada ringkasan rating untuk menyaring ulasan berdasarkan bintang tersebut, klik **Suka** pada ulasan yang membantu, atau baca balasan resmi dari pemilik usaha di bawah ulasan.
3. **Melihat lokasi di peta:** Periksa pin lokasi pada peta **Lokasi di Batang** dan buka tautan **Google Maps** untuk petunjuk arah.
4. **Berinteraksi langsung:** Klik **Tulis Rating & Ulasan** untuk mengirim ulasan lewat dialog, klik **Klaim Profil Usaha Ini** jika tempat belum diklaim, atau klik **Perbarui / Usulkan Edit** (tersedia untuk pengguna login pada tempat yang belum diklaim, serta untuk admin).

---

## 6. Berkontribusi dan Sistem XP

Warga terdaftar dapat menambah atau melengkapi data kuliner lewat dasbor **Kontribusi** (`/contribute`). Halaman ini menampilkan total XP, progres level (Level 1 sampai Level 15), daftar tempat yang masih kekurangan ulasan, foto, atau nomor kontak (**Butuh Kontribusi**), serta linimasa kontribusi pribadi Anda.

| Aktivitas Kontribusi                                                  | Perolehan XP |
| :-------------------------------------------------------------------- | :----------: |
| **Tambah Tempat** (`/contribute/add-place`)                           |    +15 XP    |
| **Tulis Ulasan** (`/contribute/write-review` atau dari detail tempat) |    +8 XP     |
| **Tambah Foto Tempat** (lewat menu Perbarui Info)                     |    +5 XP     |
| **Perbarui Info / Usulan Edit Disetujui** (`/contribute/update-info`) |    +4 XP     |

Jenjang level dimulai dari **Level 1 (Penjelajah Baru)** pada `0 XP`, **Level 2 (Penjelajah Aktif)** pada `100 XP`, **Level 3 (Pencicip Lokal)** pada `220 XP`, hingga **Level 15 (Duta Kuliner Batang)** pada `5.200 XP`.

### Menambah Tempat Baru (`/contribute/add-place`)

1. Isi **Nama Tempat**, **Kategori**, **Kawasan**, dan **Alamat lengkap**.
2. Isi **Jam Operasional** dalam format 24 jam `JJ.MM - JJ.MM` (atau pilih **Buka 24 Jam**) dan **Kisaran Harga** (rentang Rp 1.000 sampai Rp 10.000.000).
3. Tulis deskripsi singkat mengenai menu atau suasana tempat.
4. Tentukan koordinat di wilayah Batang dengan mengklik pin pada peta interaktif, memakai lokasi GPS perangkat, atau menempelkan tautan Google Maps (tautan pendek maupun penuh otomatis diubah menjadi koordinat).
5. Unggah foto awal (JPG, PNG, atau WebP, maksimal 5 MB) dan periksa tampilannya pada pratinjau kartu di sisi kanan.
6. Jika ada, lampirkan dokumen legalitas usaha seperti NIB, SKU, atau SIUP (PDF, JPG, PNG, atau WebP, maksimal 10 MB) untuk membantu proses verifikasi.
7. Kirim formulir untuk menerbitkan profil tempat dan memperoleh +15 XP.

### Menulis Ulasan (`/contribute/write-review` atau dari Detail Tempat)

Setiap akun hanya bisa menulis **1 ulasan per tempat**; mengirim ulang lewat API akan memperbarui ulasan Anda sebelumnya. Pilih tempat yang belum pernah Anda ulas, tentukan rating **1 sampai 5 bintang**, lalu tulis komentar sepanjang **1 sampai 2.000 karakter**. Pada halaman `/contribute/write-review`, tersedia tombol tag kesan cepat (misalnya _Porsi mengenyangkan_ atau _Harga ramah di kantong_) untuk membantu menyusun kalimat ulasan. Setelah diterbitkan (+8 XP), **Explore Score** dan **Hidden Gem Score** tempat diperbarui otomatis.

### Memperbarui Info dan Mengelola Foto (`/contribute/update-info`)

Pilih tempat yang ingin dikoreksi, lalu ubah **Alamat**, **Jam operasional**, **Kisaran harga**, **Nomor WhatsApp**, atau **Deskripsi** beserta catatan alasan perubahan.

Hak sunting bergantung pada status tempat dan akun Anda:

- Jika tempat **belum diklaim** dan Anda **pembuat tempat tersebut** (atau Anda **Admin**), perubahan langsung tersimpan.
- Jika tempat **belum diklaim** dan Anda **bukan pembuatnya**, perubahan dikirim sebagai **Usulan Edit** untuk ditinjau pembuat tempat atau admin. Anda menerima +4 XP setelah usulan disetujui.
- Jika tempat **sudah diklaim pemilik**, info dasar hanya bisa diubah oleh pemilik lewat **Usahamu** (`/owner`) atau oleh admin.

Di halaman yang sama, Anda juga dapat mengunggah foto tempat baru (JPG, PNG, WebP, maksimal 5 MB per foto, +5 XP) atau menghapus foto yang Anda kelola.

---

## 7. Klaim Usaha dan Dasbor Usahamu

Pemilik usaha tidak wajib memiliki akun agar usahanya muncul di Darasa. Jika profil usaha sudah terdaftar dan Anda ingin mengelolanya sendiri, ajukan klaim kepemilikan.

### Mengajukan Klaim (`/claim`)

1. Buka halaman **Detail Tempat** usaha Anda yang belum diklaim, lalu klik **Klaim Profil Usaha Ini**.
2. Isi peran Anda di usaha tersebut (misalnya _Pemilik Usaha_ atau _Manajer_), nomor WhatsApp aktif (`+62...`), dan catatan pendukung (maksimal 2.000 karakter).
3. Unggah **1 sampai 5 dokumen bukti** (NIB, SKU, SIUP, atau bukti sah lain dalam format PDF, JPG, PNG, atau WebP, maksimal 10 MB per berkas). Dokumen ini disimpan secara privat dan hanya bisa dibuka oleh pengaju serta administrator.
4. Kirim pengajuan dan pantau statusnya (`Menunggu`, `Disetujui`, atau `Ditolak`) di bagian bawah `/claim` atau di `/owner`.

Beberapa orang boleh mengajukan klaim untuk tempat yang sama selama belum ada klaim yang disetujui; pengajuan bukan berarti langsung disetujui karena admin yang memutuskan. Satu akun hanya dapat memiliki satu klaim `Menunggu` per tempat. Begitu admin menyetujui satu klaim, klaim lain yang masih menunggu untuk tempat itu otomatis ditolak. Jika klaim ditolak, Anda dapat mengajukan ulang dengan bukti yang lebih lengkap.

### Mengelola Usaha di Usahamu (`/owner`)

Setelah klaim disetujui, peran akun Anda berubah menjadi `owner`, profil tempat mendapat lencana **Terverifikasi Pemilik**, dan menu **Usahamu** (`/owner`) terbuka:

1. Pilih usaha dari daftar **Usahamu** (jika Anda mengklaim lebih dari satu cabang atau usaha, semuanya tampil di sini).
2. Lihat ringkasan performa tempat: rating rata-rata, jumlah ulasan, total tayangan halaman, **Explore Score**, dan **Hidden Gem Score**.
3. Perbarui **Nama usaha**, **Alamat**, **Jam operasional**, **Kisaran harga**, **Nomor WhatsApp/telepon**, dan **Deskripsi**. Kategori, kawasan/koordinat peta, serta status verifikasi tidak dapat diubah dari dasbor pemilik; hubungi admin bila data lokasi atau kategori perlu dikoreksi.
4. Balas ulasan pelanggan dari tab/panel ulasan. Setiap ulasan dapat diberi satu balasan resmi pemilik (maksimal 1.000 karakter) yang bisa diedit kembali.

---

## 8. Konsol Verifikasi Admin

Akun `admin` mengakses **Verifikasi Admin** (`/admin`) untuk memantau ringkasan antrean dan bekerja di empat tab:

- **Klaim Profil Usaha (`?tab=claims`):** Menyaring klaim (`Semua`, `Menunggu`, `Disetujui`, `Ditolak`), memeriksa kontak serta dokumen legalitas privat, lalu menyetujui atau menolak klaim disertai catatan keputusan.
- **Verifikasi & Edit Tempat (`?tab=places`):** Mencari tempat (daftar belum terverifikasi diprioritaskan), mengatur status ke **Terverifikasi Komunitas**, **Terverifikasi Pemilik** (bila tersedia dokumen legalitas), atau mereset ke **Belum Terverifikasi**. Tersedia pula editor penuh (`/admin/places/:slug/edit`) untuk mengubah seluruh kolom, koordinat, foto, atau mengarsipkan tempat, serta tombol hapus ulasan di halaman detail tempat.
- **Usulan Edit (`?tab=suggestions`):** Memeriksa perbandingan data usulan komunitas (`place_suggestions`) dan menyetujui (otomatis memperbarui profil tempat dan memberi +4 XP ke pengusul) atau menolaknya.
- **Pengguna (`?tab=users`):** Mencari pengguna, membuka statistik dan riwayat XP pengguna (`/admin/users/:userId`), serta mengubah nama, email, atau peran akun.

---

## 9. Pertanyaan yang Sering Muncul

**Apakah Darasa melayani pesan-antar makanan atau pembayaran online?**
Tidak. Darasa hanya menyajikan informasi tempat makan (lokasi, kisaran harga, jam buka, kontak, foto, dan ulasan) agar warga lebih mudah menemukan dan mendatangi atau menghubungi usaha tersebut secara langsung.

**Apakah saya harus membuat akun hanya untuk mencari tempat makan?**
Tidak. Pengunjung tanpa akun bebas membuka Beranda, Jelajah, _Hidden Gems_, peta, dan semua ulasan. Akun baru dibutuhkan saat menyimpan tempat, memberi atau menyukai ulasan, menambah/mengoreksi data dan foto, atau mengklaim profil usaha.

**Mengapa tempat yang sudah diklaim tidak bisa saya edit dari halaman Kontribusi?**
Profil yang sudah diklaim pemilik dikunci dari suntingan komunitas agar data resmi pemilik tidak tertimpa. Perubahan pada tempat tersebut dilakukan oleh pemilik lewat **Usahamu** atau oleh **Administrator**.

**Mengapa tempat dengan rating 4.5 belum muncul di Hidden Gems?**
Syarat masuk _Hidden Gems_ adalah rating rata-rata minimal **4.0** dan paling sedikit **1 ulasan tertulis**. Selain itu, tempat yang sudah memiliki banyak ulasan dan tayangan mendapat _Hidden Gem Score_ lebih kecil karena sudah cukup dikenal.
