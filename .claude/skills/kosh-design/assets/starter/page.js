// An example to change: a screen that keeps track of water. The look itself comes from style.css and kosh.js.
const $ = id => document.getElementById(id), root = document.documentElement
const light = new URLSearchParams(location.search).has('light')
root.style.colorScheme = root.dataset.look = light ? 'light' : 'dark'
document.querySelector('meta[name=theme-color]').content = light ? '#f1f1f3' : '#060607'

// On a computer it is a phone in the middle of the window.
const fit = () => {
  const desk = innerWidth > 500 && innerHeight > 440
  root.classList.toggle('desk', desk); root.classList.toggle('short', desk && innerHeight < 880)
  root.style.setProperty('--zoom', Math.min(1, innerHeight / 880))
}
fit(); addEventListener('resize', fit)
kosh.setPace(1)

const { colour, glide, see, surface, tile, wave } = kosh, blue = 0xA9CFFF
$('glow').width = kosh.glowWidth; $('glow').height = kosh.glowHeight
$('glow').getContext('2d').putImageData(kosh.paintGlow(blue, !light), 0, 0)

const goal = 2500, drinks = [
  { name: 'Water', icon: 'drop', hex: 0xA9CFFF, ml: 250, today: 750 },
  { name: 'Bottle', icon: 'waterbottle', hex: 0xA6EBC3, ml: 500, today: 500 },
  { name: 'Tea', icon: 'cup.and.saucer', hex: 0xFFA9A6, ml: 150, today: 150 },
  { name: 'Milk', icon: 'mug', hex: 0xC5B4FF, ml: 200, today: 0 },
]
let chosen = 0
const ml = n => Math.round(n).toLocaleString('en-IN'), drunk = () => drinks.reduce((sum, d) => sum + d.today, 0)

// The liquid: two waves, the same as Pour.
const box = $('pour'), c = colour(blue), now = { level: 0, progress: 0, left: goal - drunk() }
let h = 0
function pour() {
  h = box.offsetHeight
  box.innerHTML = `<svg viewBox="0 0 100 ${h}" preserveAspectRatio="none"><linearGradient id="liquid" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="${h}"><stop style="stop-color:${c};stop-opacity:.55"/><stop offset="1" style="stop-color:${c};stop-opacity:.16"/></linearGradient><path style="fill:${c};opacity:.2"/><path fill="url(#liquid)"/></svg>`
  draw()
}
function draw() {
  const [back, front] = box.querySelectorAll('path')
  back.setAttribute('d', wave(h, now.level * now.progress, now.progress + .35, 6))
  front.setAttribute('d', wave(h, now.level * now.progress, now.progress, 5))
}
const words = () => { $('left').innerHTML = `${ml(now.left)}<span class="m">ml</span>` }
let stop = [], filled
function show() {
  const left = Math.max(goal - drunk(), 0)
  $('drinks').innerHTML || drinks.forEach((d, i) => {
    const b = document.createElement('button')
    b.type = 'button'; b.className = 'press glass card drink'
    b.style.background = `linear-gradient(${see(surface(d.hex), .72)}, ${surface(d.hex)}), var(--glass)`
    b.innerHTML = `${tile(d.icon, d.hex, 40)}<span class="grow"></span><span class="small one">${d.name}</span><span class="heading b one num"></span>`
    b.onclick = () => { chosen = i; show() }
    $('drinks').append(b)
  })
  ;[...$('drinks').children].forEach((b, i) => {
    b.setAttribute('aria-pressed', i === chosen); b.classList.toggle('lit', i === chosen)
    b.lastChild.textContent = `${ml(drinks[i].today)} ml`
  })
  $('add').firstChild.textContent = `Add ${ml(drinks[chosen].ml)} ml`
  $('word').textContent = left ? 'Left' : 'Goal reached'
  $('drunk').textContent = `${ml(drunk())} ml so far`
  if (left === filled) return
  filled = left
  stop.forEach(s => s())
  stop = [glide(now.level, left / goal, 900, v => { now.level = v; draw() }), glide(now.left, left, 500, v => { now.left = v; words() })]
}

$('date').textContent = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })
$('goal-icon').innerHTML = tile('drop', blue, 40)
$('add').onclick = () => { drinks[chosen].today += drinks[chosen].ml; show() }
now.level = Math.max(goal - drunk(), 0) / goal
words(); pour(); show()
glide(0, 1, 900, v => { now.progress = v; draw() })
new ResizeObserver(() => { if (box.offsetHeight !== h) pour() }).observe(box)
