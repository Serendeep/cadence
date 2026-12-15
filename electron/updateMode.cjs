/**
 * 'install' downloads and swaps the app in place; 'notify' only points the user at the release page.
 * Unsigned macOS builds are refused by Squirrel.Mac, and deb/pacman installs belong to the package manager.
 */
function updateMode(platform, appImagePath) {
  if (platform === 'win32') return 'install'
  if (platform === 'linux' && appImagePath) return 'install'
  return 'notify'
}

// Keep the result in the main process. A check can finish before the renderer
// subscribes, or while the last window on macOS is closed.
function createUpdateChecker(updater, mode, publish) {
  let state = { kind: 'idle' }
  let pending
  const send = (next) => {
    state = next
    publish(state)
  }
  updater.autoDownload = mode === 'install'
  // electron-updater emits 'error' as well as rejecting its check/download promise.
  updater.on('error', (error) => console.error('Update failed:', error.message))
  async function run() {
    try {
      const result = await updater.checkForUpdates()
      if (!result) return send({ kind: 'unsupported' })
      if (!result.isUpdateAvailable) return send({ kind: 'current' })
      const version = result.updateInfo.version
      if (mode === 'notify' || !result.downloadPromise) return send({ kind: 'available', version })
      send({ kind: 'downloading', version })
      await result.downloadPromise
      send({ kind: 'ready', version })
    } catch {
      send({ kind: 'error' })
    }
  }
  function check() {
    if (pending) return pending
    if (state.kind === 'ready' || state.kind === 'available') return Promise.resolve()
    send({ kind: 'checking' })
    pending = run().finally(() => { pending = undefined })
    return pending
  }
  return { check, status: () => state }
}

module.exports = { updateMode, createUpdateChecker }
