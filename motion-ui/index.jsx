import { followCover, endOrbit } from './collection'
export { archive } from './collection'
import { createRoot } from 'react-dom/client'
import { motion } from 'motion/react'
import BlurText from './react-bits/BlurText'
import ShinyText from './react-bits/ShinyText'
import SpotlightCard from './react-bits/SpotlightCard'
import './movement.css'

const ease = [0.19, 0.82, 0.22, 1]
const dialog = document.querySelector('dialog')
const ambient = document.getElementById('ambientLight')
const intro = document.getElementById('intro')
let enabled = false,
  foreground = false,
  logoRoot,
  lightRoot,
  spot,
  wordTimer
const loaders = new Map(),
  runs = new Map()
const cards = '.bookcase .tile,.rail .tile,.dsCard,.filmGrid .clipCard'
const busy = '.busy,.dsLoad'
const controls =
  'aside button,.primary,.tabs button,.todayTabs button,.dsTabs button,.soundTabs button'
let skipDeck = false,
  lastCards = '',
  lastPage = ''
function Logo() {
  return (
    <motion.svg
      aria-hidden="true"
      className="mark"
      viewBox="0 0 64 64"
      initial={{ opacity: 0, scale: 0.65 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ delay: 0.21, duration: 1.04, ease }}
    >
      <motion.path
        d="M32 2 54 32 32 62 10 32Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="3"
        pathLength="1"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 0.88, delay: 0.32, ease }}
      />
      <motion.path
        d="M32 12 Q34 30 55 32 Q34 34 32 52 Q30 34 9 32 Q30 30 32 12Z"
        fill="currentColor"
        initial={{ scale: 0, rotate: -40 }}
        animate={{ scale: [0, 1.12, 1], rotate: 0 }}
        transition={{ duration: 0.68, delay: 0.78, ease }}
      />
      <motion.ellipse
        cx="32"
        cy="32"
        rx="31"
        ry="10"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        initial={{ pathLength: 0, rotate: 12 }}
        animate={{ pathLength: 1, rotate: -32 }}
        transition={{ delay: 0.44, duration: 0.96, ease }}
      />
    </motion.svg>
  )
}
export function seal(el) {
  if (!enabled) return
  logoRoot = createRoot(el)
  function render(ready) {
    logoRoot.render(
      <>
        <Logo />
        <div role="heading" aria-level="1" className="rbTitle">
          {ready && (
            <BlurText
              text="Savepoint"
              animateBy="letters"
              trigger="load"
              direction="bottom"
              delay={46}
              blur={7}
              distance={15}
              stepDuration={0.31}
              color="#e2fff9"
            />
          )}
        </div>
        <motion.p
          className="rbTag"
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ ease, delay: 1.46, duration: 0.63 }}
        >
          Tu historia sigue aquí
        </motion.p>
      </>,
    )
  }
  render(false)
  wordTimer = setTimeout(() => render(true), 830)
}
export function releaseSeal() {
  clearTimeout(wordTimer)
  logoRoot?.unmount()
  logoRoot = null
}
function lights() {
  const on =
    enabled &&
    foreground &&
    intro.hidden &&
    !dialog.open &&
    !['awards', 'game'].includes(document.body.dataset.page)
  if (on && !lightRoot) {
    lightRoot = createRoot(ambient)
    lightRoot.render(
      <>
        <motion.div
          className="aura"
          initial={{ opacity: 0 }}
          animate={{
            opacity: [0, 0.8, 0.42, 0.8],
            x: ['0%', '3%', '12%', '3%'],
          }}
          transition={{
            duration: 26,
            ease: 'easeInOut',
            repeat: Infinity,
            repeatType: 'reverse',
            times: [0, 0.05, 0.6, 1],
          }}
        />
        <motion.div
          className="aura secondary"
          initial={{ opacity: 0 }}
          animate={{ opacity: [0, 0.64, 0.27], y: ['0%', '-6%', '6%'] }}
          transition={{
            duration: 22,
            ease: 'easeInOut',
            repeat: Infinity,
            repeatType: 'reverse',
            times: [0, 0.08, 1],
          }}
        />
      </>,
    )
  } else if (!on && lightRoot) {
    lightRoot.unmount()
    lightRoot = null
  }
}
function play(el, frames, duration, delay = 0) {
  if (!el || !enabled) return
  runs.get(el)?.cancel()
  const effect = el.animate(frames, {
    duration,
    delay,
    fill: 'backwards',
    easing: 'cubic-bezier(.19,.82,.22,1)',
  })
  runs.set(el, effect)
  effect.onfinish = effect.oncancel = () => {
    if (runs.get(el) === effect) runs.delete(el)
  }
}
function clearSpot() {
  if (!spot) return
  spot.release?.()
  spot.root.unmount()
  spot.host.remove()
  spot = null
}
function highlight(e) {
  if (!enabled || e.pointerType === 'touch' || !(e.target instanceof Element))
    return
  const target = e.target.closest('.tile .thumb,.dsOpen,.clipCard,.journeyOpen')
  if (spot?.target === target) return
  clearSpot()
  if (!target || target.closest('[inert]')) return
  const host = document.createElement('div')
  host.className = 'rbLight'
  host.setAttribute('aria-hidden', 'true')
  target.append(host)
  const root = createRoot(host)
  spot = { target, host, root, release: followCover(target, e) }
  root.render(
    <SpotlightCard
      initialPointer={{ x: e.clientX, y: e.clientY }}
      className="rbSpot"
      spotlightColor="#a1ffe7"
      intensity={0.105}
      spotlightSize={164}
      proximity={1}
      smoothing={0.18}
      borderGlow={0.67}
      flare={false}
    />,
  )
}
function hover(e) {
  if (!enabled || e.pointerType === 'touch') return
  const button = e.target.closest(controls)
  if (button && !button.contains(e.relatedTarget)) {
    const glyph = button.querySelector('.icon')
    if (glyph)
      play(
        glyph,
        [{ scale: '1' }, { scale: '1.14', offset: 0.42 }, { scale: '1' }],
        260,
      )
  }
  highlight(e)
}
function loader(el) {
  if (
    !el.isConnected ||
    loaders.has(el) ||
    el.children.length ||
    el.closest('dialog:not([open])')
  )
    return
  const text = el.textContent || 'Buscando recomendaciones…'
  el.textContent = ''
  const host = document.createElement('span')
  el.append(host)
  const root = createRoot(host)
  loaders.set(el, { root, text, host })
  root.render(
    <ShinyText
      text={text}
      speed={1.3}
      delay={0.34}
      shineWidth={28}
      color="#8bbcaf"
      shineColor="#effffa"
    />,
  )
}
function cleanup() {
  if (!enabled || !spot?.host.isConnected) clearSpot()
  for (const [el, { host, root, text }] of loaders) {
    if (enabled && host.isConnected && !host.closest('dialog:not([open])'))
      continue
    root.unmount()
    if (host.parentNode === el) host.replaceWith(text)
    loaders.delete(el)
  }
  for (const [el, a] of runs)
    if (!enabled || !el.isConnected) {
      a.cancel()
      runs.delete(el)
    }
}
function cascade() {
  if (!enabled || !intro.hidden || dialog.open) return
  const group = document.querySelectorAll(cards)
  const visible = []
  // Bound layout reads regardless of library size.
  for (let i = 0; i < Math.min(24, group.length); i++) {
    const item = group[i]
    const b = item.getBoundingClientRect()
    if (
      b.width &&
      b.top < innerHeight + 32 &&
      b.bottom > 0 &&
      b.left < innerWidth &&
      b.right > 0
    )
      visible.push(item)
  }
  const key = visible
    .map((el) => el.dataset.id || el.querySelector('[data-id]')?.dataset.id)
    .join(',')
  if (!key || key === lastCards) return
  lastCards = key
  if (skipDeck) {
    skipDeck = false
    return
  }
  visible.forEach((card, i) =>
    play(
      card,
      [
        { opacity: 0.08, translate: '0 13px' },
        { opacity: 1, translate: '0 0' },
      ],
      310,
      Math.min(i, 8) * 29,
    ),
  )
}
function added(nodes, selector, fn) {
  for (const el of nodes) {
    if (
      el.nodeType !== 1 ||
      !el.isConnected ||
      el.closest('.rbLight,.shiny-text')
    )
      continue
    if (el.matches(selector)) fn(el)
    el.querySelectorAll(selector).forEach(fn)
  }
}
const changes = new MutationObserver((records) => {
  if (!enabled) return
  cleanup()
  let deckChanged = false
  for (const m of records) {
    added(m.addedNodes, busy, loader)
    if (!deckChanged)
      for (const el of m.addedNodes) {
        if (
          el.nodeType === 1 &&
          (el.matches(cards) || el.querySelector(cards))
        ) {
          deckChanged = true
          break
        }
      }
  }
  if (deckChanged) cascade()
})
export function navigation(kind) {
  endOrbit()
  if (!enabled) return
  if (kind === 'tab') {
    play(
      document.querySelector('.tabBody'),
      [
        { opacity: 0.25, translate: '0 7px' },
        { opacity: 1, translate: '0 0' },
      ],
      210,
    )
    return
  }
  const selected = document.querySelector('aside button.selected')
  play(
    selected?.querySelector('.icon'),
    [
      { scale: '.84', opacity: 0.68 },
      { scale: '1.08', opacity: 1, offset: 0.55 },
      { scale: '1' },
    ],
    305,
  )
  // Returning already has a shared cover animation.
  if (kind === 'return') skipDeck = true
}
export function sync(allow, focused) {
  foreground = focused
  if (allow !== enabled) {
    enabled = allow
    document.body.classList.toggle('rbMotion', enabled)
    if (enabled) {
      for (const el of [document.getElementById('content'), dialog])
        changes.observe(el, { childList: true, subtree: true })
      document.querySelectorAll(busy).forEach(loader)
    } else {
      changes.disconnect()
      cleanup()
      lastCards = ''
    }
  }
  if (lastPage !== document.body.dataset.page) {
    skipDeck = false
    lastPage = document.body.dataset.page
    lastCards = ''
  }
  if (!focused) clearSpot()
  if (!allow || !focused) endOrbit()
  lights()
}
export function introChanged() {
  lights()
  if (enabled && intro.hidden) {
    lastCards = ''
    cascade()
    document.querySelectorAll('aside nav button').forEach((el, i) =>
      play(
        el,
        [
          { opacity: 0.32, translate: '-5px 0' },
          { opacity: 1, translate: '0 0' },
        ],
        225,
        12 * i,
      ),
    )
  }
}
dialog.addEventListener('toggle', () => {
  if (!enabled) return
  lights()
  cleanup()
  if (!dialog.open) return
  dialog.querySelectorAll(busy).forEach(loader)
  play(
    dialog,
    [
      { opacity: 0, scale: '.978', translate: '0 9px' },
      { opacity: 1, scale: '1', translate: '0 0' },
    ],
    220,
  )
})
document.addEventListener('pointerover', hover)
document.addEventListener('pointerout', (e) => {
  if (
    spot &&
    spot.target.contains(e.target) &&
    !spot.target.contains(e.relatedTarget)
  )
    clearSpot()
})
window.addEventListener(
  'pagehide',
  () => {
    sync(false, false)
    releaseSeal()
  },
  { once: true },
)
