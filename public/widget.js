/*!
 * Tafel website widget — https://thetafel.nl
 *
 * Paste once, on every page, just before </body>:
 *   <script src="https://thetafel.nl/widget.js" data-restaurant="your-restaurant" async></script>
 *
 * What it does:
 *   - Shows a Tafel button in the bottom-right corner.
 *   - Opens Tafel booking and takeaway in a panel over the website (no new tab).
 *   - Makes the website's own "book a table" / "order" links open that panel:
 *       * any link to https://thetafel.nl/r/your-restaurant (/book, /order) — automatic
 *       * links to #tafel, #tafel-book or #tafel-takeaway
 *       * any element with data-tafel="open" | "book" | "takeaway"
 *   - Opens by itself when the page address ends in #tafel, #tafel-book or #tafel-takeaway.
 *
 * Options on the script tag:
 *   data-language="nl|en"      default: the website's own language (<html lang>), else Dutch
 *   data-button="false"        no corner button (own buttons only)
 *   data-position="left"       corner button bottom-left instead of bottom-right
 *
 * For developers: window.Tafel.open('book' | 'takeaway' | 'choose'), window.Tafel.close(),
 * window.Tafel.setLanguage('nl' | 'en').
 * Events: window 'tafel' CustomEvent and dataLayer push { event: 'tafel_booking_completed' }
 * when a booking is completed in the panel. No personal data is ever passed on.
 */
(function () {
  'use strict'

  if (window.Tafel && window.Tafel.__loaded) return

  var script =
    document.currentScript ||
    (function () {
      var all = document.querySelectorAll('script[src*="widget.js"][data-restaurant]')
      return all[all.length - 1] || null
    })()
  if (!script) return

  var slug = (script.getAttribute('data-restaurant') || '').trim().toLowerCase()
  // Real slugs are a-z, 0-9 and hyphens; test/draft accounts can also carry underscores.
  if (!/^[a-z0-9_][a-z0-9_-]{0,80}$/.test(slug)) {
    if (window.console) console.warn('[Tafel] data-restaurant is missing or invalid on the widget script tag.')
    return
  }

  var ORIGIN = (function () {
    try {
      return new URL(script.src).origin
    } catch {
      return 'https://thetafel.nl'
    }
  })()

  var lang = (function () {
    var forced = (script.getAttribute('data-language') || '').toLowerCase()
    if (forced === 'en' || forced === 'nl') return forced
    var pageLang = (document.documentElement.getAttribute('lang') || '').toLowerCase()
    return pageLang.indexOf('en') === 0 ? 'en' : 'nl'
  })()
  var showButton = script.getAttribute('data-button') !== 'false'
  var onLeft = script.getAttribute('data-position') === 'left'

  var TEXTS = {
    nl: {
      both: 'Reserveer of bestel',
      book: 'Reserveer een tafel',
      takeaway: 'Bestel afhalen',
      close: 'Sluiten',
      back: 'Terug naar keuze',
      dialog: 'Reserveren en bestellen via Tafel',
    },
    en: {
      both: 'Book or order',
      book: 'Book a table',
      takeaway: 'Order takeaway',
      close: 'Close',
      back: 'Back to choices',
      dialog: 'Booking and ordering by Tafel',
    },
  }
  var TEXT = TEXTS[lang]

  // Services the restaurant offers; refined by the config call below.
  var services = { reservations: true, takeaway: true }

  var PATHS = { choose: 'widget', book: 'book', takeaway: 'order' }

  function frameUrl(target) {
    var path = PATHS[target] || PATHS.choose
    return ORIGIN + (lang === 'en' ? '/en' : '') + '/r/' + slug + '/' + path + '?embed=1&via=widget'
  }

  function normaliseTarget(target) {
    if (target === 'book' && !services.reservations) return services.takeaway ? 'takeaway' : null
    if (target === 'takeaway' && !services.takeaway) return services.reservations ? 'book' : null
    if (target !== 'book' && target !== 'takeaway') {
      if (services.reservations && services.takeaway) return 'choose'
      if (services.reservations) return 'book'
      if (services.takeaway) return 'takeaway'
      return null
    }
    return target
  }

  // ── DOM (shadow root so the website's CSS can't touch it, and ours can't leak) ──

  var host = document.createElement('div')
  host.setAttribute('data-tafel-widget', '')
  host.style.cssText = 'all:initial;position:static;'
  var root = host.attachShadow ? host.attachShadow({ mode: 'open' }) : host

  var FONT = "Jost, 'Avenir Next', 'Segoe UI', system-ui, -apple-system, sans-serif"
  var AMBER = '#d4820a'
  var CREAM = '#fdfaf5'
  var NIGHT = '#0f0d08'
  var Z = 2147483000

  // The Tafel mark (same artwork as components/home/svgs.tsx TafelMark).
  var MARK =
    '<svg viewBox="28215 30964.9 29.6 26.2" width="20" height="18" aria-hidden="true" focusable="false" fill="currentColor">' +
    '<path d="M28242.2 30969.1H28217.3C28216 30969.1 28215 30968.1 28215 30966.9V30964.9H28244.6L28244.6 30966.9C28244.6 30968.1 28243.5 30969.1 28242.2 30969.1V30969.1Z"/>' +
    '<path d="M28233.4 30976.3C28233.3 30978 28235.1 30979.7 28236.3 30980.7C28237.4 30981.5 28238.6 30982.3 28239.8 30983C28240.2 30983.1 28240.2 30983.6 28240 30983.8C28238.9 30985.2 28236.7 30987 28235.3 30988.1L28231.5 30991C28231.3 30991.1 28231 30991.1 28230.8 30991C28230.7 30990.9 28230.6 30990.7 28230.6 30990.5V30974.7C28230.6 30974.2 28230.7 30973.8 28230.9 30973.3C28231.5 30972.1 28232.8 30971.5 28234.2 30971.5L28244 30971.5C28244.2 30971.5 28244.4 30971.6 28244.4 30971.7C28244.5 30971.8 28244.6 30972.1 28244.4 30972.2L28240.7 30976.7C28240.5 30976.8 28240.4 30977 28240.3 30977C28240.1 30977 28239.9 30977 28239.7 30976.9C28238.7 30975.8 28237.4 30974.8 28235.8 30974.7C28235.3 30974.6 28234.9 30974.6 28234.5 30974.8C28233.8 30975.1 28233.4 30975.7 28233.4 30976.3V30976.3Z"/>' +
    '<path d="M28219.9 30983C28221.7 30981.9 28223.2 30981 28224.7 30979.5C28225.5 30978.7 28226.4 30977.5 28226.3 30976.3C28226.3 30975.5 28225.7 30974.8 28224.7 30974.7C28223.5 30974.5 28222.3 30975 28221.4 30975.7C28220.8 30976 28220.4 30976.4 28219.9 30976.8C28219.7 30977 28219.4 30977 28219.2 30976.8L28218.2 30975.6L28215.3 30972.3C28215.1 30972.1 28215 30972 28215.1 30971.8C28215.2 30971.6 28215.4 30971.5 28215.6 30971.5L28225.5 30971.5C28227 30971.5 28228.4 30972.1 28228.9 30973.5C28229 30973.9 28229.1 30974.3 28229.1 30974.7V30990.5C28229.1 30990.8 28229 30990.9 28228.8 30991C28228.6 30991.1 28228.4 30991.1 28228.2 30991L28224.4 30988C28222.9 30986.9 28220.9 30985.2 28219.7 30983.9C28219.5 30983.6 28219.6 30983.1 28219.9 30983H28219.9Z"/>' +
    '</svg>'

  var BACK_ICON =
    '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false" fill="none">' +
    '<path d="M15 5l-7 7 7 7" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>'

  var CLOSE_ICON =
    '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false" fill="none">' +
    '<path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>'

  var style = document.createElement('style')
  style.textContent =
    ':host{all:initial}' +
    '*{box-sizing:border-box}' +
    '.btn{position:fixed;bottom:20px;' + (onLeft ? 'left' : 'right') + ':20px;z-index:' + Z + ';' +
    'display:inline-flex;align-items:center;gap:10px;height:52px;padding:0 20px 0 16px;border:0;border-radius:999px;' +
    'background:' + AMBER + ';color:' + CREAM + ';font:600 15px/1 ' + FONT + ';letter-spacing:.01em;cursor:pointer;' +
    'box-shadow:0 6px 20px rgba(15,13,8,.22),0 2px 6px rgba(15,13,8,.12);transition:transform .15s ease,box-shadow .15s ease;' +
    '-webkit-tap-highlight-color:transparent}' +
    '.btn:hover{transform:translateY(-1px);box-shadow:0 10px 26px rgba(15,13,8,.26),0 3px 8px rgba(15,13,8,.14)}' +
    '.btn:focus-visible,.close:focus-visible,.back:focus-visible{outline:3px solid ' + NIGHT + ';outline-offset:3px}' +
    '.btn[hidden]{display:none}' +
    '.backdrop{position:fixed;inset:0;z-index:' + (Z + 1) + ';background:rgba(15,13,8,.45);opacity:0;transition:opacity .2s ease}' +
    '.panel{position:fixed;top:0;bottom:0;' + (onLeft ? 'left' : 'right') + ':0;z-index:' + (Z + 2) + ';width:min(460px,100vw);' +
    'display:flex;flex-direction:column;background:' + CREAM + ';box-shadow:0 0 40px rgba(15,13,8,.25);' +
    'transform:translateX(' + (onLeft ? '-' : '') + '100%);transition:transform .25s ease}' +
    '.open .backdrop{opacity:1}.open .panel{transform:none}' +
    '.bar{flex:0 0 auto;display:flex;align-items:center;justify-content:space-between;height:56px;padding:0 8px 0 18px;' +
    'background:' + CREAM + ';color:' + AMBER + ';box-shadow:0 1px 0 rgba(15,13,8,.06)}' +
    '.lead{display:inline-flex;align-items:center;gap:4px;min-width:0}' +
    '.back{display:inline-flex;align-items:center;gap:6px;height:40px;margin-left:-10px;padding:0 12px 0 8px;border:0;border-radius:999px;' +
    'background:transparent;color:' + NIGHT + ';font:500 14px/1 ' + FONT + ';cursor:pointer;white-space:nowrap}' +
    '.back:hover{background:rgba(15,13,8,.06)}' +
    '.back[hidden]{display:none}' +
    '.back:not([hidden])+.brand{display:none}' +
    '.brand{display:inline-flex;align-items:center;gap:8px;font:700 13px/1 ' + FONT + ';letter-spacing:.18em;text-transform:uppercase}' +
    '.close{display:inline-flex;align-items:center;justify-content:center;width:44px;height:44px;border:0;border-radius:999px;' +
    'background:transparent;color:' + NIGHT + ';cursor:pointer}' +
    '.close:hover{background:rgba(15,13,8,.06)}' +
    'iframe{flex:1 1 auto;width:100%;border:0;background:' + CREAM + '}' +
    '@media (max-width:640px){.btn{bottom:16px;' + (onLeft ? 'left' : 'right') + ':16px;height:48px;font-size:14px}.panel{width:100vw}}' +
    '@media (prefers-reduced-motion:reduce){.btn,.backdrop,.panel{transition:none}}'
  root.appendChild(style)

  var button = document.createElement('button')
  button.type = 'button'
  button.className = 'btn'
  button.setAttribute('aria-haspopup', 'dialog')
  button.innerHTML = MARK + '<span class="label"></span>'
  var buttonLabel = button.querySelector('.label')
  if (!showButton) button.hidden = true
  root.appendChild(button)

  var layer = document.createElement('div')
  layer.style.display = 'none'
  layer.innerHTML =
    '<div class="backdrop" data-close></div>' +
    '<div class="panel" role="dialog" aria-modal="true">' +
    '<div class="bar"><span class="lead"><button type="button" class="back" hidden>' + BACK_ICON + '<span class="back-label"></span></button>' +
    '<span class="brand">' + MARK + '<span>Tafel</span></span></span>' +
    '<button type="button" class="close" data-close>' + CLOSE_ICON + '</button></div>' +
    '</div>'
  root.appendChild(layer)
  var panel = layer.querySelector('.panel')
  var closeBtn = layer.querySelector('.close')
  var backBtn = layer.querySelector('.back')

  var frame = null

  function applyText() {
    var both = services.reservations === services.takeaway
    buttonLabel.textContent = both ? TEXT.both : services.reservations ? TEXT.book : TEXT.takeaway
    backBtn.querySelector('.back-label').textContent = TEXT.back
    panel.setAttribute('aria-label', TEXT.dialog)
    closeBtn.setAttribute('aria-label', TEXT.close)
    if (frame) frame.title = TEXT.dialog
  }
  applyText()

  var currentTarget = null
  // Which step the panel shows, as reported by the Tafel page inside it.
  var frameStep = null

  function updateBack() {
    var both = services.reservations && services.takeaway
    backBtn.hidden = !(both && frameStep && frameStep !== 'choose')
  }

  function load(target) {
    frame.src = frameUrl(target)
    currentTarget = target
    frameStep = null
    updateBack()
  }
  var isOpen = false
  var lastFocus = null
  var savedOverflow = ''

  function open(target) {
    var resolved = normaliseTarget(target)
    if (!resolved) return
    if (!frame) {
      frame = document.createElement('iframe')
      frame.title = TEXT.dialog
      frame.setAttribute('allow', 'payment')
      panel.appendChild(frame)
    }
    // A finished booking or order starts fresh next time; a half-filled one is kept,
    // so closing the panel by accident loses nothing.
    if (resolved !== currentTarget || frameStep === 'done') load(resolved)
    if (isOpen) return
    isOpen = true
    lastFocus = document.activeElement
    savedOverflow = document.documentElement.style.overflow
    document.documentElement.style.overflow = 'hidden'
    layer.style.display = 'block'
    // next frame so the slide-in transition runs
    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        layer.className = 'open'
      })
    })
    button.setAttribute('aria-expanded', 'true')
    closeBtn.focus()
  }

  function close() {
    if (!isOpen) return
    isOpen = false
    layer.className = ''
    document.documentElement.style.overflow = savedOverflow
    button.setAttribute('aria-expanded', 'false')
    setTimeout(function () {
      if (!isOpen) layer.style.display = 'none'
    }, 260)
    if (lastFocus && lastFocus.focus) {
      try {
        lastFocus.focus()
      } catch {}
    }
  }

  backBtn.addEventListener('click', function () {
    if (!frame) return
    load('choose')
    closeBtn.focus()
  })

  button.addEventListener('click', function () {
    open(currentTarget || 'choose')
  })
  layer.addEventListener('click', function (e) {
    var el = e.target
    while (el && el !== layer) {
      if (el.hasAttribute && el.hasAttribute('data-close')) {
        close()
        return
      }
      el = el.parentNode
    }
  })
  document.addEventListener('keydown', function (e) {
    if (isOpen && (e.key === 'Escape' || e.key === 'Esc')) close()
  })

  // Messages from the Tafel pages inside the panel. Only our own frame counts.
  window.addEventListener('message', function (e) {
    if (!frame || e.source !== frame.contentWindow) return
    var data = e.data
    if (!data || typeof data !== 'object' || data.source !== 'tafel') return
    if (data.type === 'tafel:close') close()
    if (data.type === 'tafel:step' && /^(choose|book|takeaway|done)$/.test(data.step)) {
      frameStep = data.step
      updateBack()
    }
    if (data.type === 'tafel:event' && typeof data.name === 'string') {
      var detail = { name: data.name, restaurant: slug }
      try {
        window.dispatchEvent(new CustomEvent('tafel', { detail: detail }))
      } catch {}
      if (Array.isArray(window.dataLayer)) {
        window.dataLayer.push({ event: 'tafel_' + data.name, tafel_restaurant: slug })
      }
    }
  })

  // ── The website's own buttons and links ──

  var LINK_RE = /^(?:\/en)?\/r\/([^/?#]+)(\/book|\/order)?(?:[/?#]|$)/
  var HASHES = { '#tafel': 'choose', '#tafel-book': 'book', '#tafel-takeaway': 'takeaway' }

  function targetForElement(el) {
    var attr = el.getAttribute('data-tafel')
    if (attr) return attr === 'book' || attr === 'takeaway' ? attr : 'choose'
    if (el.tagName !== 'A' || !el.href) return null
    var url
    try {
      url = new URL(el.href, location.href)
    } catch {
      return null
    }
    if (url.origin === location.origin && HASHES[url.hash] && url.pathname === location.pathname) return HASHES[url.hash]
    var h = url.hostname
    if (h !== 'thetafel.nl' && h !== 'www.thetafel.nl') return null
    var m = LINK_RE.exec(url.pathname)
    if (!m || m[1].toLowerCase() !== slug) return null
    if (m[2] === '/book') return 'book'
    if (m[2] === '/order') return 'takeaway'
    return 'choose'
  }

  document.addEventListener(
    'click',
    function (e) {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
      var el = e.target
      while (el && el.nodeType === 1) {
        if (el === host) return
        if (el.hasAttribute('data-tafel') || el.tagName === 'A') {
          var target = targetForElement(el)
          if (target && normaliseTarget(target)) {
            e.preventDefault()
            open(target)
          }
          return
        }
        el = el.parentElement
      }
    },
    true
  )

  function openFromHash() {
    var target = HASHES[location.hash]
    if (target) open(target)
  }
  window.addEventListener('hashchange', openFromHash)

  // ── Start ──

  function mount() {
    if (!host.isConnected) document.body.appendChild(host)
    openFromHash()
  }
  if (document.body) mount()
  else document.addEventListener('DOMContentLoaded', mount)

  // Which journeys this restaurant offers (label + skipping the chooser).
  try {
    fetch(ORIGIN + '/api/v1/public/' + slug + '/widget', { credentials: 'omit' })
      .then(function (r) {
        return r.ok ? r.json() : null
      })
      .then(function (cfg) {
        if (!cfg || !cfg.ok) {
          button.hidden = true
          return
        }
        services = { reservations: !!cfg.reservations, takeaway: !!cfg.takeaway }
        updateBack()
        if (!services.reservations && !services.takeaway) {
          button.hidden = true
          return
        }
        applyText()
      })
      .catch(function () {})
  } catch {}

  // "Installed" beacon for the restaurant's dashboard: host name only, nothing about the
  // visitor, nothing stored in the visitor's browser. The server ignores repeats.
  try {
    if (navigator.sendBeacon) {
      navigator.sendBeacon(
        ORIGIN + '/api/v1/public/' + slug + '/widget',
        new Blob([JSON.stringify({ host: location.hostname })], { type: 'text/plain' })
      )
    }
  } catch {}

  window.Tafel = {
    __loaded: true,
    open: function (target) {
      open(target || 'choose')
    },
    close: close,
    setLanguage: function (next) {
      if ((next !== 'nl' && next !== 'en') || next === lang) return
      lang = next
      TEXT = TEXTS[lang]
      applyText()
      if (!frame) return
      // The page in the panel is in the old language: load it again, now if it is on screen.
      if (isOpen) load(currentTarget)
      else currentTarget = null
    },
  }
})()
