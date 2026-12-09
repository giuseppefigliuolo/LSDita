/**
 * Hands a file over the share sheet where the platform allows files (iOS,
 * Android), else downloads it. 'cancelled' when the share sheet was closed.
 */
export async function shareOrDownload(
  file: File,
  share: { title: string; text?: string },
): Promise<'shared' | 'downloaded' | 'cancelled'> {
  const nav = navigator as Navigator & { canShare?: (data: ShareData) => boolean }
  if (nav.canShare?.({ files: [file] })) {
    try {
      await nav.share({ files: [file], ...share })
      return 'shared'
    } catch (err) {
      if ((err as DOMException)?.name === 'AbortError') return 'cancelled'
    }
  }
  downloadFile(file)
  return 'downloaded'
}

export function downloadFile(file: File) {
  const url = URL.createObjectURL(file)
  const a = document.createElement('a')
  a.href = url
  a.download = file.name
  a.click()
  // Some browsers start the download after the click returns
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
