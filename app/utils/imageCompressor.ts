export const SUPPORTED_TYPES = ['image/jpeg', 'image/png', 'image/webp']

export interface CompressOptions {
  file: File
  quality: number       // 0–1
  targetWidth?: number  // px, optional
  targetHeight?: number // px, optional
  maintainAspectRatio: boolean
  cropToExactSize?: boolean
}

export interface CompressResult {
  blob: Blob | null
  originalWidth: number
  originalHeight: number
  outputWidth: number
  outputHeight: number
  originalSize: number
  outputSize: number
  error: string | null
}

export function isSupported(file: File): boolean {
  return SUPPORTED_TYPES.includes(file.type)
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('Failed to load image'))
    img.src = src
  })
}

// Return the centered source rectangle that fills the target without stretching.
export function getCenterCropRect(sourceWidth: number, sourceHeight: number, targetWidth: number, targetHeight: number) {
  const scale = Math.max(targetWidth / sourceWidth, targetHeight / sourceHeight)
  const width = Math.min(sourceWidth, targetWidth / scale)
  const height = Math.min(sourceHeight, targetHeight / scale)
  return { x: (sourceWidth - width) / 2, y: (sourceHeight - height) / 2, width, height }
}

function isPositivePixelCount(value: number | undefined): value is number {
  return value !== undefined && Number.isSafeInteger(value) && value > 0
}

export async function compressImage(options: CompressOptions): Promise<CompressResult> {
  const { file, quality, maintainAspectRatio, cropToExactSize = false } = options

  if (!isSupported(file)) {
    return {
      blob: null,
      originalWidth: 0,
      originalHeight: 0,
      outputWidth: 0,
      outputHeight: 0,
      originalSize: file.size,
      outputSize: 0,
      error: 'Please upload a JPEG, PNG, or WebP image.',
    }
  }

  const targetW = options.targetWidth
  const targetH = options.targetHeight

  if (cropToExactSize && (!isPositivePixelCount(targetW) || !isPositivePixelCount(targetH))) {
    return {
      blob: null,
      originalWidth: 0,
      originalHeight: 0,
      outputWidth: 0,
      outputHeight: 0,
      originalSize: file.size,
      outputSize: 0,
      error: 'Enter both width and height as positive whole numbers to crop.',
    }
  }

  if (
    (targetW !== undefined && (targetW <= 0 || !Number.isFinite(targetW))) ||
    (targetH !== undefined && (targetH <= 0 || !Number.isFinite(targetH)))
  ) {
    return {
      blob: null,
      originalWidth: 0,
      originalHeight: 0,
      outputWidth: 0,
      outputHeight: 0,
      originalSize: file.size,
      outputSize: 0,
      error: 'Please enter valid dimensions.',
    }
  }

  const objectUrl = URL.createObjectURL(file)
  try {
    const img = await loadImage(objectUrl)
    const origW = img.naturalWidth
    const origH = img.naturalHeight

    let outW = origW
    let outH = origH

    if (cropToExactSize && targetW && targetH) {
      outW = targetW
      outH = targetH
    } else if (targetW && targetH && !maintainAspectRatio) {
      outW = targetW
      outH = targetH
    } else if (targetW && maintainAspectRatio) {
      outW = targetW
      outH = Math.round((origH / origW) * targetW)
    } else if (targetH && maintainAspectRatio) {
      outH = targetH
      outW = Math.round((origW / origH) * targetH)
    } else if (targetW) {
      outW = targetW
    } else if (targetH) {
      outH = targetH
    }

    const canvas = document.createElement('canvas')
    canvas.width = outW
    canvas.height = outH
    // Canvas dimensions can be coerced by the browser; never report an inexact crop.
    if (cropToExactSize && (canvas.width !== outW || canvas.height !== outH)) {
      throw new Error('Canvas cannot represent the requested dimensions')
    }
    const ctx = canvas.getContext('2d')!
    if (cropToExactSize) {
      const crop = getCenterCropRect(origW, origH, outW, outH)
      ctx.drawImage(img, crop.x, crop.y, crop.width, crop.height, 0, 0, outW, outH)
    } else {
      ctx.drawImage(img, 0, 0, outW, outH)
    }

    // Determine output MIME — PNG stays PNG, everything else becomes JPEG/WebP
    const outputType = file.type === 'image/png' ? 'image/png' : file.type

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error('Canvas toBlob failed'))),
        outputType,
        quality,
      )
    })

    return {
      blob,
      originalWidth: origW,
      originalHeight: origH,
      outputWidth: outW,
      outputHeight: outH,
      originalSize: file.size,
      outputSize: blob.size,
      error: null,
    }
  } finally {
    URL.revokeObjectURL(objectUrl)
  }
}
