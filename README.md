# YT Super Comments 💬

[![Manifest V3](https://img.shields.io/badge/Chrome--Extension-Manifest--V3-blue?style=for-the-badge&logo=google-chrome&logoColor=white)](https://developer.chrome.com/docs/extensions/mv3/intro/)
[![Apple Aesthetic](https://img.shields.io/badge/UI--Style-Apple--Frosted--Glass-grey?style=for-the-badge&logo=apple&logoColor=white)](#desain-antarmuka--estetika)
[![JavaScript](https://img.shields.io/badge/Language-Vanilla--JavaScript-yellow?style=for-the-badge&logo=javascript&logoColor=black)](#prinsip-clean-code)

**YT Super Comments** adalah ekstensi Google Chrome modern (Manifest V3) yang mempermudah kreator konten, periset pasar, dan developer untuk mengumpulkan, menyalin, dan mengunduh seluruh komentar YouTube dari video apa pun secara instan.

Ekstensi ini dilengkapi dengan **Floating Control Widget** yang mengadopsi bahasa desain **Apple iOS & macOS (Frosted Glass Sheet)** dengan sistem tipografi **SF Mono** yang sangat presisi, elegan, dan dinamis.

---

## ✨ Fitur Unggulan

*   **Desain Apple Frosted Glass Aesthetic 🍎**:
    *   Antarmuka melayang glassmorphic berkabut (`backdrop-filter: blur(20px) saturate(180%)`) yang terkurasi sangat detail mengikuti spesifikasi iOS & macOS sheet materials.
    *   Mengadopsi sistem font **SF Mono** Apple untuk presisi angka statistik dan keselarasan antarmuka.
    *   Ikon kontrol bulat yang terintegrasi halus dengan efek transisi mikro 60fps terakselerasi perangkat keras (GPU).
*   **Auto-Scroll Engine Cerdas 🔄**:
    *   Gulir halaman YouTube otomatis secara dinamis guna memicu pemuatan malas (*lazy load*) komentar YouTube.
    *   Deteksi akhir halaman pintar (berhenti otomatis jika tidak ada komentar baru yang dimuat).
    *   Batas komentar (*limit*) default sebesar **200 komentar** yang dapat dikustomisasi secara instan menjadi **100, 500, 1000, atau Tanpa Batas ("Unlimited")**.
*   **Ekspor Data Multi-Format 💾**:
    *   **Copy All**: Menyalin komentar terformat rapi langsung ke papan klip (*clipboard*).
    *   **Unduh TXT**: Menyimpan dokumen teks rapi dengan nama berkas otomatis berformat **`Judul_Video-tanggal.txt`**.
    *   **Unduh CSV**: Menyimpan data berstruktur (`Author`, `Comment`, `Likes`, `Date`, `Profile URL`) terenkripsi **UTF-8 BOM** agar terbaca sempurna di Microsoft Excel / Google Sheets tanpa merusak karakter emoji.
    *   **Unduh JSON**: Menyediakan berkas JSON berstruktur lengkap dengan metadata video bagi kebutuhan pemrograman atau data analisis lanjutan.
*   **Penyesuaian Mode Gelap/Terang Otomatis 🌗**:
    *   Panel memantau dan menyesuaikan warna latar belakang, teks, dan border secara dinamis mengikuti pengaturan tema aktif YouTube (Dark/Light Mode).
*   **Toolbar Statistik Interaktif 📊**:
    *   Menu popup ekstensi di toolbar Chrome menampilkan statistik kumulatif total komentar yang telah berhasil Anda unduh sepanjang masa dengan animasi angka dinamis.

---

## 🛠️ Struktur Proyek

Proyek ini dirancang menggunakan standar **Manifest V3** yang mandiri tanpa pustaka eksternal pihak ketiga (Zero Dependencies) agar berukuran sangat kecil (hanya beberapa kilobyte) dan berjalan sangat kencang.

```
yt-super-comments/
├── manifest.json         # Konfigurasi ekstensi Chrome Manifest V3
├── background.js         # Service worker latar belakang untuk transisi tab SPA YouTube
├── content.js            # Logika inti scraper, auto-scroll engine, & parser file
├── content.css           # Styling Apple frosted-glass & animasi GPU-accelerated
├── popup.html            # UI popup minimalis di toolbar Chrome
├── popup.css             # Gaya CSS popup bertema SF Mono & neon blue
├── popup.js              # Animasi counter angka statistik kumulatif
├── README.md             # Dokumentasi resmi repositori ini
└── icons/                # Ikon resmi dalam resolusi 16x16, 48x48, dan 128x128
```

---

## 📦 Panduan Instalasi (Mode Pengembang)

Karena ekstensi ini belum dipublikasikan secara komersial di Chrome Web Store, Anda dapat memasangnya secara manual menggunakan langkah mudah berikut:

1.  **Unduh atau Klon Repositori**:
    *   Klon repositori ini atau unduh zip dan ekstrak folder proyek ini ke komputer Anda (misalnya ke `D:\Projects\yt-super-comments`).
2.  **Buka Halaman Ekstensi Chrome**:
    *   Buka browser Google Chrome Anda.
    *   Akses tautan **`chrome://extensions/`** di bilah alamat browser Anda.
3.  **Aktifkan Mode Pengembang (Developer Mode)**:
    *   Di pojok kanan atas halaman ekstensi Chrome, aktifkan tombol geser **Developer Mode** (Mode Pengembang).
4.  **Muat Ekstensi**:
    *   Di pojok kiri atas, klik tombol **Load unpacked** (Muat yang belum dikemas).
    *   Jendela berkas browser akan muncul. Pilih direktori utama folder proyek ini (direktori yang berisi file `manifest.json`).
    *   Klik **Select Folder** (Pilih Folder).
5.  **Selesai! 🎉**:
    *   Ekstensi **YT Super Comments** siap digunakan. Silakan buka salah satu video di YouTube untuk melihat Floating Control Widget melayang di pojok kanan bawah.

---

## 💡 Cara Penggunaan

1.  Buka video YouTube apa pun yang memiliki kolom komentar.
2.  Di pojok kanan bawah layar, klik **Ikon Bulat YT Super Comments** untuk memperluas dashboard panel mika.
3.  Pilih **Batas Komentar** (*Limit*) yang diinginkan pada menu pilihan (misalnya default 200 komentar).
4.  Klik tombol **"Mulai Gulir & Scrape"**. Layar akan menggulir ke bawah secara otomatis dan dashboard akan memperbarui progres pemuatan komentar secara real-time.
5.  Setelah proses selesai atau Anda berhentikan secara manual, klik salah satu tombol ekspor di bagian bawah panel (**Salin Komentar**, **Unduh TXT**, **Unduh CSV**, atau **Unduh JSON**).

---

## 🛡️ Prinsip Clean Code yang Diterapkan

Proyek ini mematuhi standar pemrograman bersih (*Clean Code Principles*) tingkat tinggi untuk menjamin kemudahan pemeliharaan (*maintainability*) dan performa terbaik:

*   **Pemisahan Tanggung Jawab (Separation of Concerns)**:
    *   `content.js` menangani seluruh manipulasi DOM YouTube dan logika komputasi data komentar.
    *   `content.css` sepenuhnya mengisolasi visualisasi, tata letak, dan animasi transisi.
    *   `background.js` secara mandiri mendengarkan event tingkat peramban (browser-level events).
*   **Enkapsulasi Lingkup (Scope Encapsulation)**:
    *   Seluruh logika `content.js` dibungkus dalam *Immediately Invoked Function Expression (IIFE)* `(function(){ ... })()` untuk mencegah pencemaran ruang lingkup global (*global scope pollution*) dan menghindari tabrakan variabel dengan pustaka internal milik YouTube.
*   **Keandalan Event Pointer (Pointer Event Stability)**:
    *   Menerapkan isolasi event `pointer-events: none !important` pada seluruh elemen anak di dalam tombol interaktif. Ini mencegah "fall-through" mouse pada tag SVG/Span, mengeliminasi stutter kursor, dan menjamin deteksi klik yang 100% andal.
*   **Akselerasi GPU Perangkat Keras**:
    *   Menghindari properti transition `all` yang memicu pemuatan ulang layout (*layout thrashing*). Menggunakan manipulasi properti transformasi `transform`, `opacity`, dan optimasi `will-change` guna menjamin rendering dinamis sehalus 60fps.
*   **Deduplikasi Data Efisien**:
    *   Penyaringan data ganda komentar menggunakan penanda unik string *hash* `Author + Teks` berkecepatan tinggi sebelum dimasukkan ke dalam antrean ekspor.

---

## 📄 Lisensi

Proyek ini dilisensikan di bawah **MIT License**. Silakan gunakan, modifikasi, dan distribusikan kode ini secara bebas bagi kepentingan pribadi maupun komersial Anda.

---

*Made with ❤️ for Creators, Researchers, and Developers.*
