<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { Upload, Copy, RotateCcw, Check, AlertTriangle } from 'lucide-vue-next'
import { compareChecksum, checksumLength, hashText, hashFile, type HashAlgorithm } from '~/utils/hashGenerator'

useSeoMeta({
  title: 'Hash Generator - Playground Sunshine',
  description:
    'Generate MD5, SHA-1, SHA-256, and SHA-512 hashes and compare an expected checksum from text or files directly in your browser.',
})

const ALGORITHMS: HashAlgorithm[] = ['MD5', 'SHA-1', 'SHA-256', 'SHA-512']
const WEAK_ALGORITHMS: HashAlgorithm[] = ['MD5', 'SHA-1']

const algorithm = ref<HashAlgorithm>('SHA-256')
const mode = ref<'text' | 'file'>('text')
const textInput = ref('')
const uploadedFile = ref<File | null>(null)
const hash = ref('')
const error = ref<string | null>(null)
const isComputing = ref(false)
const expected = ref('')
const copied = ref(false)
const ready = ref(false)
const composing = ref(false)
const comparison = computed(() => compareChecksum(expected.value, hash.value, algorithm.value))
let generation = 0
let copyTimer: ReturnType<typeof setTimeout> | undefined

function invalidate() {
  ++generation
  hash.value = ''
  error.value = null
  isComputing.value = false
  copied.value = false
  clearTimeout(copyTimer)
}

async function compute() {
  invalidate()
  const current = generation
  const selectedAlgorithm = algorithm.value
  const file = uploadedFile.value
  const text = textInput.value
  if (mode.value === 'text' ? !text || composing.value : !file) return

  isComputing.value = true
  const result = mode.value === 'text'
    ? await hashText(text, selectedAlgorithm)
    : await hashFile(file!, selectedAlgorithm)
  if (current !== generation) return
  hash.value = result.hash
  error.value = result.error
  isComputing.value = false
}

function onFileChange(event: Event) {
  const input = event.target as HTMLInputElement
  uploadedFile.value = input.files?.[0] ?? null
  // Allow choosing the same file again, even if it was modified on disk.
  input.value = ''
  invalidate()
}

function updateText(event: Event) {
  textInput.value = (event.target as HTMLTextAreaElement).value
}

function startComposition() {
  composing.value = true
  invalidate()
}

function finishComposition(event: Event) {
  updateText(event)
  composing.value = false
  if (mode.value === 'text' && textInput.value) void compute()
}

function clearAll() {
  textInput.value = ''
  uploadedFile.value = null
  expected.value = ''
  composing.value = false
  invalidate()
}

async function copyHash() {
  const current = generation
  if (!hash.value) return
  try {
    await navigator.clipboard.writeText(hash.value)
    if (current !== generation) return
    copied.value = true
    clearTimeout(copyTimer)
    copyTimer = setTimeout(() => { copied.value = false }, 2000)
  } catch {
    if (current === generation) error.value = 'Could not copy hash. You can select and copy it manually.'
  }
}

// Synchronous invalidation prevents old results from surviving an input change.
watch([textInput, algorithm, mode], ([, , nextMode], [, , previousMode]) => {
  if (nextMode !== previousMode) composing.value = false
  invalidate()
  if (mode.value === 'text' && textInput.value && !composing.value) void compute()
}, { flush: 'sync' })

onMounted(() => { ready.value = true })
onBeforeUnmount(invalidate)
</script>

<template>
  <div class="max-w-3xl mx-auto px-4 py-10 space-y-6">
    <!-- Header -->
    <div>
      <h1 class="text-2xl font-bold text-gray-900">Hash Generator</h1>
      <p class="mt-1 text-gray-500">
        Generate hashes from text or files and compare expected checksums in your browser.
      </p>
    </div>

    <!-- Privacy note -->
    <div class="flex items-start gap-2 bg-green-50 border border-green-200 rounded-lg px-4 py-3 text-sm text-green-800">
      <span>Your text, checksums and files are processed locally and never sent to a server.</span>
    </div>

    <!-- Algorithm selector -->
    <div class="space-y-1">
      <p class="text-sm font-medium text-gray-700">Algorithm</p>
      <div class="flex flex-wrap gap-2">
        <button
          v-for="algo in ALGORITHMS"
          :key="algo"
          :class="[
            'px-4 py-2 rounded-lg text-sm font-medium border transition-colors',
            algorithm === algo
              ? 'bg-indigo-600 text-white border-indigo-600'
              : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50',
          ]"
          :aria-pressed="algorithm === algo"
          :disabled="!ready"
          @click="algorithm = algo"
        >
          {{ algo }}
        </button>
      </div>

      <!-- Weak algorithm warning -->
      <div
        v-if="WEAK_ALGORITHMS.includes(algorithm)"
        class="flex items-start gap-2 mt-2 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 text-sm text-amber-800"
      >
        <AlertTriangle class="w-4 h-4 mt-0.5 shrink-0" />
        <span>{{ algorithm }} is a legacy checksum only; it is not suitable for security-critical integrity checks. Prefer SHA-256 or SHA-512.</span>
      </div>
    </div>

    <!-- Mode toggle -->
    <div class="flex gap-2">
      <button
        :class="[
          'px-4 py-2 rounded-lg text-sm font-medium border transition-colors',
          mode === 'text'
            ? 'bg-indigo-600 text-white border-indigo-600'
            : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50',
        ]"
        :aria-pressed="mode === 'text'"
        :disabled="!ready"
        @click="mode = 'text'"
      >
        Text
      </button>
      <button
        :class="[
          'px-4 py-2 rounded-lg text-sm font-medium border transition-colors',
          mode === 'file'
            ? 'bg-indigo-600 text-white border-indigo-600'
            : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50',
        ]"
        :aria-pressed="mode === 'file'"
        :disabled="!ready"
        @click="mode = 'file'"
      >
        File
      </button>
    </div>

    <!-- Text input -->
    <div v-if="mode === 'text'" class="space-y-1">
      <label for="hash-input" class="block text-sm font-medium text-gray-700">Input Text</label>
      <textarea
        id="hash-input"
        :value="textInput"
        :disabled="!ready"
        @input="updateText"
        @compositionstart="startComposition"
        @compositionend="finishComposition"
        rows="4"
        placeholder="Enter text to hash..."
        class="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm font-mono text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-y"
      />
    </div>

    <!-- File input -->
    <div v-else class="space-y-1">
      <label for="hash-file" class="block text-sm font-medium text-gray-700">Upload File</label>
      <label
        for="hash-file"
        class="flex flex-col items-center justify-center gap-2 w-full rounded-lg border-2 border-dashed border-gray-300 bg-gray-50 px-4 py-8 cursor-pointer hover:border-indigo-400 transition-colors"
      >
        <Upload class="w-6 h-6 text-gray-400" />
        <span class="text-sm text-gray-500 break-all">
          {{ uploadedFile ? uploadedFile.name : 'Click to choose a file' }}
        </span>
        <span v-if="uploadedFile" class="text-xs text-gray-400">
          {{ (uploadedFile.size / 1024).toFixed(1) }} KB
        </span>
        <input id="hash-file" type="file" class="sr-only" :disabled="!ready" @change="onFileChange" />
      </label>
      <p class="text-xs text-gray-500 mt-1">
        Choose a local file up to 64 MiB. Empty files are supported.
      </p>
      <button
        v-if="uploadedFile"
        class="mt-2 flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 transition-colors"
        :disabled="!ready || isComputing"
        @click="compute"
      >
        {{ isComputing ? 'Hashing...' : 'Generate Hash' }}
      </button>
    </div>

    <!-- Actions -->
    <div class="flex justify-end">
      <button
        class="flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-700 transition-colors"
        :disabled="!ready"
        @click="clearAll"
      >
        <RotateCcw class="w-3.5 h-3.5" />
        Clear
      </button>
    </div>

    <!-- Error -->
    <p
      v-if="error"
      role="alert"
      aria-live="polite"
      class="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-4 py-2"
    >
      {{ error }}
    </p>

    <!-- Hash output -->
    <div v-if="hash" class="space-y-1">
      <div class="flex items-center justify-between">
        <label for="hash-output" class="block text-sm font-medium text-gray-700">
          {{ algorithm }} Hash
        </label>
        <button
          class="flex items-center gap-1.5 text-sm text-indigo-600 hover:text-indigo-800 transition-colors"
          @click="copyHash"
        >
          <Check v-if="copied" class="w-3.5 h-3.5" />
          <Copy v-else class="w-3.5 h-3.5" />
          {{ copied ? 'Copied!' : 'Copy' }}
        </button>
      </div>
      <input
        id="hash-output"
        readonly
        :value="hash"
        class="w-full rounded-lg border border-gray-200 bg-gray-50 px-3 py-2.5 text-sm font-mono text-gray-900"
      />
    </div>

    <div class="space-y-1">
      <label for="expected-checksum" class="block text-sm font-medium text-gray-700">Expected checksum (optional)</label>
      <textarea
        id="expected-checksum"
        :value="expected"
        @input="expected = ($event.target as HTMLTextAreaElement).value"
        rows="2"
        :disabled="!ready"
        :aria-invalid="comparison === 'invalid'"
        aria-describedby="checksum-hint checksum-status"
        placeholder="Paste a single hexadecimal checksum..."
        class="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm font-mono text-gray-900 resize-y focus:outline-none focus:ring-2 focus:ring-indigo-500"
      />
      <p id="checksum-hint" class="text-xs text-gray-500">
        Enter {{ checksumLength(algorithm) }} hexadecimal characters for {{ algorithm }}. Case and surrounding whitespace are ignored.
        A match checks equality only, not the file's authenticity.
      </p>
      <p id="checksum-status" role="status" aria-live="polite" class="text-sm font-medium"
        :class="comparison === 'match' ? 'text-green-700' : comparison === 'mismatch' || comparison === 'invalid' ? 'text-red-700' : 'text-gray-600'">
        <template v-if="comparison === 'invalid'">Invalid expected checksum for {{ algorithm }}.</template>
        <template v-else-if="comparison === 'pending'">Waiting for the current hash.</template>
        <template v-else-if="comparison === 'match'">Matches expected checksum.</template>
        <template v-else-if="comparison === 'mismatch'">Does not match expected checksum.</template>
      </p>
    </div>

    <!-- One-way note -->
    <p class="text-xs text-gray-400">
      Hashes are one-way digests, but guessable inputs can be tested against them. None of these raw hash algorithms is suitable for password storage.
    </p>
  </div>
</template>
