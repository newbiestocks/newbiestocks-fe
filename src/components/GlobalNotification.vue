<script setup>
import { CheckCircle2, CircleAlert, Info, TriangleAlert, X } from 'lucide-vue-next'
import { notification, dismissNotification, pauseNotification, resumeNotification } from '../shared/notifications'
const icons = { success: CheckCircle2, error: CircleAlert, warning: TriangleAlert, info: Info }
</script>

<template>
    <Transition name="fade-slide" mode="out-in" appear>
      <div v-if="notification" :key="notification.id" class="global-notification box-border mb-3 w-full min-w-0 rounded-lg border px-3 py-2.5" :class="`global-notification--${notification.type}`" :role="notification.type === 'error' ? 'alert' : 'status'" aria-atomic="true" @mouseenter="pauseNotification" @mouseleave="resumeNotification" @focusin="pauseNotification" @focusout="resumeNotification">
        <div class="flex min-w-0 items-start gap-2">
          <component :is="icons[notification.type] || Info" :size="18" class="mt-px shrink-0" aria-hidden="true" />
          <div class="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-2 [overflow-wrap:anywhere]"><p class="m-0 text-xs font-semibold leading-5">{{ notification.title }}</p><p v-if="notification.text" class="m-0 text-xs leading-5 text-(--ink)">{{ notification.text }}</p></div>
          <button type="button" class="mt-px flex size-[18px] shrink-0 items-center justify-center rounded bg-transparent p-0 text-inherit" aria-label="Tutup notifikasi" @click="dismissNotification()"><X :size="14" aria-hidden="true" /></button>
        </div>
      </div>
    </Transition>
</template>
