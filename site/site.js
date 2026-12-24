const START = ['received', 'record-order', 'validate-order', 'valid-order']
const FINISH = ['prepare-order', ['pack-order', 'create-invoice'], 'prepared', 'dispatch-order', 'complete']
const routes = {
  stocked: [...START, 'check-stock', 'stock-available', ...FINISH],
  short: [...START, 'check-stock', 'stock-available', 'await-stock', 'check-stock', 'stock-available', ...FINISH],
  invalid: [...START, 'reject-order', 'rejected']
}
const FLOWS = {
  'received>record-order': 'received_record',
  'record-order>validate-order': 'record_validate',
  'validate-order>valid-order': 'validate_decision',
  'valid-order>reject-order': 'invalid',
  'reject-order>rejected': 'rejected',
  'valid-order>check-stock': 'valid',
  'check-stock>stock-available': 'stock_decision',
  'stock-available>await-stock': 'stock_pending',
  'await-stock>check-stock': 'recheck',
  'stock-available>prepare-order': 'stock_ready',
  'prepare-order>pack-order': 'pack',
  'prepare-order>create-invoice': 'invoice',
  'pack-order>prepared': 'pack_join',
  'create-invoice>prepared': 'invoice_join',
  'prepared>dispatch-order': 'dispatch',
  'dispatch-order>complete': 'complete'
}
const WHOLE = { x: 25, y: 55, width: 4330, height: 1955 }

const diagram = document.getElementById('diagram')
const canvas = document.getElementById('canvas')
const stops = document.querySelectorAll('.stops ol > li')
const routeButtons = document.querySelectorAll('.choices button')
const back = document.getElementById('back')
const next = document.getElementById('next')
const overview = document.getElementById('overview')
const prefersStill = matchMedia('(prefers-reduced-motion: reduce)')
let route = routes.stocked
let position = 0
let showsWhole = false
let view = WHOLE
let movement = 0

const element = id => diagram.querySelector(`[data-element-id="${id}"]`)
const shape = node => element(`user_${node.replaceAll('-', '_')}`)
const together = step => [step].flat()

const bounds = node => {
  const { e, f } = shape(node).transform.baseVal.consolidate().matrix
  const box = shape(node).querySelector('.djs-visual').getBBox()
  return { left: e, top: f, right: e + box.width, bottom: f + box.height }
}

const setView = target => {
  view = target
  diagram.setAttribute('viewBox', `${target.x} ${target.y} ${target.width} ${target.height}`)
}

const moveTo = target => {
  cancelAnimationFrame(movement)
  if (prefersStill.matches) return setView(target)
  const from = view
  const began = performance.now()
  const frame = now => {
    const share = Math.min((now - began) / 450, 1)
    const eased = 1 - (1 - share) ** 3
    const between = key => from[key] + (target[key] - from[key]) * eased
    setView({ x: between('x'), y: between('y'), width: between('width'), height: between('height') })
    if (share < 1) movement = requestAnimationFrame(frame)
  }
  movement = requestAnimationFrame(frame)
}

const viewAround = nodes => {
  const canvasHasSize = canvas.clientWidth > 0 && canvas.clientHeight > 0
  if (!canvasHasSize) return WHOLE
  const boxes = nodes.map(bounds)
  const left = Math.min(...boxes.map(box => box.left))
  const right = Math.max(...boxes.map(box => box.right))
  const top = Math.min(...boxes.map(box => box.top))
  const bottom = Math.max(...boxes.map(box => box.bottom))
  const shapeOfCanvas = canvas.clientWidth / canvas.clientHeight
  const width = Math.max(canvas.clientWidth * 1.25, right - left + 200, (bottom - top + 200) * shapeOfCanvas)
  const height = width / shapeOfCanvas
  const keepInside = (start, size, whole, length) => size > length
    ? whole + (length - size) / 2
    : Math.min(Math.max(start, whole), whole + length - size)
  return {
    x: keepInside((left + right - width) / 2, width, WHOLE.x, WHOLE.width),
    y: keepInside((top + bottom - height) / 2, height, WHOLE.y, WHOLE.height),
    width,
    height
  }
}

const draw = () => {
  const here = together(route[position])
  for (const part of diagram.querySelectorAll('.djs-element')) part.classList.remove('passed', 'here')
  route.slice(0, position + 1).forEach((step, index) => {
    for (const node of together(step)) {
      shape(node).classList.add('passed')
      if (index === 0) continue
      for (const previous of together(route[index - 1])) {
        element(`user_f_${FLOWS[`${previous}>${node}`]}`).classList.add('passed')
      }
    }
  })
  for (const node of here) shape(node).classList.add('here')
  const shown = [...stops].filter(stop => here.includes(stop.dataset.node))
  for (const stop of stops) {
    stop.hidden = !shown.includes(stop)
    stop.classList.toggle('first', stop === shown[0])
  }
  document.getElementById('place').textContent = `Step ${position + 1} of ${route.length}`
  back.disabled = position === 0
  next.disabled = position === route.length - 1
  overview.setAttribute('aria-pressed', String(showsWhole))
  overview.textContent = showsWhole ? 'Zoom in on this step' : 'Show the whole diagram'
  moveTo(showsWhole ? WHOLE : viewAround(here))
}

const go = change => {
  position = Math.min(Math.max(position + change, 0), route.length - 1)
  draw()
}
back.addEventListener('click', () => go(-1))
next.addEventListener('click', () => go(1))
overview.addEventListener('click', () => {
  showsWhole = !showsWhole
  draw()
})

for (const button of routeButtons) {
  button.addEventListener('click', () => {
    for (const other of routeButtons) other.setAttribute('aria-pressed', String(other === button))
    route = routes[button.dataset.route]
    position = route.findIndex((step, index) => step !== routes.stocked[index])
    if (position < 0) position = 0
    draw()
  })
}

for (const button of document.querySelectorAll('.copy')) {
  button.addEventListener('click', async () => {
    const code = document.getElementById(button.dataset.copy)
    try {
      await navigator.clipboard.writeText(code.textContent)
      button.textContent = 'Copied'
    } catch {
      getSelection().selectAllChildren(code)
      button.textContent = 'Selected'
    }
    setTimeout(() => { button.textContent = 'Copy' }, 2000)
  })
}

document.documentElement.classList.add('js')
for (const control of document.querySelectorAll('.choices, .walk, .copy, #overview')) control.hidden = false
addEventListener('resize', () => setView(showsWhole ? WHOLE : viewAround(together(route[position]))))
draw()
