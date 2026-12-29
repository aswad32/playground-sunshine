<script setup lang="ts">
import { Copy } from 'lucide-vue-next'
import { cleanLines, MAX_LINE_INPUT_LENGTH, type LineOptions } from '~/utils/textLineToolkit'

useSeoMeta({
  title: 'Text Line Toolkit - Playground Sunshine',
  description: 'Trim, remove blank or duplicate lines, and sort plain-text lists locally in your browser.',
})

const defaults = (): LineOptions => ({ trim: false, removeBlank: false, deduplicate: false, sort: 'none' })
const input = ref('')
const options = reactive(defaults())
const ready = ref(false)
const feedback = ref('')
let generation = 0
const result = computed(() => cleanLines(input.value, options))
watch([input, () => options.trim, () => options.removeBlank, () => options.deduplicate, () => options.sort], () => {
  generation++
  feedback.value = ''
}, { flush: 'sync' })
onMounted(() => { ready.value = true })
onBeforeUnmount(() => { generation++ })

function edit(event: Event) {
  input.value = (event.target as HTMLTextAreaElement).value
}

function clear() {
  input.value = ''
  Object.assign(options, defaults())
  generation++
  feedback.value = ''
}

async function copyOutput() {
  const value = result.value?.output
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
  <main class="max-w-5xl mx-auto px-4 py-10 space-y-6" :aria-busy="!ready">
    <header>
      <h1 class="text-2xl font-bold text-gray-900 mb-1">Text Line Toolkit</h1>
      <p class="text-sm text-gray-500">Clean up plain-text lists. Choose only the changes you need; your input stays untouched.</p>
    </header>
    <fieldset class="rounded-lg border border-gray-200 bg-white p-4 space-y-3" :disabled="!ready">
      <legend class="px-1 text-sm font-semibold text-gray-900">Cleanup options</legend>
      <div class="flex flex-wrap gap-x-6 gap-y-3 text-sm text-gray-700">
        <label class="inline-flex items-center gap-2"><input v-model="options.trim" type="checkbox" class="accent-yellow-500" /> Trim each line</label>
        <label class="inline-flex items-center gap-2"><input v-model="options.removeBlank" type="checkbox" class="accent-yellow-500" /> Remove blank lines</label>
        <label class="inline-flex items-center gap-2"><input v-model="options.deduplicate" type="checkbox" class="accent-yellow-500" /> Remove exact duplicates</label>
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <label for="line-sort" class="text-sm font-medium text-gray-700">Sort</label>
        <select id="line-sort" v-model="options.sort" class="max-w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-800 focus:outline-yellow-500">
          <option value="none">Keep original order</option>
          <option value="asc">Ascending (lexical)</option>
          <option value="desc">Descending (lexical)</option>
        </select>
      </div>
      <p class="text-xs text-gray-600">Order: trim, remove blanks (including whitespace-only lines), remove exact duplicates (keep first, case-sensitive), then sort. Sorting compares UTF-16 code units, not natural or locale-specific order.</p>
    </fieldset>
    <div class="grid gap-6 lg:grid-cols-2 min-w-0">
      <section class="min-w-0 space-y-2">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <label for="line-input" class="text-sm font-medium text-gray-700">Original text</label>
          <button type="button" :disabled="!ready" class="rounded-lg bg-gray-100 px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-200 disabled:opacity-50" @click="clear">Clear</button>
        </div>
        <textarea id="line-input" :value="input" :disabled="!ready" rows="12" spellcheck="false" autocomplete="off" autocapitalize="off" aria-describedby="line-limit" placeholder="Paste a plain-text list…" class="w-full rounded-lg border border-gray-300 px-3 py-2 font-mono text-sm text-gray-800 resize-y focus:outline-yellow-500" @input="edit" />
        <p id="line-limit" class="text-xs text-gray-600">Limit: 100,000 UTF-16 code units. Plain text only, not CSV, JSONL, or code.</p>
      </section>
      <section class="min-w-0 space-y-2" aria-label="Cleanup result">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <label for="line-output" class="text-sm font-medium text-gray-700">Cleaned text</label>
          <button type="button" :disabled="!ready || !result?.output" class="inline-flex items-center gap-1 rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50 disabled:opacity-50" @click="copyOutput"><Copy class="w-4 h-4" aria-hidden="true" /> Copy output</button>
        </div>
        <textarea id="line-output" :value="result?.output ?? ''" rows="12" readonly spellcheck="false" class="w-full rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 font-mono text-sm text-gray-800 resize-y focus:outline-yellow-500" />
        <p v-if="!result" role="alert" class="rounded-lg bg-red-50 p-3 text-sm text-red-800">Input exceeds the {{ MAX_LINE_INPUT_LENGTH.toLocaleString('en-US') }} code unit limit. Shorten it to continue.</p>
        <p v-else class="text-sm text-gray-700" aria-live="polite"><span data-testid="line-before">{{ result.before }}</span> input lines → <span data-testid="line-after">{{ result.after }}</span> output lines</p>
        <p role="status" class="text-sm text-gray-700">{{ feedback }}</p>
      </section>
    </div>
    <p class="text-xs text-gray-600">Line endings are normalized to LF. A final line break terminates the last line; it does not add an extra line. Output preserves a final break when the input had one, or when the final retained line is empty.</p>
    <p class="text-sm text-green-800 rounded-lg border border-green-200 bg-green-50 px-4 py-3">Everything runs in your browser. No text is uploaded or saved by this tool.</p>
  </main>
</template>
