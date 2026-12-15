import { formatMs } from './time'

// Each window gets its own channel. Only the displayed time and running start
// cross it. The capture window draws its own frames.
interface Reading { text: string; start?: number; decimals: 2 | 3 }
let sink: BroadcastChannel | undefined
let current: Reading = { text: '0.00', decimals: 2 }

export function sendClock(text: string, start: number | undefined, decimals: 2 | 3) {
  current = { text, start: start == null ? undefined : performance.timeOrigin + start, decimals }
  sink?.postMessage(current)
}

export function closeStream() {
  sink?.postMessage(null)
  sink?.close()
  sink = undefined
}

export function openStream() {
  const name = 'capture-' + crypto.randomUUID()
  const capture = window.open('#/' + name, '_blank', 'popup,width=600,height=190')
  if (!capture) return false
  closeStream()
  const channel = new BroadcastChannel(name)
  sink = channel
  channel.onmessage = event => {
    if (event.data === 'ready') channel.postMessage(current)
    if (event.data === 'close' && channel === sink) closeStream()
  }
  return true
}

export function renderStream(name: string) {
  document.title = 'Cadence timer capture'
  const node = document.getElementById('root')!
  node.style.cssText = 'background:#00ff00;color:white;display:grid;place-items:center;height:100dvh;font:600 min(12vw,55vh) var(--mono)'
  const channel = new BroadcastChannel(name)
  let frame = 0
  channel.onmessage = ({ data }: MessageEvent<Reading | null>) => {
    cancelAnimationFrame(frame)
    if (!data) {
      node.textContent = ''
      return
    }
    const draw = () => {
      if (data.start == null) node.textContent = data.text
      else {
        node.textContent = formatMs(Math.max(0, performance.timeOrigin + performance.now() - data.start), data.decimals)
        frame = requestAnimationFrame(draw)
      }
    }
    draw()
  }
  channel.postMessage('ready')
  window.addEventListener('pagehide', () => {
    channel.postMessage('close')
    channel.close()
    cancelAnimationFrame(frame)
  }, { once: true })
}
