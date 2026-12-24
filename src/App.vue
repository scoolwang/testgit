<script setup>
import { computed, onBeforeUnmount, ref } from 'vue'

const PRESETS = [
  { minutes: 5, label: '5 分钟1' },
  { minutes: 15, label: '15 分钟' },
  { minutes: 30, label: '30 分钟' },
  { minutes: 60, label: '1 小时' },
]

const RING_RADIUS = 124
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS

const presetMinutes = ref(15)
const totalMs = computed(() => presetMinutes.value * 60 * 1000)
const remainingMs = ref(presetMinutes.value * 60 * 1000)
// idle 待开始 | running 计时中 | paused 已暂停 | finished 时间到
const status = ref('idle')

let endAt = 0
let ticker = null

const secondsLeft = computed(() => Math.max(0, Math.ceil(remainingMs.value / 1000)))
const timeText = computed(() => {
  const total = secondsLeft.value
  const minutes = Math.floor(total / 60)
  const seconds = total % 60
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
})

const progress = computed(() => {
  if (status.value === 'finished') return 0
  return Math.min(1, Math.max(0, remainingMs.value / totalMs.value))
})
const ringOffset = computed(() => RING_CIRCUMFERENCE * (1 - progress.value))

const statusText = computed(() => {
  switch (status.value) {
    case 'running':
      return '专注中'
    case 'paused':
      return '已暂停'
    case 'finished':
      return '时间到'
    default:
      return '准备好就开始吧'
  }
})

const primaryLabel = computed(() => {
  switch (status.value) {
    case 'running':
      return '暂停'
    case 'paused':
      return '继续'
    case 'finished':
      return '重新开始'
    default:
      return '开始'
  }
})

let audioCtx = null

function ensureAudio() {
  const AudioCtor = window.AudioContext || window.webkitAudioContext
  if (!AudioCtor) return
  if (!audioCtx) {
    try {
      audioCtx = new AudioCtor()
    } catch {
      audioCtx = null
    }
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {})
  }
}

function playChime() {
  if (!audioCtx) return
  try {
    const now = audioCtx.currentTime
    ;[0, 0.2].forEach((delay, index) => {
      const osc = audioCtx.createOscillator()
      const gain = audioCtx.createGain()
      osc.type = 'sine'
      osc.frequency.value = index === 0 ? 880 : 1174.66
      gain.gain.setValueAtTime(0.0001, now + delay)
      gain.gain.exponentialRampToValueAtTime(0.16, now + delay + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.0001, now + delay + 0.3)
      osc.connect(gain)
      gain.connect(audioCtx.destination)
      osc.start(now + delay)
      osc.stop(now + delay + 0.32)
    })
  } catch {
    // 提示音不可用时保持静默，页面提示仍然有效
  }
}

function stopTicker() {
  if (ticker !== null) {
    clearInterval(ticker)
    ticker = null
  }
}

function finish() {
  stopTicker()
  remainingMs.value = 0
  status.value = 'finished'
  playChime()
}

function tick() {
  remainingMs.value = Math.max(0, endAt - Date.now())
  if (remainingMs.value <= 0) finish()
}

function runFrom(remaining) {
  remainingMs.value = remaining
  status.value = 'running'
  endAt = Date.now() + remaining
  stopTicker()
  ticker = setInterval(tick, 200)
}

function handlePrimary() {
  if (status.value === 'running') {
    const remaining = Math.max(0, endAt - Date.now())
    stopTicker()
    if (remaining <= 0) {
      finish()
      return
    }
    remainingMs.value = remaining
    status.value = 'paused'
    return
  }

  ensureAudio()
  if (status.value === 'finished' || status.value === 'idle') {
    runFrom(totalMs.value)
    return
  }
  // paused：从暂停处继续
  runFrom(remainingMs.value)
}

function reset() {
  stopTicker()
  status.value = 'idle'
  remainingMs.value = totalMs.value
}

function selectPreset(minutes) {
  stopTicker()
  presetMinutes.value = minutes
  remainingMs.value = minutes * 60 * 1000
  status.value = 'idle'
}

onBeforeUnmount(() => {
  stopTicker()
  if (audioCtx) {
    audioCtx.close().catch(() => {})
    audioCtx = null
  }
})
</script>

<template>
  <main class="page">
    <section
      class="timer-card"
      :class="{ 'is-finished': status === 'finished' }"
      aria-labelledby="timer-title"
    >
      <header class="card-head">
        <p class="eyebrow">专注计时</p>
        <h1 id="timer-title">给这一刻定个时长</h1>
        <p class="subtitle">选好时长，点击开始；结束时会提醒你。</p>
      </header>

      <div class="presets" role="group" aria-label="选择倒计时时长">
        <button
          v-for="preset in PRESETS"
          :key="preset.minutes"
          type="button"
          class="preset"
          :class="{ active: preset.minutes === presetMinutes }"
          :aria-pressed="preset.minutes === presetMinutes"
          @click="selectPreset(preset.minutes)"
        >
          {{ preset.label }}
        </button>
      </div>

      <div class="dial" :class="{ 'is-finished': status === 'finished' }">
        <svg viewBox="0 0 280 280" aria-hidden="true">
          <circle class="ring-track" cx="140" cy="140" :r="RING_RADIUS" />
          <circle
            class="ring-progress"
            cx="140"
            cy="140"
            :r="RING_RADIUS"
            :stroke-dasharray="RING_CIRCUMFERENCE"
            :stroke-dashoffset="ringOffset"
          />
        </svg>
        <div class="readout">
          <span class="time" role="timer">{{ timeText }}</span>
          <span class="status" :class="{ done: status === 'finished' }">{{ statusText }}</span>
        </div>
      </div>

      <p class="finished-note" role="status" aria-live="polite">
        <template v-if="status === 'finished'">时间到！这一轮完成了，可以重新开始。</template>
      </p>

      <div class="controls">
        <button type="button" class="btn primary" @click="handlePrimary">
          {{ primaryLabel }}
        </button>
        <button
          type="button"
          class="btn ghost"
          :disabled="status === 'idle'"
          @click="reset"
        >
          重置
        </button>
      </div>
    </section>
  </main>
</template>

<style>
:root {
  --accent: #2f7d6b;
  --accent-deep: #235f52;
  --accent-soft: #e4f1ec;
  --done: #d97757;
  --done-deep: #c4633f;
  --ink: #1e2a28;
  --muted: #74827e;
  --line: #e4e9e6;
  --card: rgba(255, 255, 255, 0.88);
}

* {
  box-sizing: border-box;
}

html,
body,
#app {
  min-height: 100%;
  margin: 0;
}

body {
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'PingFang SC',
    'Hiragino Sans GB', 'Microsoft YaHei', sans-serif;
  color: var(--ink);
  background:
    radial-gradient(circle at 15% 18%, rgba(47, 125, 107, 0.13), transparent 45%),
    radial-gradient(circle at 85% 82%, rgba(217, 119, 87, 0.11), transparent 48%),
    #f3f1ea;
  -webkit-font-smoothing: antialiased;
}

.page {
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 32px 20px;
}

.timer-card {
  width: min(440px, 100%);
  padding: 40px 36px 32px;
  border-radius: 32px;
  background: var(--card);
  border: 1px solid rgba(255, 255, 255, 0.9);
  box-shadow:
    0 24px 60px -24px rgba(31, 53, 48, 0.28),
    0 2px 8px rgba(31, 53, 48, 0.04);
  -webkit-backdrop-filter: blur(18px);
  backdrop-filter: blur(18px);
  text-align: center;
  animation: rise 0.5s ease both;
  transition: box-shadow 0.4s ease;
}

.timer-card.is-finished {
  box-shadow:
    0 24px 60px -24px rgba(217, 119, 87, 0.36),
    0 2px 8px rgba(31, 53, 48, 0.04);
}

@keyframes rise {
  from {
    opacity: 0;
    transform: translateY(10px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.card-head {
  margin-bottom: 4px;
}

.eyebrow {
  margin: 0;
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.28em;
  color: var(--accent);
}

.card-head h1 {
  margin: 12px 0 8px;
  font-size: 26px;
  font-weight: 700;
  letter-spacing: 0.01em;
}

.subtitle {
  margin: 0;
  font-size: 14px;
  line-height: 1.6;
  color: var(--muted);
}

.presets {
  display: flex;
  gap: 10px;
  margin: 26px 0 28px;
}

.preset {
  flex: 1;
  padding: 11px 0;
  border-radius: 14px;
  border: 1px solid var(--line);
  background: #ffffff;
  color: var(--muted);
  font-family: inherit;
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
  transition:
    background 0.2s ease,
    border-color 0.2s ease,
    color 0.2s ease,
    box-shadow 0.2s ease;
}

.preset:hover {
  border-color: #cfd9d4;
  color: var(--ink);
}

.preset.active {
  background: var(--accent-soft);
  border-color: rgba(47, 125, 107, 0.5);
  color: var(--accent-deep);
  font-weight: 600;
}

.preset:focus-visible,
.btn:focus-visible {
  outline: none;
  box-shadow: 0 0 0 4px rgba(47, 125, 107, 0.22);
}

.dial {
  position: relative;
  width: min(280px, 68vw);
  aspect-ratio: 1;
  margin: 0 auto;
}

.dial.is-finished {
  animation: ringPulse 0.6s ease;
}

@keyframes ringPulse {
  0% {
    transform: scale(1);
  }
  40% {
    transform: scale(1.04);
  }
  100% {
    transform: scale(1);
  }
}

.dial svg {
  display: block;
  width: 100%;
  height: 100%;
  transform: rotate(-90deg);
}

.ring-track,
.ring-progress {
  fill: none;
  stroke-width: 14;
}

.ring-track {
  stroke: #e9edea;
}

.ring-progress {
  stroke: var(--accent);
  stroke-linecap: round;
  transition:
    stroke-dashoffset 0.25s linear,
    stroke 0.3s ease,
    opacity 0.3s ease;
}

.dial.is-finished .ring-progress {
  stroke: var(--done);
  opacity: 0;
}

.readout {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  pointer-events: none;
}

.time {
  font-size: 56px;
  font-weight: 700;
  line-height: 1;
  letter-spacing: 1px;
  font-variant-numeric: tabular-nums;
  color: var(--ink);
  transition: color 0.3s ease;
}

.dial.is-finished .time {
  color: var(--done);
}

.status {
  font-size: 13px;
  letter-spacing: 0.12em;
  color: var(--muted);
  transition: color 0.3s ease;
}

.status.done {
  color: var(--done);
  font-weight: 600;
}

.finished-note {
  min-height: 20px;
  margin: 14px 0 16px;
  font-size: 13px;
  line-height: 20px;
  color: var(--done);
  font-weight: 500;
}

.controls {
  display: flex;
  gap: 12px;
}

.btn {
  height: 48px;
  border-radius: 16px;
  font-family: inherit;
  font-size: 15px;
  font-weight: 600;
  cursor: pointer;
  transition:
    transform 0.15s ease,
    background 0.2s ease,
    box-shadow 0.2s ease,
    border-color 0.2s ease,
    color 0.2s ease;
}

.btn:active:not(:disabled) {
  transform: scale(0.985);
}

.btn.primary {
  flex: 1;
  border: none;
  background: var(--accent);
  color: #ffffff;
  box-shadow: 0 12px 24px -12px rgba(47, 125, 107, 0.8);
}

.btn.primary:hover {
  background: var(--accent-deep);
}

.timer-card.is-finished .btn.primary {
  background: var(--done);
  box-shadow: 0 12px 24px -12px rgba(217, 119, 87, 0.85);
}

.timer-card.is-finished .btn.primary:hover {
  background: var(--done-deep);
}

.btn.ghost {
  min-width: 96px;
  border: 1px solid var(--line);
  background: transparent;
  color: var(--muted);
}

.btn.ghost:hover:not(:disabled) {
  border-color: #cfd9d4;
  background: rgba(255, 255, 255, 0.6);
  color: var(--ink);
}

.btn.ghost:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

@media (max-width: 420px) {
  .timer-card {
    padding: 30px 22px 26px;
    border-radius: 26px;
  }

  .time {
    font-size: 48px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .timer-card,
  .dial.is-finished {
    animation: none;
  }

  .ring-progress,
  .btn,
  .preset {
    transition: none;
  }
}
</style>
