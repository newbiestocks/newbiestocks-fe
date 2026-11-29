<script setup>
import GlobalNotification from '../components/GlobalNotification.vue'
// Halaman untuk alamat yang tidak dikenal; tetap berada di dalam shell aplikasi.
</script>
<template>
  <section class="panel bg-(--surface) [border:1px_solid_var(--line)] rounded-[14px] p-[22px] m-[20px_0] max-w-[960px]" role="alert">
    <p class="eyebrow">404</p>
    <h1>Halaman tidak ditemukan.</h1>
    <p>Alamat yang Anda buka tidak tersedia.</p>
    <GlobalNotification />
    <RouterLink to="/">Kembali ke dashboard</RouterLink>
  </section>
</template>
