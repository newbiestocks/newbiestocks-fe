<script setup>
import GlobalNotification from '../components/GlobalNotification.vue'
</script>
<template>
  <section class="panel bg-(--surface) [border:1px_solid_var(--line)] rounded-[14px] p-[22px] m-[20px_0] max-w-[960px]">
    <p class="eyebrow">SUMBER DATA PASAR</p>
    <h1>Sumber data saham</h1>
    <p>Saham menggunakan impor BEI EOD. IHSG menggunakan penutupan historis Yahoo. Perbandingan provider saham telah dihentikan.</p>
    <GlobalNotification />
    <RouterLink to="/stocks">Buka Data Saham</RouterLink>
  </section>
</template>
