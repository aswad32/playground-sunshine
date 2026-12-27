<script setup lang="ts">
import { FolderOpen, Copy } from 'lucide-vue-next'
import { decodeJsonLines, inspectJsonLines, inspectionSummary, MAX_JSON_LINES_BYTES, SIZE_ERROR, type Inspection } from '~/utils/jsonLinesInspector'

useSeoMeta({
  title: 'JSON Lines Inspector - Playground Sunshine',
  description: 'Inspect JSON Lines (JSONL / NDJSON) syntax, record counts, invalid line numbers and parsed structure locally without uploading files.',
})

const input = ref('')
const result = shallowRef<Inspection | null>(null)
const error = ref<string | null>(null)
const reading = ref(false)
const ready = ref(false)
const fileInput = ref<HTMLInputElement | null>(null)
const copyStatus = ref('')
const revealed = ref<string[]>([])
let generation = 0

onMounted(() => { ready.value = true })
onBeforeUnmount(() => { generation++ })

function invalidate() {
  generation++
  result.value = null
  error.value = null
  reading.value = false
  copyStatus.value = ''
  revealed.value = []
}

function edit(event: Event) {
  // Read the visible value even during IME composition, invalidating stale output.
  invalidate()
  input.value = (event.target as HTMLTextAreaElement).value
}

function inspect() {
  invalidate()
  const inspected = inspectJsonLines(input.value)
  result.value = inspected.result
  error.value = inspected.error
}

function clear() {
  invalidate()
  input.value = ''
}

async function openFile(event: Event) {
  const target = event.target as HTMLInputElement
  const file = target.files?.[0]
  target.value = ''
  if (!file) return
  clear()
  const ticket = generation
  if (file.size > MAX_JSON_LINES_BYTES) {
    error.value = SIZE_ERROR
    return
  }
  reading.value = true
  try {
    const bytes = new Uint8Array(await file.arrayBuffer())
    if (ticket !== generation) return
    const decoded = decodeJsonLines(bytes)
    if (decoded.error !== null) {
      error.value = decoded.error
      return
    }
    input.value = decoded.text
    const inspected = inspectJsonLines(decoded.text)
    result.value = inspected.result
    error.value = inspected.error
  } catch {
    if (ticket === generation) error.value = 'Could not read the file.'
  } finally {
    if (ticket === generation) reading.value = false
  }
}

async function copySummary() {
  if (!result.value) return
  const ticket = generation
  try {
    await navigator.clipboard.writeText(inspectionSummary(result.value))
    if (ticket === generation) copyStatus.value = 'Summary copied.'
  } catch {
    if (ticket === generation) copyStatus.value = 'Could not copy the summary.'
  }
}

function toggleKeys(label: string) {
  revealed.value = revealed.value.includes(label) ? revealed.value.filter(key => key !== label) : [...revealed.value, label]
}

const structures = computed(() => result.value ? [
  { label: 'First parsed record', record: result.value.first },
  { label: 'Last parsed record', record: result.value.last },
] : [])
</script>

<template>
  <main class="max-w-5xl mx-auto px-4 py-10 space-y-6" :aria-busy="!ready || reading">
    <header>
      <h1 class="text-2xl font-bold text-gray-900 mb-1">JSON Lines Inspector</h1>
      <p class="text-sm text-gray-500">Check JSONL / NDJSON syntax, record counts and parsed structure, one record per physical line.</p>
    </header>
    <p class="text-sm text-green-800 bg-green-50 border border-green-200 rounded-lg px-4 py-3">
      Everything is processed in your browser. No input is uploaded or saved by this tool. Summaries contain counts and fixed diagnostics, not values or field names.
    </p>
    <div class="grid gap-6 lg:grid-cols-2 min-w-0">
      <section class="min-w-0 flex flex-col gap-2">
        <label for="jsonl-input" class="text-sm font-medium text-gray-700">JSON Lines input</label>
        <textarea id="jsonl-input" :value="input" rows="10" spellcheck="false" autocomplete="off" autocapitalize="off"
          class="w-full min-h-64 resize-y rounded-lg border border-gray-200 bg-white px-3 py-2 font-mono text-sm text-gray-800 focus:border-yellow-400 focus:outline-none"
          placeholder='{"id":1}&#10;{"id":2}' aria-describedby="jsonl-limit" @input="edit" />
        <p id="jsonl-limit" class="text-xs text-gray-500">Paste text or open a UTF-8 file, up to 1 MiB. Blank lines and a leading BOM are not allowed. Pasted text cannot establish the original file encoding.</p>
        <div class="flex flex-wrap gap-2">
          <button type="button" :disabled="!ready || reading" class="rounded-lg bg-yellow-400 px-4 py-2 text-sm font-medium hover:bg-yellow-500 disabled:opacity-50" @click="inspect">Inspect</button>
          <button type="button" :disabled="!ready" class="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50" @click="fileInput?.click()"><FolderOpen class="w-4 h-4" aria-hidden="true" /> Open file</button>
          <input ref="fileInput" type="file" class="hidden" accept=".jsonl,.ndjson,.json,.txt,text/plain,application/json,application/x-ndjson" aria-label="Open JSON Lines file" @change="openFile" />
          <button type="button" :disabled="!ready" class="rounded-lg bg-gray-100 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-200 disabled:opacity-50" @click="clear">Clear</button>
        </div>
        <p v-if="reading" role="status" class="text-sm text-gray-600">Reading file locally…</p>
        <p v-if="error" role="alert" class="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{{ error }}</p>
      </section>
      <section aria-label="Inspection results" class="min-w-0 rounded-xl border border-gray-200 bg-white p-4 sm:p-5 space-y-4">
        <div class="flex flex-wrap justify-between items-center gap-2">
          <h2 class="font-semibold text-gray-900">Inspection results</h2>
          <button v-if="result" type="button" class="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50" @click="copySummary"><Copy class="w-4 h-4" aria-hidden="true" /> Copy summary</button>
        </div>
        <p v-if="!result" role="status" class="text-sm text-gray-500">Inspect pasted text or open a local file to see counts here.</p>
        <template v-else>
          <dl class="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-3 gap-2" aria-live="polite">
            <div class="rounded-lg bg-gray-50 border border-gray-200 p-3"><dt class="text-xs text-gray-600">Physical lines</dt><dd class="text-2xl font-semibold text-gray-900" data-testid="jsonl-total">{{ result.total }}</dd></div>
            <div class="rounded-lg bg-green-50 border border-green-200 p-3"><dt class="text-xs text-green-800">Parsed as JSON</dt><dd class="text-2xl font-semibold text-green-900" data-testid="jsonl-parsed">{{ result.parsed }}</dd></div>
            <div class="rounded-lg bg-red-50 border border-red-200 p-3"><dt class="text-xs text-red-800">Invalid lines</dt><dd class="text-2xl font-semibold text-red-900" data-testid="jsonl-invalid">{{ result.invalid }}</dd></div>
          </dl>
          <p v-if="result.total === 0" class="text-sm text-gray-500">No records to inspect.</p>
          <div v-if="result.parsed" class="space-y-3">
            <h3 class="text-sm font-semibold text-gray-800">Parsed record kinds</h3>
            <dl class="grid grid-cols-2 sm:grid-cols-3 gap-2 text-sm text-gray-700">
              <div v-for="(count, kind) in result.kinds" :key="kind" class="flex justify-between rounded bg-gray-50 px-2 py-1"><dt>{{ kind }}</dt><dd class="font-medium">{{ count }}</dd></div>
            </dl>
            <h3 class="text-sm font-semibold text-gray-800">Parsed structure</h3>
            <div v-for="item in structures" :key="item.label" class="rounded-lg border border-gray-200 p-3 text-sm text-gray-700">
              <template v-if="item.record">
                <p><strong>{{ item.label }}</strong>: line {{ item.record.line }} ({{ item.record.kind }})</p>
                <div v-if="item.record.keyCount !== null" class="mt-2">
                  <button type="button" :aria-expanded="revealed.includes(item.label)" class="text-sm text-gray-700 underline underline-offset-2 focus-visible:outline-yellow-500" @click="toggleKeys(item.label)">{{ revealed.includes(item.label) ? 'Hide' : 'Show' }} object keys ({{ item.record.keyCount }})</button>
                  <div v-if="revealed.includes(item.label)">
                    <p class="text-xs text-gray-500 mt-2">Field names may be sensitive. Values are not shown.</p>
                    <ul class="mt-2 space-y-1 font-mono text-xs break-all">
                      <li v-for="(key, i) in item.record.keys" :key="i">{{ key }}</li>
                    </ul>
                    <p v-if="item.record.keyCount > item.record.keys.length" class="text-xs text-gray-500 mt-2">Showing first {{ item.record.keys.length }} keys.</p>
                  </div>
                </div>
              </template>
            </div>
          </div>
          <div v-if="result.invalid" class="space-y-2">
            <h3 class="text-sm font-semibold text-gray-800">Invalid line diagnostics</h3>
            <ul class="max-h-60 overflow-y-auto space-y-1 text-sm text-red-800" aria-label="Invalid line diagnostics">
              <li v-for="diagnostic in result.diagnostics" :key="diagnostic.line">Line {{ diagnostic.line }}: {{ diagnostic.reason }}</li>
            </ul>
            <p v-if="result.invalid > result.diagnostics.length" class="text-xs text-gray-500">{{ result.invalid - result.diagnostics.length }} more invalid lines omitted.</p>
          </div>
          <p role="status" class="text-xs text-gray-600">{{ copyStatus }}</p>
        </template>
        <p class="text-xs text-gray-500 border-t border-gray-100 pt-3">Checks JSON syntax and record counts. It does not check schema, duplicate keys or training suitability. Keys are shown from ordinary parsed JSON, not a lossless view of the original source.</p>
      </section>
    </div>
  </main>
</template>
