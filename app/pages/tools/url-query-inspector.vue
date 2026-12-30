<script setup lang="ts">
import { Copy } from 'lucide-vue-next'
import { inspectQuery, MAX_QUERY_INPUT_LENGTH, MAX_QUERY_PAIRS } from '~/utils/urlQueryInspector'

useSeoMeta({
  title: 'URL Query Parameter Inspector - Playground Sunshine',
  description: 'Inspect ordered URL query parameters, including repeated names and decoded values, locally in your browser.',
})

const input = ref('')
const ready = ref(false)
const feedback = ref('')
let generation = 0
const result = computed(() => inspectQuery(input.value))
const report = computed(() => result.value.status === 'success' && result.value.pairs.length
  ? JSON.stringify(result.value.pairs, null, 2) : '')
watch(input, () => {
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
  generation++
  feedback.value = ''
}

async function copyReport() {
  const value = report.value
  if (!ready.value || !value) return
  const current = ++generation
  feedback.value = ''
  try {
    await navigator.clipboard.writeText(value)
    if (current === generation) feedback.value = 'Parameters copied.'
  } catch {
    if (current === generation) feedback.value = 'Could not copy. Select the parameters to copy manually.'
  }
}
</script>

<template>
  <main class="max-w-4xl mx-auto px-4 py-10 space-y-6" :aria-busy="!ready">
    <header>
      <h1 class="text-2xl font-bold text-gray-900 mb-1">URL Query Parameter Inspector</h1>
      <p class="text-sm text-gray-500">Inspect the decoded name and value of each query parameter without visiting the URL.</p>
    </header>
    <p class="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">URLs and their query values may contain secrets. Only paste links you are comfortable viewing here, and check values before copying or sharing.</p>
    <section class="space-y-2">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <label for="query-url" class="text-sm font-medium text-gray-700">HTTP(S) URL</label>
        <button type="button" :disabled="!ready" class="rounded-lg bg-gray-100 px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-200 disabled:opacity-50" @click="clear">Clear</button>
      </div>
      <textarea id="query-url" :value="input" :disabled="!ready" rows="4" spellcheck="false" autocomplete="off" autocapitalize="off" aria-describedby="query-limits" placeholder="https://example.test/shop?edition=silver&amp;edition=black" class="w-full rounded-lg border border-gray-300 px-3 py-2 font-mono text-sm text-gray-800 resize-y focus:outline-yellow-500" @input="edit" />
      <p id="query-limits" class="text-xs text-gray-600">Limit: {{ MAX_QUERY_INPUT_LENGTH.toLocaleString('en-US') }} UTF-16 code units and {{ MAX_QUERY_PAIRS.toLocaleString('en-US') }} parameters. Absolute HTTP or HTTPS URLs only; encode literal spaces.</p>
    </section>
    <section class="min-w-0 space-y-3" aria-label="Query parameters">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <h2 class="text-lg font-semibold text-gray-900">Decoded parameters</h2>
        <button type="button" :disabled="!ready || !report" class="inline-flex items-center gap-1 rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50 disabled:opacity-50" @click="copyReport"><Copy class="w-4 h-4" aria-hidden="true" /> Copy JSON</button>
      </div>
      <p v-if="result.status === 'error'" role="alert" class="rounded-lg bg-red-50 p-3 text-sm text-red-800">{{ result.message }}</p>
      <p v-else-if="result.status === 'empty'" class="text-sm text-gray-600">Paste a URL to inspect its query.</p>
      <template v-else>
        <p class="text-sm text-gray-700" aria-live="polite">{{ result.pairs.length }} {{ result.pairs.length === 1 ? 'parameter' : 'parameters' }}</p>
        <p v-if="!result.pairs.length" class="text-sm text-gray-600">This URL contains no query parameters.</p>
        <table v-else class="w-full table-fixed border-collapse rounded-lg border border-gray-200 bg-white text-left text-sm">
          <thead class="bg-gray-50 text-gray-700">
            <tr><th scope="col" class="w-12 px-2 py-2">#</th><th scope="col" class="w-2/5 px-2 py-2">Name</th><th scope="col" class="px-2 py-2">Value</th></tr>
          </thead>
          <tbody>
            <tr v-for="(pair, index) in result.pairs" :key="index" class="border-t border-gray-200 align-top">
              <td class="px-2 py-2 text-gray-600">{{ index + 1 }}</td>
              <td class="break-all whitespace-pre-wrap px-2 py-2 font-mono text-gray-800"><span v-if="pair.name === ''" class="italic text-gray-600">(empty)</span><span v-else>{{ pair.name }}</span></td>
              <td class="break-all whitespace-pre-wrap px-2 py-2 font-mono text-gray-800"><span v-if="pair.value === ''" class="italic text-gray-600">(empty)</span><span v-else>{{ pair.value }}</span></td>
            </tr>
          </tbody>
        </table>
      </template>
      <p role="status" class="text-sm text-gray-700">{{ feedback }}</p>
    </section>
    <p class="text-xs text-gray-600">Query order and repeated names are preserved. The tool ignores empty segments between &amp; delimiters; a name with no equals sign has an empty value. Plus signs decode to spaces, encoded plus signs to literal +. Malformed percent escapes or UTF-8 reject the entire query. Copied JSON contains only decoded name/value pairs, not the URL host, path, credentials or fragment.</p>
    <p class="text-sm text-green-800 rounded-lg border border-green-200 bg-green-50 px-4 py-3">Everything runs in your browser. The tool never visits the pasted URL, uploads its contents, or saves them.</p>
  </main>
</template>
