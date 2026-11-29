<script setup>
// Status koneksi diterima dari halaman; tombol mengirim permintaan cek ulang.
defineProps({ status: { type: String, required: true } })
defineEmits(['retry'])
</script>
<template>
    <div class="overview">
    <section class="hero">
      <p class="eyebrow">SELAMAT DATANG DI NEWBIE STOCKS</p>
      <h1>Mulai perjalanan investasimu dengan lebih terarah.</h1>
      <p class="intro">Ruang untuk memahami pasar saham Indonesia, mengelola portofolio, dan belajar melalui simulasi.</p>
      <div class="notice"><span class="dot w-[8px] h-[8px] rounded-[50%] bg-(--teal) [flex:none]"></span><span v-if="status === 'loading'">Memeriksa koneksi aplikasi...</span><span v-else-if="status === 'ready'">Backend dan database terhubung</span><span v-else>Backend atau database belum siap. <button @click="$emit('retry')">Coba lagi</button></span></div>
    </section>
    <section class="cards" aria-label="Rencana fitur">
      <article><span>01 / PASAR</span><h2>Kenali pergerakan</h2><p>Data pasar dan informasi emiten akan tersedia pada tahap berikutnya.</p></article>
      <article><span>02 / PORTOFOLIO</span><h2>Pantau progres</h2><p>Catat dan evaluasi portofolio pribadi dalam satu tempat.</p></article>
      <article><span>03 / SIMULASI</span><h2>Belajar tanpa transaksi nyata</h2><p>Paper trading direncanakan sebagai sarana latihan.</p></article>
    </section>
    </div>
</template>
