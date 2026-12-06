# Panduan Peperiksaan Online

## 1. Cuba dahulu (mod demo)
Nyahzip folder, buka `index.html` dalam Chrome. Tekan **Admin** > **Masuk** > **Muat contoh** > **Simpan** > **Buka peperiksaan** > **Log keluar**, kemudian jawab sebagai pelajar.
Data demo kekal dalam pelayar itu sahaja.

## 2. Sambungkan Firebase (untuk kegunaan sebenar)
1. Pergi ke https://console.firebase.google.com dan cipta projek.
2. **Authentication > Sign-in method**: hidupkan **Anonymous** dan **Email/Password**.
3. **Authentication > Users**: tambah akaun guru. Salin **User UID**.
4. **Firestore Database**: cipta pangkalan data (production mode).
5. Dalam Firestore, cipta koleksi `admins`, dengan **Document ID = User UID** guru (tambah apa-apa medan, cth. `role` = `admin`).
6. **Firestore > Rules**: gantikan dengan isi `firestore.rules`, tekan **Publish**.
7. **Project settings > Your apps > Web**: salin `apiKey`, `authDomain`, `projectId`, `appId` ke dalam `config.js`.

## 3. Letakkan di internet
Muat naik semua fail ke hosting HTTPS (Firebase Hosting, Netlify atau GitHub Pages). Kamera memerlukan HTTPS.
Tambah domain hosting itu di **Authentication > Settings > Authorized domains**.
Pautan terus ke satu kertas: tambah `#KOD` pada hujung alamat.

## Perkara yang perlu diketahui
- Pelajar hanya boleh menyambung pada peranti dan pelayar yang sama.
- Jika halaman ditutup sehingga masa tamat, jawapan terakhir yang disimpan kekal sebagai **Draf**.
- Menutup peperiksaan menghentikan pelajar daripada menyimpan jawapan. Tutup hanya selepas semua selesai.
- Pelan percuma Firebase mempunyai had harian dan had storan. Gambar dan kamera menggunakan had ini; semak halaman Usage.
- Anda mengumpul No. KP dan gambar kamera: maklumkan pelajar, dan padam kertas selepas keputusan disimpan.
