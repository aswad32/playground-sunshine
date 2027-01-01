<script setup lang="ts">
import { ref, computed, onMounted, onBeforeUnmount, watch } from 'vue'
import { Clock, Copy, RotateCcw, Check } from 'lucide-vue-next'
import { timestampToDate, timestampToZone, dateToTimestamp } from '~/utils/unixTimestamp'
import { useClipboard } from '~/composables/useClipboard'

useSeoMeta({
  title: 'Unix Timestamp Converter - Playground Sunshine',
  description:
    'Convert Unix timestamps to UTC, local and named timezone dates, and vice versa, directly in your browser.',
})

// Timestamp → Date
const tsInput = ref('')
const tsUnit = ref<'seconds' | 'milliseconds'>('seconds')
const ready = ref(false)
const zone = ref('')
const zoneSuggestions = ref(['UTC', 'Asia/Kuala_Lumpur', 'America/New_York', 'Europe/London', 'Asia/Tokyo', 'Asia/Kathmandu', 'Australia/Sydney'])
const copiedTs = ref(false)
const copyError = ref(false)
let copyGeneration = 0
let copyTimer: ReturnType<typeof setTimeout> | undefined


const tsResult = computed(() => timestampToDate(tsInput.value, tsUnit.value))
const zoneResult = computed(() => timestampToZone(tsInput.value, tsUnit.value, zone.value))
const tsCopyText = computed(() => {
  if (!tsResult.value.utc) return ''
  const base = `UTC: ${tsResult.value.utc}\nLocal: ${tsResult.value.local}`
  return zoneResult.value.dateTime
    ? `${base}\n${zone.value.trim()}: ${zoneResult.value.dateTime} ${zoneResult.value.offset}`
    : base
})
function resetCopy() {
  copyGeneration++
  copiedTs.value = false
  copyError.value = false
  clearTimeout(copyTimer)
}
watch([tsInput, tsUnit, zone], resetCopy, { flush: 'sync' })
async function copyTs() {
  if (!tsCopyText.value || zoneResult.value.error) return
  resetCopy()
  const current = copyGeneration
  try {
    await navigator.clipboard.writeText(tsCopyText.value)
    if (current !== copyGeneration) return
    copiedTs.value = true
    copyError.value = false
    clearTimeout(copyTimer)
    copyTimer = setTimeout(() => { copiedTs.value = false }, 2000)
  } catch {
    if (current === copyGeneration) copyError.value = true
  }
}
function updateTimestamp(event: Event) {
  // Number inputs with v-model are automatically coerced by Vue.
  // Keep the converter's original string-based parsing contract.
  tsInput.value = (event.target as HTMLInputElement).value
}
onMounted(() => {
  ready.value = true
  if (typeof Intl.supportedValuesOf === 'function') {
    zoneSuggestions.value = [...new Set([...zoneSuggestions.value, ...Intl.supportedValuesOf('timeZone')])]
  }
})
onBeforeUnmount(resetCopy)


function useNow() {
  tsInput.value = tsUnit.value === 'seconds'
    ? String(Math.floor(Date.now() / 1000))
    : String(Date.now())
}

function clearTs() {
  tsInput.value = ''
  zone.value = ''
}

// Date → Timestamp
const dateInput = ref('')
const { copy: copyDate, copied: copiedDate } = useClipboard()

const dateResult = computed(() => dateToTimestamp(dateInput.value))

function clearDate() {
  dateInput.value = ''
}
</script>

<template>
  <main class="max-w-3xl mx-auto px-4 py-10 space-y-8" :aria-busy="!ready">
    <!-- Header -->
    <div>
      <h1 class="text-2xl font-bold text-gray-900">Unix Timestamp Converter</h1>
      <p class="mt-1 text-gray-500">
        Convert Unix timestamps to human-readable dates and vice versa.
      </p>
    </div>

    <!-- Section 1: Timestamp → Date -->
    <div class="bg-white border border-gray-200 rounded-xl p-5 space-y-4">
      <h2 class="text-base font-semibold text-gray-800">Timestamp → Date</h2>

      <div class="flex gap-2 flex-wrap">
        <div class="flex items-center gap-2 flex-1 basis-full sm:basis-0 min-w-0">
          <input
            id="ts-input"
            aria-label="Unix timestamp"
            :value="tsInput"
            :disabled="!ready"
            @input="updateTimestamp"
            type="number"
            placeholder="e.g. 1700000000"
            class="flex-1 min-w-0 rounded-lg border border-gray-300 px-3 py-2 text-sm font-mono text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>
        <div class="flex gap-1.5">
          <button
            :class="[
              'px-3 py-2 rounded-lg text-sm font-medium border transition-colors',
              tsUnit === 'seconds'
                ? 'bg-indigo-600 text-white border-indigo-600'
                : 'bg-white text-gray-600 border-gray-300 hover:bg-gray-50',
            ]"
            :disabled="!ready"
            :aria-pressed="tsUnit === 'seconds'"
            aria-label="Seconds"
            @click="tsUnit = 'seconds'"
          >
            s
          </button>
          <button
            :class="[
              'px-3 py-2 rounded-lg text-sm font-medium border transition-colors',
              tsUnit === 'milliseconds'
                ? 'bg-indigo-600 text-white border-indigo-600'
                : 'bg-white text-gray-600 border-gray-300 hover:bg-gray-50',
            ]"
            :disabled="!ready"
            :aria-pressed="tsUnit === 'milliseconds'"
            aria-label="Milliseconds"
            @click="tsUnit = 'milliseconds'"
          >
            ms
          </button>
        </div>
        <button
          class="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-gray-300 bg-white text-sm text-gray-700 hover:bg-gray-50 transition-colors"
          aria-label="Fill with current timestamp"
          :disabled="!ready"
          @click="useNow"
        >
          <Clock class="w-4 h-4" />
          Now
        </button>
        <button
          class="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-gray-300 bg-white text-sm text-gray-700 hover:bg-gray-50 transition-colors"
          :disabled="!ready"
          aria-label="Clear timestamp"
          @click="clearTs"
        >
          <RotateCcw class="w-3.5 h-3.5" />
          Clear
        </button>
      </div>

      <p
        v-if="tsResult.error"
        role="alert"
        aria-live="polite"
        class="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-4 py-2"
      >
        {{ tsResult.error }}
      </p>

      <div class="space-y-1">
        <label for="timestamp-zone" class="text-sm font-medium text-gray-700">Compare timezone (optional)</label>
        <input
          id="timestamp-zone"
          :value="zone"
          @input="zone = ($event.target as HTMLInputElement).value"
          type="text"
          list="timestamp-zone-options"
          maxlength="128"
          placeholder="e.g. Asia/Kuala_Lumpur"
          :disabled="!ready"
          autocomplete="off"
          spellcheck="false"
          aria-describedby="timestamp-zone-help"
          class="w-full min-w-0 rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
        />
        <datalist id="timestamp-zone-options">
          <option v-for="name in zoneSuggestions" :key="name" :value="name" />
        </datalist>
        <p id="timestamp-zone-help" class="text-xs text-gray-500">Enter a named IANA timezone to compare the same instant with its actual UTC offset. This does not change the timestamp or reverse conversion.</p>
        <p v-if="zoneResult.error" role="alert" class="text-sm text-red-600">{{ zoneResult.error }}</p>
      </div>
      <div v-if="tsResult.utc" role="region" aria-label="Timestamp result" class="space-y-2">
        <div class="flex items-center justify-between">
          <span class="text-sm font-medium text-gray-700">Result</span>
          <button
            class="flex items-center gap-1.5 text-sm text-indigo-600 hover:text-indigo-800 transition-colors"
            :disabled="!ready || !!zoneResult.error"
            aria-label="Copy timestamp result"
            @click="copyTs"
          >
            <Check v-if="copiedTs" class="w-3.5 h-3.5" />
            <Copy v-else class="w-3.5 h-3.5" />
            {{ copiedTs ? 'Copied!' : 'Copy' }}
          </button>
        </div>
        <div class="rounded-lg border border-gray-200 bg-gray-50 px-4 py-3 space-y-1 font-mono text-sm text-gray-900">
          <div data-testid="timestamp-utc" class="break-words"><span class="text-gray-500">UTC &nbsp;&nbsp;</span>{{ tsResult.utc }}</div>
          <div data-testid="timestamp-local" class="break-words"><span class="text-gray-500">Local </span>{{ tsResult.local }}</div>
          <div v-if="zoneResult.dateTime" data-testid="timestamp-zone-result" class="break-words">
            <span class="text-gray-500">{{ zone.trim() + ": " }}</span>{{ zoneResult.dateTime }} {{ zoneResult.offset }}
          </div>
        </div>
        <p v-if="copyError" role="alert" class="text-sm text-red-600">Could not copy. You can select and copy the result manually.</p>
      </div>
    </div>

    <!-- Section 2: Date → Timestamp -->
    <div class="bg-white border border-gray-200 rounded-xl p-5 space-y-4">
      <h2 class="text-base font-semibold text-gray-800">Date → Timestamp</h2>

      <p class="text-xs text-gray-500">Interpreted in your browser's local timezone.</p>
      <div class="flex gap-2 flex-wrap">
        <input
          id="date-input"
          v-model="dateInput"
          :disabled="!ready"
          aria-label="Local date and time"
          type="datetime-local"
          class="flex-1 min-w-0 rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
        />
        <button
          class="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-gray-300 bg-white text-sm text-gray-700 hover:bg-gray-50 transition-colors"
          :disabled="!ready"
          @click="clearDate"
        >
          <RotateCcw class="w-3.5 h-3.5" />
          Clear
        </button>
      </div>

      <p
        v-if="dateResult.error"
        role="alert"
        aria-live="polite"
        class="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-4 py-2"
      >
        {{ dateResult.error }}
      </p>

      <div v-if="!dateResult.error && dateInput" class="space-y-2">
        <div class="flex items-center justify-between">
          <span class="text-sm font-medium text-gray-700">Result</span>
          <button
            class="flex items-center gap-1.5 text-sm text-indigo-600 hover:text-indigo-800 transition-colors"
            @click="copyDate(`Seconds: ${dateResult.seconds}\nMilliseconds: ${dateResult.milliseconds}`)"
          >
            <Check v-if="copiedDate" class="w-3.5 h-3.5" />
            <Copy v-else class="w-3.5 h-3.5" />
            {{ copiedDate ? 'Copied!' : 'Copy' }}
          </button>
        </div>
        <div class="rounded-lg border border-gray-200 bg-gray-50 px-4 py-3 space-y-1 font-mono text-sm text-gray-900">
          <div><span class="text-gray-500">Seconds &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;</span>{{ dateResult.seconds }}</div>
          <div><span class="text-gray-500">Milliseconds </span>{{ dateResult.milliseconds }}</div>
        </div>
      </div>
    </div>

    <!-- Privacy note -->
    <p class="text-xs text-gray-400">All conversions run locally in your browser. Nothing is sent to a server.</p>
  </main>
</template>
