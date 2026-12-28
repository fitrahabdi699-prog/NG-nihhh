# NG Nonton — deploy dan keamanan

Deploy ke Vercel (Node.js functions), bukan hosting statis saja. Isi `TMDB_API_KEY` di Project Settings > Environment Variables, lalu redeploy. Cabut/ganti key lama jika pernah ada di frontend atau Git. `SITE_URL` opsional: isi origin HTTPS domain produksi tanpa slash akhir (default https://nonton-gratis-film.vercel.app); perbarui juga URL sitemap di robots.txt bila domain berubah.

API TMDB memakai allowlist endpoint dan parameter. URL embed dipilih lewat fungsi server /api/sources, dengan validasi ID dan indeks; ini bukan autentikasi atau penyembunyian total. Browser harus menerima URL iframe, sehingga tetap terlihat di Network/Inspect. Kode frontend tetap dapat dilihat. Endpoint publik dapat dipanggil pihak lain. Untuk produksi aktifkan rate limiting/WAF di hosting, pantau kuota, dan gunakan sumber yang berizin. Jangan taruh secret di frontend atau repository.

SEO: daftarkan domain di Google Search Console, verifikasi dan submit /sitemap.xml. Sitemap mencakup halaman populer, bukan seluruh katalog. Pengindeksan dan posisi tidak dijamin. Halaman detail punya URL dan metadata server. Uji deploy dan playback di browser; ketersediaan sumber pihak ketiga tidak dijamin.
