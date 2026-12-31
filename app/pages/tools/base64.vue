<script setup lang="ts">
import { Copy, RotateCcw } from 'lucide-vue-next'
import { encodeBase64, decodeBase64, type Base64Alphabet } from '~/utils/base64'

useSeoMeta({
  title: 'Base64 Encoder / Decoder - Playground Sunshine',
  description: 'Encode and decode UTF-8 text using standard Base64 or Base64URL directly in your browser.',
})

const input = ref('')
const mode = ref<'encode' | 'decode'>('encode')
const alphabet = ref<Base64Alphabet>('standard')
const ready = ref(false)
const composing = ref(false)
const feedback = ref('')
let generation = 0
const result = computed(() => {
  if (composing.value) return { output: '', error: null }
  return mode.value === 'encode' ? encodeBase64(input.value, alphabet.value) : decodeBase64(input.value, alphabet.value)
})

watch([input, mode, alphabet, composing], () => {
  generation++
  feedback.value = ''
}, { flush: 'sync' })
onMounted(() => { ready.value = true })
onBeforeUnmount(() => { generation++ })

function edit(event: Event) {
  input.value = (event.target as HTMLTextAreaElement).value
}

function finishComposition(event: Event) {
  edit(event)
  composing.value = false
}

function clearAll() {
  input.value = ''
  composing.value = false
  generation++
  feedback.value = ''
}

async function copyOutput() {
  const value = result.value.output
  if (!ready.value || !value) return
  const current = ++generation
  feedback.value = ''
  try {
    await navigator.clipboard.writeText(value)
    if (current === generation) feedback.value = 'Output copied.'
  } catch {
    if (current === generation) feedback.value = 'Could not copy. Select the output and copy manually.'
  }
}
</script>

<template>
  <main class="max-w-3xl mx-auto px-4 py-10 space-y-6" :aria-busy="!ready">
    <header>
      <h1 class="text-2xl font-bold text-gray-900">Base64 Encoder / Decoder</h1>
      <p class="mt-1 text-gray-500">Encode UTF-8 text to standard Base64 or Base64URL, or decode back to text.</p>
    </header>
    <p class="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">Base64 is an encoding, not encryption. Only paste text you are comfortable viewing here; check output before copying or sharing.</p>
    <fieldset class="space-y-2" :disabled="!ready">
      <legend class="text-sm font-medium text-gray-700 mb-2">Operation</legend>
      <div class="flex gap-2">
        <button v-for="item in (['encode', 'decode'] as const)" :key="item" type="button" :aria-pressed="mode === item" :class="['px-4 py-2 rounded-lg text-sm font-medium border transition-colors disabled:opacity-50', mode === item ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50']" @click="mode = item">{{ item === 'encode' ? 'Encode' : 'Decode' }}</button>
      </div>
    </fieldset>
    <div class="space-y-2">
      <label for="b64-alphabet" class="block text-sm font-medium text-gray-700">Alphabet</label>
      <select id="b64-alphabet" v-model="alphabet" :disabled="!ready" class="w-full max-w-xs rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-800">
        <option value="standard">Standard Base64 (+ /)</option>
        <option value="url">Base64URL (- _)</option>
      </select>
      <p class="text-xs text-gray-600">Standard encoding includes padding; Base64URL encoding omits padding. Decode accepts correctly padded or unpadded text in the selected alphabet. Whitespace is ignored in encoded input as before.</p>
    </div>
    <section class="space-y-1">
      <label for="b64-input" class="block text-sm font-medium text-gray-700">{{ mode === 'encode' ? 'Plain Text' : 'Base64 String' }}</label>
      <textarea id="b64-input" :value="input" :disabled="!ready" rows="5" spellcheck="false" autocomplete="off" autocapitalize="off" :placeholder="mode === 'encode' ? 'Enter text to encode...' : 'Paste Base64 to decode...'" class="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm font-mono text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-y" @input="edit" @compositionstart="composing = true" @compositionend="finishComposition" />
      <div class="flex justify-end">
        <button type="button" :disabled="!ready" class="flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-700 transition-colors disabled:opacity-50" @click="clearAll"><RotateCcw class="w-3.5 h-3.5" aria-hidden="true" /> Clear</button>
      </div>
    </section>
    <p v-if="result.error" role="alert" class="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-4 py-2">{{ result.error }}</p>
    <section class="space-y-1" aria-label="Conversion result">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <label for="b64-output" class="block text-sm font-medium text-gray-700">{{ mode === 'encode' ? 'Base64 Output' : 'Decoded Text' }}</label>
        <button type="button" :disabled="!ready || !result.output" class="flex items-center gap-1.5 text-sm text-indigo-600 hover:text-indigo-800 transition-colors disabled:opacity-50" @click="copyOutput"><Copy class="w-3.5 h-3.5" aria-hidden="true" /> Copy</button>
      </div>
      <textarea id="b64-output" readonly :value="result.output" rows="5" class="w-full rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-sm font-mono text-gray-900 resize-y" />
      <p role="status" class="text-sm text-gray-600">{{ composing ? 'Waiting for text composition.' : feedback }}</p>
    </section>
    <p class="text-xs text-gray-600">Only UTF-8 text is supported. Binary bytes that are not valid UTF-8 are reported, not silently replaced. Input stays in your browser and is never uploaded or saved by this tool.</p>
  </main>
</template>
