import { followCover, endOrbit } from './collection'
export { archive } from './collection'
import { createRoot } from 'react-dom/client'
import { motion } from 'motion/react'
export { mountIntro } from './intro'
import ShinyText from './react-bits/ShinyText'
import SpotlightCard from './react-bits/SpotlightCard'
import './movement.css'

export const railArt = SAVEPOINT_RAIL_ART
const dialog = document.querySelector('dialog')
const ambient = document.getElementById('ambientLight')
const intro = document.getElementById('intro')
let enabled = false,
  foreground = false,
  lightRoot,
  spot
const loaders = new Map(),
  runs = new Map()
const cards = '.bookcase .tile,.rail .tile,.dsCard,.filmGrid .clipCard'
const busy = '.busy,.dsLoad'
const controls =
  'aside button,.primary,.tabs button,.todayTabs button,.dsTabs button,.soundTabs button'
let skipDeck = false,
  lastCards = '',
  lastPage = ''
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
function animateRail(button) {
  if (!enabled || !button) return
  const glyph = button.querySelector('.icon')
  if (!glyph) return
  const parts = [...glyph.children]
  const move = (el, transform, delay = 0, duration = 420) =>
    play(
      el,
      [
        { transform: 'none' },
        { transform, offset: 0.46 },
        { transform: 'none' },
      ],
      duration,
      delay,
    )
  const pulse = (el, delay = 0) =>
    play(
      el,
      [
        { scale: '1' },
        { scale: '1.52', color: '#b8ffef', offset: 0.43 },
        { scale: '1' },
      ],
      355,
      delay,
    )
  switch (button.dataset.act) {
    case 'home':
      move(parts[1], 'translateY(-2px)')
      move(parts[0], 'scaleX(.4)', 40)
      break
    case 'library':
      move(parts[0], 'translateX(-1.6px)')
      move(parts[1], 'rotate(13deg)', 25)
      break
    case 'discover':
      play(
        parts[1],
        [
          { rotate: '0deg' },
          { rotate: '-72deg', offset: 0.38 },
          { rotate: '11deg', offset: 0.75 },
          { rotate: '0deg' },
        ],
        570,
      )
      break
    case 'album':
      move(parts[0], 'rotate(-9deg)')
      pulse(parts[2], 65)
      break
    case 'history':
      for (const side of [1, -1])
        play(
          parts[side === 1 ? 1 : 2],
          [
            { translate: '0px' },
            { translate: side * 7 + 'px ' + side * -1 + 'px', offset: 0.27 },
            { translate: side * 10 + 'px ' + side * 4 + 'px', offset: 0.53 },
            { translate: '0px' },
          ],
          650,
        )
      break
    case 'people':
      move(parts[3], 'translateY(-2.2px)')
      move(parts[1], 'translateY(-2.2px)', 90)
      break
    case 'music':
      move(parts[0], 'rotate(-8deg)')
      move(parts[1], 'translateY(-3px) scale(1.16)')
      move(parts[2], 'translateY(-3px) scale(1.16)', 95)
      break
    case 'awards':
      play(
        parts[4],
        [
          { fill: 'transparent' },
          { fill: '#ffe6a3', color: '#fff4d0', offset: 0.46 },
          { fill: 'transparent' },
        ],
        540,
      )
      move(glyph, 'translateY(-2px) rotate(5deg)')
      break
    case 'ranks':
      parts
        .slice(0, 3)
        .forEach((p, i) => move(p, 'translateX(-3px) scaleX(.68)', i * 57))
      break
    case 'stats':
      parts.forEach((p, i) =>
        play(
          p,
          [
            { scale: '1 1' },
            { scale: '1 .28', offset: 0.3 },
            { scale: '1 ' + [1.9, 1.08, 1.33][i], offset: 0.66 },
            { scale: '1 1' },
          ],
          510,
          i * 40,
        ),
      )
      break
    case 'choose':
      move(parts[0], 'translateX(3px)', 90)
      move(parts[1], 'translateX(3px)', 30)
      move(parts[2], 'translateX(1px) scaleX(.76)')
      break
    case 'settings':
      play(
        glyph,
        [
          { rotate: '0deg' },
          { rotate: '68deg', offset: 0.72 },
          { rotate: '60deg' },
        ],
        515,
      )
      break
    case 'railToggle':
      play(
        glyph,
        [
          { translate: '0px' },
          {
            translate: document.body.classList.contains('wide')
              ? '-4px'
              : '4px',
            offset: 0.44,
          },
          { translate: '0px' },
        ],
        365,
      )
      break
  }
}
document.addEventListener('focusin', (event) => {
  const button = event.target.closest('aside button')
  if (button?.matches(':focus-visible')) animateRail(button)
})
function hover(e) {
  if (!enabled || e.pointerType === 'touch') return
  const button = e.target.closest(controls)
  if (button && !button.contains(e.relatedTarget)) {
    if (button.closest('aside')) {
      clearSpot()
      animateRail(button)
      return
    }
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
  animateRail(selected)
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
export function introChanged(completed = false) {
  lights()
  if (enabled && intro.hidden && !completed) {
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
  },
  { once: true },
)
