<script setup lang="ts">
import { ChevronRight, Github } from 'lucide-vue-next'
import tools from '~/data/tools'

const route = useRoute()

const isToolPage = computed(() => route.path.startsWith('/tools/'))

const currentTool = computed(() =>
  isToolPage.value ? tools.find((t) => t.route === route.path) ?? null : null,
)
</script>

<template>
  <div class="min-h-screen flex flex-col">
    <!-- Top bar -->
    <header class="sticky top-0 z-50 bg-white border-b border-gray-200">
      <div class="max-w-6xl mx-auto px-4 py-2 min-h-12 flex flex-wrap sm:flex-nowrap items-center gap-x-3 gap-y-1 text-sm">
        <!-- Site name / home link -->
        <NuxtLink
          to="/"
          class="inline-flex items-center gap-2 font-semibold text-gray-900 hover:text-yellow-600 transition-colors shrink-0"
        >
          <img src="/favicon.svg" width="32" height="32" alt="" class="h-8 w-8" />
          <span>Playground Sunshine</span>
        </NuxtLink>

        <!-- Breadcrumb — only on tool pages -->
        <nav v-if="isToolPage" aria-label="Breadcrumb" class="flex items-center gap-2 w-full min-w-0 sm:w-auto sm:flex-1">
          <ChevronRight class="hidden sm:block w-4 h-4 text-gray-400 shrink-0" aria-hidden="true" />
          <NuxtLink
            to="/"
            class="text-gray-500 hover:text-indigo-600 transition-colors shrink-0"
          >
            All Tools
          </NuxtLink>
          <template v-if="currentTool">
            <ChevronRight class="w-4 h-4 text-gray-400 shrink-0" aria-hidden="true" />
            <span aria-current="page" class="text-gray-700 font-medium min-w-0 break-words">{{ currentTool.name }}</span>
          </template>
        </nav>
      </div>
    </header>

    <!-- Page content -->
    <div class="flex-1">
      <slot />
    </div>

    <!-- Footer -->
    <footer class="border-t border-gray-200 bg-white">
      <div class="max-w-6xl mx-auto px-4 py-4 flex flex-wrap items-center justify-between gap-4 text-sm text-gray-500">
        <div class="space-y-1">
          <p>© {{ new Date().getFullYear() }} Playground Sunshine. Open source and free to use.</p>
          <p>A Core Tenant Labs community project</p>
        </div>
        <div class="flex flex-wrap items-center gap-x-4 gap-y-2">
          <NuxtLink to="/privacy" class="hover:text-gray-700 transition-colors">Privacy Policy</NuxtLink>
          <NuxtLink to="/terms" class="hover:text-gray-700 transition-colors">Terms of Use</NuxtLink>
          <a
            href="https://github.com/aswad32/playground-sunshine"
            target="_blank"
            rel="noopener noreferrer"
            class="flex items-center gap-1.5 hover:text-gray-700 transition-colors"
            aria-label="View source on GitHub"
          >
            <Github class="w-4 h-4" />
            <span>GitHub</span>
          </a>
        </div>
      </div>
    </footer>
  </div>
</template>
