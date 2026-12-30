// Bản vẽ gốc của các màn hình (1920x1080, gốc trên bên trái). Chỉ để tra kích thước, vị trí và màu khi dựng bằng Lua.
const fs = require('fs')
const B = { glass: '7e5129f502c98d2f159461f99697717f', lantern: '8d7a4b7f9a66f5b77b35f50ef80b0390', redshift: '5fd2a83bb7d12c5ec55313d8e9b23598', tidal: 'a2d7d865124c5602aade1b0949702e5d', violet: '6a1736ff8e5a620175786d40d91bf297', av1: 'afc3b72a0eb9cabb3bf6160b877625c7', av2: 'c4ab89c3f1be8d8f4215df28f976c8a9', av3: 'dd1ec876e43d7e4f86a0e397ac4aa5bc', av4: 'c89d26639bfea93aaa7d4bbc14c49db6', av5: '30aa522a0279c0a78edcd68e82500f83', av6: '2b48e727d78648259c787a6992fad9e1', bgresult: '86c3ad4f99480a2f55ad28302e8b390b', bggame: 'cf22cc28900546ac9b8651bab2fddb13', marble: '0dabdd850a2a5fb6c2e12e4431ee6ec1', orbit: '036fe704d9cc531dcbf612c93face812' }
const src = (k) => `/_blob/${B[k]}`
const S = .268, W = 1920, H = 1080
// phigrospp.ui.colours
const C = { white: '#fff', dim: 'rgba(255,255,255,.6)', faint: 'rgba(255,255,255,.08)', own: 'rgba(255,255,255,.18)', dark: '#05212b', gold: '#ffd14d', green: '#99eb8c', red: '#ff8080', IN: '#c43b33', AT: '#4a4a52', HD: '#3b78bf', danger: '#e64554' }
const FONT = "Saira, 'Saira Semi Condensed', system-ui, sans-serif"
const lean = (h) => Math.round(h * S)
const poly = (l) => `polygon(${l}px 0, 100% 0, calc(100% - ${l}px) 100%, 0 100%)`
// kit.bar: from its top left corner, its bottom further left
const bar = (x, y, w, h, bg, inner = '', o = {}) => { const l = lean(h), tag = o.href ? 'a' : 'div'
  return `<${tag}${o.href ? ` href="${o.href}"` : ''}${o.label ? ` aria-label="${o.label}"` : ''} style="position: absolute; left: ${x - l}px; top: ${y}px; width: ${w + l}px; height: ${h}px; background: ${bg}; clip-path: ${poly(l)}; ${o.css || ''}">${inner}</${tag}>\n` }
// text by the middle of its left (or right, or its centre) side
const txt = (x, y, size, s, o = {}) => { const a = o.align || 'l', tag = o.tag || 'div'
  const at = a === 'r' ? `right: ${(o.W || W) - x}px; text-align: right` : a === 'c' ? `left: ${x - 600}px; width: 1200px; text-align: center` : `left: ${x}px`
  return `<${tag} style="position: absolute; ${at}; top: ${Math.round(y - size * .65)}px; margin: 0; font-size: ${size}px; line-height: 1.3; font-weight: ${o.weight || 400}; color: ${o.c || C.white}; white-space: nowrap; font-variant-numeric: tabular-nums; ${o.css || ''}">${s}</${tag}>\n` }
const P = { 'arrow-left': '<path d="m12 19-7-7 7-7"></path><path d="M19 12H5"></path>', check: '<path d="M20 6 9 17l-5-5"></path>', x: '<path d="M18 6 6 18"></path><path d="m6 6 12 12"></path>', minus: '<path d="M5 12h14"></path>', plus: '<path d="M5 12h14"></path><path d="M12 5v14"></path>',
  crown: '<path d="M11.562 3.266a.5.5 0 0 1 .876 0L15.39 8.87a1 1 0 0 0 1.516.294L21.183 5.5a.5.5 0 0 1 .798.519l-2.834 10.246a1 1 0 0 1-.956.734H5.81a1 1 0 0 1-.957-.734L2.02 6.02a.5.5 0 0 1 .798-.519l4.276 3.664a1 1 0 0 0 1.516-.294z"></path><path d="M5 21h14"></path>',
  copy: '<rect width="14" height="14" x="8" y="8" rx="2" ry="2"></rect><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"></path>', lock: '<rect width="18" height="11" x="3" y="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path>',
  star: '<path d="M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z"></path>',
  layers: '<path d="M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83z"></path><path d="M2 12a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 12"></path><path d="M2 17a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 17"></path>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"></path><path d="M16 3.128a4 4 0 0 1 0 7.744"></path><path d="M22 21v-2a4 4 0 0 0-3-3.87"></path><circle cx="9" cy="7" r="4"></circle>',
  'refresh-cw': '<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"></path><path d="M21 3v5h-5"></path><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"></path><path d="M8 16H3v5"></path>',
  pause: '<rect x="14" y="3" width="5" height="18" rx="1"></rect><rect x="5" y="3" width="5" height="18" rx="1"></rect>' }
const svg = (n, size, c = C.white, css = '') => `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${c}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" style="display: block; flex: none; ${css}">${P[n]}</svg>`
const icon = (x, y, size, n, c) => svg(n, size, c, `position: absolute; left: ${x}px; top: ${y - size / 2}px;`) + '\n'
// a slanted button or plate with a centred label
const mid = 'display: flex; align-items: center; justify-content: center; gap: 14px; text-decoration: none; white-space: nowrap;'
const action = (x, y, w, label, o = {}) => bar(x, y, w, o.h || 76, o.bg || C.faint, `${o.icon ? svg(o.icon, 34, o.fg || C.white) : ''}<span style="font-size: ${o.size || 34}px; color: ${o.fg || C.white}">${label}</span>`, { href: o.href, css: mid + (o.css || '') })
const plate = (x, y, w, h, bg, label, size, fg = C.white) => bar(x, y, w, h, bg, `<span style="font-size: ${size}px; color: ${fg}">${label}</span>`, { css: mid })
const cover = (x, y, w, h, k, alt, o = {}) => bar(x, y, w, h, C.dark, `<img src="${src(k)}" alt="${alt}" style="display: block; width: 100%; height: 100%; object-fit: cover; ${o.css || ''}">`, {})
const avatar = (x, y, s, k, name) => `<img src="${src(k)}" alt="${name}'s avatar" style="position: absolute; left: ${x}px; top: ${y - s / 2}px; width: ${s}px; height: ${s}px; object-fit: cover">\n`
const back = (href) => (!href ? icon(46, 66, 60, 'arrow-left') : `<a href="${href}" aria-label="Back" style="position: absolute; left: 24px; top: 14px; width: 104px; height: 104px; display: flex; align-items: center; justify-content: center">${svg('arrow-left', 60)}</a>\n`) + bar(188, 10, 10, 104, 'rgba(255,255,255,.2)')
const title = (s, x = 222) => txt(x, 66, 56, s, { tag: 'h1' })
// kit.header: an icon on a white plate, a name and a line to the end
const header = (x, y, w, ic, label, note) => plate(x + 15, y, 84, 56, C.white, svg(ic, 36, '#000'), 1) + `<div style="position: absolute; left: ${x + 124}px; top: ${y}px; width: ${w - 124}px; height: 56px; display: flex; align-items: center; gap: 24px"><h2 style="margin: 0; font-size: 44px; font-weight: 400; color: #fff; white-space: nowrap">${label}</h2><div style="flex: 1; height: 3px; background: rgba(255,255,255,.25)"></div>${note ? `<span style="font-size: 28px; color: ${C.dim}; white-space: nowrap">${note}</span>` : ''}</div>\n`
// the chapter screen, faint under the panel's shade
const under = [[250, 420], [760, 330], [1180, 300], [1560, 520]].map(([x, w]) => bar(x, 0, w, H, 'rgba(255,255,255,.028)')).join('')

const page = (name, title, body, script, o = {}) => fs.writeFileSync(`design/project/${name}.dc.html`, `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${title}</title>
<script src="./support.js"></script>
</head>
<body>
<x-dc>
<helmet>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Saira:wght@300;400;500;600&display=swap">
<style>
body{margin:0;background:#000}
a{color:#fff}a:hover{color:#fff}
</style>
</helmet>
<div style="position: relative; width: ${W}px; height: ${H}px; overflow: hidden; background: ${o.bg || '#060607'}; color: #fff; font-family: ${FONT}">
${body}</div>
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{"$preview":{"width":${W},"height":${H}}}'>
${script || `class Component extends DCLogic {
renderVals() { return {}; }
}`}
</script>
</body>
</html>
`)

const SONGS = { glass: ['Glass Meridian', 'Ayane Holt', 'IN', '15.8'], lantern: ['Paper Lanterns', 'mizuki.k', 'IN', '15.4'], redshift: ['Red Shift Parade', 'Orbit Drive', 'AT', '16.6'], tidal: ['Tidal Archive', 'Nocturne Lab', 'IN', '16.1'], violet: ['Violet Engine', 'KORA-9', 'AT', '16.9'], marble: ['Marble Garden', 'Ines Vale', 'IN', '15.1'], orbit: ['Low Orbit', 'Hatsuyuki', 'IN', '16.4'] }

// 1. the open matches ----------------------------------------------------------------------------------------------
{ const rows = [['Kaito_Mochi', '0814', 'av2', '15.0 – 16.9', 3, 1, 0], ['hexa', '5560', 'av5', '16.0 – 16.9', 5, 1, 0], ['saturn', '3302', 'av4', '13.5 – 14.9', 3, 1, 1], ['Pomme', '1127', 'av6', '17.0 – 17.5', 3, 2, 0], ['Noctis', '9021', 'av3', '15.5 – 16.4', 5, 2, 0]]
  let s = under + back() + title('1v1') + action(1118, 28, 300, 'Enter a code') + action(1434, 28, 400, 'Create a match', { href: 'Create.dc.html' })
  s += txt(560, 176, 26, 'Host', { c: C.dim }) + txt(1096, 176, 26, 'Constant', { c: C.dim }) + txt(1386, 176, 26, 'Songs', { c: C.dim }) + txt(1636, 176, 26, 'Players', { c: C.dim, align: 'r' })
  rows.forEach(([n, num, av, range, songs, seats, locked], i) => { const y = 206 + i * 112, k = -i * 112 * S, full = seats === 2, ink = full ? C.dim : C.white
    s += bar(430 + k, y, 1260, 96, C.faint, '', full ? {} : { href: 'Waiting.dc.html', label: `Join ${n}` }) + `<div style="position: absolute; left: 0; top: 0; pointer-events: none">` + avatar(452 + k, y + 48, 60, av, n) + txt(534 + k, y + 48, 40, `${n} <span style="font-size: 28px; color: ${C.dim}">#${num}</span>`, { c: ink })
      + (locked ? icon(842 + k, y + 48, 34, 'lock', C.dim) : '') + txt(1070 + k, y + 48, 36, range, { c: ink }) + txt(1386 + k, y + 48, 36, songs, { c: ink }) + `</div>` + `<div style="position: absolute; left: 0; top: 0; width: ${W}px; pointer-events: none">` + txt(1636 + k, y + 48, 32, full ? 'Playing' : '1/2', { c: ink, align: 'r' }) + `</div>` })
  s += txt(120, 984, 28, 'Joining a match means you agree to its constant range.', { c: C.dim })
  page('Main', '1v1 matches', s) }

// 2. a new match ---------------------------------------------------------------------------------------------------
{ const counts = [4, 9, 14, 22, 30, 41, 48, 52, 58, 61, 66, 74, 83, 92, 71, 46, 15]
  let s = under + back('Main.dc.html') + title('New match') + header(80, 150, 1760, 'star', 'Constant range', '117 of your charts fit, a match needs 5')
  counts.forEach((n, i) => { const h = 40 + n * 2, on = i === 14 || i === 15, x = 150 + i * 64, y = 470 - h
    s += bar(x + lean(h), y, 50, h, on ? C.white : 'rgba(255,255,255,.14)') + txt(x + 22, 498, 26, i + 1, { align: 'c', c: on ? C.white : C.dim }) })
  const step = (y, label, v) => txt(1330, y + 38, 30, label, { c: C.dim }) + bar(1440, y, 90, 76, C.faint, svg('minus', 36), { css: mid }) + txt(1602, y + 38, 60, v, { align: 'c' }) + bar(1690, y, 90, 76, C.faint, svg('plus', 36), { css: mid })
  s += step(268, 'From', '15.0') + step(376, 'To', '16.9')
  const pick = (x, y, w, a, b, on) => bar(x, y, w, 132, on ? C.white : C.faint, `<span style="font-size: 38px; line-height: 1.2; color: ${on ? '#000' : '#fff'}">${a}</span><span style="font-size: 25px; line-height: 1.3; color: ${on ? 'rgba(0,0,0,.7)' : C.dim}">${b}</span>`, { css: 'display: flex; flex-direction: column; align-items: center; justify-content: center; white-space: nowrap;' })
  s += header(80, 580, 840, 'layers', 'Songs') + pick(130, 668, 390, '3 songs', 'Draw 5, pick 1, ban 1 each', 1) + pick(536, 668, 390, '5 songs', 'Draw 7, pick 2, ban 1 each', 0)
  s += header(1000, 580, 840, 'users', 'Who can join') + pick(1050, 668, 390, 'Anyone', 'Listed in 1v1', 1) + pick(1456, 668, 390, 'With the code', 'Hidden from the list', 0)
  s += txt(120, 974, 28, 'Both players play every song. The highest total accuracy wins.', { c: C.dim }) + action(1520, 936, 320, 'Create', { bg: C.green, fg: C.dark, href: 'Waiting.dc.html' })
  page('Create', 'New match', s) }

// 3. the waiting room ----------------------------------------------------------------------------------------------
{ let s = under + back('Main.dc.html') + title("Lumi's match") + txt(620, 66, 30, 'Code', { c: C.dim }) + plate(712, 38, 210, 56, C.faint, 'K7Q2MX', 34) + icon(944, 66, 36, 'copy', C.dim) + action(1574, 28, 260, 'Invite')
  const card = (x, k, n, num, rks, own, ready) => { const y = 160, h = 420
    return bar(x, y, 800, h, own ? C.own : C.faint) + cover(x, y, 320, h, k, `${n}'s avatar`) + (own ? icon(x + 312, y + 78, 52, 'crown', C.gold) : '')
      + txt(x + 298, y + 158, 60, n) + txt(x + 280, y + 226, 34, `#${num}`, { c: C.dim }) + txt(x + 262, y + 292, 34, `RKS ${rks}`, { c: C.dim }) + icon(x + 244, y + 362, 44, 'check', ready ? C.green : 'rgba(255,255,255,.2)') + txt(x + 302, y + 362, 34, ready ? 'Ready' : 'Not ready', { c: ready ? C.green : C.dim }) }
  s += card(195, 'av1', 'Lumi', '2418', '15.87', 1, 0) + card(1035, 'av2', 'Kaito_Mochi', '0814', '15.92', 0, 1) + plate(925, 328, 100, 84, C.white, 'VS', 44, '#000')
  const stat = (v, l) => `<div style="display: flex; flex-direction: column; align-items: center; color: #000"><span style="font-size: 44px; line-height: 1.1">${v}</span><span style="font-size: 24px; line-height: 1.2">${l}</span></div>`
  s += bar(170, 640, 1660, 108, 'rgba(255,255,255,.1)') + bar(170, 640, 850, 108, C.white, stat('15.0 – 16.9', 'Constant') + stat('3', 'Songs') + stat('96', 'Charts you both have'), { css: 'display: flex; align-items: center; justify-content: space-evenly;' }) + txt(1064, 694, 30, 'Modifiers off, mirror allowed, no restart')
  s += txt(100, 954, 32, 'Kaito_Mochi is ready.') + txt(100, 1000, 28, 'When you both are, a coin flip decides who picks first.', { c: C.dim }) + action(1520, 936, 320, 'Ready', { bg: C.green, fg: C.dark, href: 'PickBan.dc.html' })
  page('Waiting', 'Waiting room', s) }

// 4. picks and bans, playable --------------------------------------------------------------------------------------
const pickBan = (file, heading, keys, TURNS, CW, next, GAPX = 24) => { const CH = 590, L = lean(CH), X = 60, Y = 156, STEP = CW + GAPX, wide = CW > 280
  const cards = keys.map((k) => [k, SONGS[k]]).map(([k, [name, by, level, c]], i) => ({ k, name, by, level: `${level} ${c}`, tint: C[level], left: `${X + i * STEP}px`, src: src(k) }))
  let s = under + `<div style="position: absolute; left: 0; top: 0; width: ${W}px; height: 12px; background: rgba(255,255,255,.12)"><div style="width: {{ bar }}; height: 12px; background: {{ barColour }}"></div></div>\n` + back('Waiting.dc.html') + title('Pick and ban')
  s += `<div style="position: absolute; left: 640px; top: 34px; width: 1216px; height: 64px; display: flex; gap: 6px"><sc-for list="{{ steps }}" as="t" hint-placeholder-count="5"><div style="flex: 1; height: 64px; display: flex; align-items: center; justify-content: center; gap: 12px; clip-path: ${poly(lean(64))}; background: {{ t.bg }}; color: {{ t.fg }}; font-size: 28px; white-space: nowrap"><sc-if value="{{ t.face }}" hint-placeholder-val="{{ true }}"><img src="{{ t.face }}" alt="{{ t.name }}" style="width: 40px; height: 40px; opacity: {{ t.ink }}"></sc-if>{{ t.label }}</div></sc-for></div>\n`
  s += `<sc-for list="{{ cards }}" as="c" hint-placeholder-count="5">
<button onClick="{{ c.tap }}" aria-label="{{ c.aria }}" style="position: absolute; left: {{ c.left }}; top: ${Y}px; width: ${CW + L}px; height: ${CH}px; padding: 0; border: 0; background: {{ c.edge }}; clip-path: ${poly(L)}; cursor: pointer; font-family: inherit; color: #fff; text-align: left">
<span style="position: absolute; left: 9px; right: 9px; top: 7px; bottom: 7px; display: block; clip-path: ${poly(lean(CH - 14))}; background: #05212b">
<img src="{{ c.src }}" alt="" style="position: absolute; left: 0; top: 0; width: 100%; height: 100%; object-fit: cover; filter: {{ c.filter }}">
<span style="position: absolute; left: 0; right: 0; bottom: 0; height: 300px; background: linear-gradient(transparent, rgba(0,0,0,.88))"></span>
<span style="position: absolute; left: 34px; bottom: 24px; width: ${CW - 44}px; display: flex; flex-direction: column; align-items: flex-start; opacity: {{ c.ink }}">
<span style="margin: 0 0 8px 26px; padding: 0 22px 0 26px; height: 46px; display: flex; align-items: center; font-size: 27px; background: {{ c.tint }}; clip-path: ${poly(12)}">{{ c.level }}</span>
<span style="padding-left: 12px; font-size: ${wide ? 34 : 30}px; line-height: 1.2">{{ c.name }}</span>
<span style="font-size: 25px; line-height: 1.4; color: rgba(255,255,255,.8)">{{ c.by }}</span></span>
<sc-if value="{{ c.banned }}" hint-placeholder-val="{{ false }}"><span style="position: absolute; left: 0; right: 0; top: 190px; display: flex; justify-content: center">${svg('x', 150, C.red)}</span></sc-if>
</span>
<sc-if value="{{ c.tag }}" hint-placeholder-val="{{ false }}"><span style="position: absolute; left: ${L - 26}px; right: 0; top: 0; height: 60px; display: flex; align-items: center; justify-content: center; gap: 12px; font-size: 28px; background: {{ c.tagBg }}; color: {{ c.tagFg }}; clip-path: polygon(26px 0, 100% 0, calc(100% - 16px) 100%, 10px 100%)"><sc-if value="{{ c.face }}" hint-placeholder-val="{{ false }}"><img src="{{ c.face }}" alt="{{ c.who }}" style="width: 42px; height: 42px"></sc-if>{{ c.tag }}</span></sc-if>
</button></sc-for>\n`
  const seat = (y, k, n, num, l, hot) => `<div style="position: absolute; left: ${96}px; top: ${y}px; width: 640px; height: 72px; display: flex; align-items: center; gap: 16px; padding: 0 44px 0 40px; box-sizing: border-box; clip-path: ${poly(lean(72))}; background: {{ ${hot}Bg }}"><span style="font-size: 32px; width: 26px; color: ${C.gold}">${l}</span><img src="${src(k)}" alt="${n}'s avatar" style="width: 52px; height: 52px; flex: none"><span style="font-size: 34px; flex: 1; white-space: nowrap">${n} <span style="font-size: 25px; color: ${C.dim}">#${num}</span></span><span style="font-size: 28px; color: {{ ${hot}Ink }}; white-space: nowrap">{{ ${hot}Says }}</span></div>\n`
  s += seat(850, 'av1', 'Lumi', '2418', 'A', 'a') + seat(932, 'av2', 'Kaito_Mochi', '0814', 'B', 'b')
  s += `<div style="position: absolute; left: 790px; top: 846px; width: 640px"><div style="font-size: 44px; line-height: 1.3; white-space: nowrap">{{ prompt }}</div><div style="font-size: 28px; line-height: 1.4; color: ${C.dim}; white-space: nowrap">{{ hint }}</div></div>\n`
  s += `<sc-if value="{{ timing }}" hint-placeholder-val="{{ true }}"><div style="position: absolute; right: 90px; top: 800px; width: 320px; text-align: center; font-size: 84px; line-height: 1.1; font-variant-numeric: tabular-nums; color: {{ clockInk }}">{{ left }}</div></sc-if>\n`
  s += `<sc-if value="{{ acting }}" hint-placeholder-val="{{ true }}"><button onClick="{{ confirm }}" style="position: absolute; left: 1510px; top: 926px; width: 330px; height: 88px; border: 0; padding: 0; font-family: inherit; font-size: 36px; clip-path: ${poly(lean(88))}; background: {{ goBg }}; color: {{ goFg }}; cursor: pointer">{{ go }}</button></sc-if>\n`
  s += `<sc-if value="{{ done }}" hint-placeholder-val="{{ false }}"><a href="${next}" style="position: absolute; left: 1510px; top: 926px; width: 330px; height: 88px; font-size: 36px; clip-path: ${poly(lean(88))}; background: ${C.green}; color: ${C.dark}; ${mid}">Continue</a></sc-if>\n`
  const script = `const TURNS = ${JSON.stringify(TURNS)};
const FACES = { a: '${src('av1')}', b: '${src('av2')}' }, WORDS = { pick: 'Pick', ban: 'Ban', end: 'Decider' };
const CARDS = ${JSON.stringify(cards)};
const NAMES = { a: 'Lumi', b: 'Kaito_Mochi' };
const SECONDS = 30;
class Component extends DCLogic {
constructor(props) { super(props); this.state = { turn: 0, fate: {}, chosen: null, left: 24 }; }
componentDidMount() {
this.still = window.matchMedia('(prefers-reduced-motion: reduce)');
this.timer = setInterval(() => this.tick(), 1000);
}
componentWillUnmount() { clearInterval(this.timer); }
free() { return CARDS.filter((c) => !this.state.fate[c.k]).map((c) => c.k); }
play(k) {
const t = TURNS[this.state.turn], fate = { ...this.state.fate, [k]: { act: t.act, who: t.who } }, turn = this.state.turn + 1;
if (turn === TURNS.length - 1) CARDS.forEach((c) => { if (!fate[c.k]) fate[c.k] = { act: 'decider' }; });
this.setState({ fate, turn, chosen: null, left: SECONDS });
}
tick() {
const { turn, left } = this.state, t = TURNS[turn];
if (t.act === 'end') return;
const free = this.free(), any = free[Math.floor(Math.random() * free.length)];
if (t.who === 'b') return left <= SECONDS - 2 ? this.play(any) : this.setState({ left: left - 1 });
if (this.still.matches) return;
if (left <= 0) return this.play(any);
this.setState({ left: left - 1 });
}
renderVals() {
const { turn, fate, chosen, left } = this.state, t = TURNS[turn], mine = t.who === 'a', ban = t.act === 'ban', done = t.act === 'end';
const says = (who) => done ? 'Ready' : t.who === who ? (ban ? 'Banning' : 'Picking') : 'Waiting';
return {
steps: TURNS.map((s, i) => ({ label: WORDS[s.act], face: FACES[s.who] || '', name: NAMES[s.who] || '', ink: i <= turn ? 1 : .55, bg: i === turn ? '#fff' : 'rgba(255,255,255,.08)', fg: i === turn ? '#000' : i < turn ? 'rgba(255,255,255,.9)' : 'rgba(255,255,255,.6)' })),
cards: CARDS.map((c) => {
const f = fate[c.k], banned = !!f && f.act === 'ban', on = chosen === c.k;
return { ...c, banned, ink: banned ? .45 : 1, filter: banned ? 'grayscale(1) brightness(.35)' : 'none',
edge: on ? (ban ? '${C.danger}' : '#fff') : f && f.act === 'decider' ? '${C.gold}' : f && f.act === 'pick' ? 'rgba(255,255,255,.75)' : 'rgba(255,255,255,.1)',
tag: !f ? '' : WORDS[f.act] || 'Decider', face: f && FACES[f.who] || '', who: f && NAMES[f.who] || '',
tagBg: !f ? '#fff' : f.act === 'decider' ? '${C.gold}' : f.act === 'pick' ? '#fff' : '#2a2a2e', tagFg: f && f.act === 'ban' ? '${C.red}' : '#000',
aria: c.name + ' ' + c.level, tap: () => { if (mine && !done && !f) this.setState({ chosen: c.k }); } };
}),
bar: done ? '100%' : (left / SECONDS * 100) + '%', barColour: left <= 5 ? '${C.red}' : 'rgba(255,255,255,.62)', left, timing: !done, clockInk: left <= 5 ? '${C.red}' : '#fff',
aBg: mine ? 'rgba(255,255,255,.18)' : 'rgba(255,255,255,.08)', bBg: t.who === 'b' ? 'rgba(255,255,255,.18)' : 'rgba(255,255,255,.08)',
aInk: mine ? '#fff' : 'rgba(255,255,255,.6)', bInk: t.who === 'b' ? '#fff' : 'rgba(255,255,255,.6)', aSays: says('a'), bSays: says('b'),
prompt: done ? 'The songs are set' : mine ? (ban ? 'Ban one chart' : 'Pick one chart') : ban ? 'Kaito_Mochi is banning' : 'Kaito_Mochi is picking',
hint: done ? 'Picks are played in order, the decider last.' : mine ? (ban ? 'Picked charts are safe. At 0 one is banned at random.' : turn ? "It can't be banned. At 0 one is picked at random." : "You won the coin flip. Your pick can't be banned.") : 'Your turn comes after.',
acting: mine && !done, done, go: ban ? 'Ban' : 'Pick', goBg: !chosen ? 'rgba(255,255,255,.1)' : ban ? '${C.danger}' : '${C.green}', goFg: !chosen ? 'rgba(255,255,255,.6)' : ban ? '#fff' : '${C.dark}',
confirm: () => { if (chosen) this.play(chosen); } };
}
}`
  page(file, heading, s, script) }
const A = (act) => ({ who: 'a', act }), Z = (act) => ({ who: 'b', act }), END = { act: 'end' }
pickBan('PickBan', 'Pick and ban', ['glass', 'lantern', 'redshift', 'tidal', 'violet'], [A('pick'), Z('pick'), Z('ban'), A('ban'), END], 308, 'Between.dc.html')
pickBan('PickBan5', 'Pick and ban, 5 songs', ['glass', 'lantern', 'redshift', 'marble', 'tidal', 'orbit', 'violet'], [A('pick'), Z('pick'), Z('pick'), A('pick'), Z('ban'), A('ban'), END], 216, 'Between.dc.html', 22)

// 5. between two songs ---------------------------------------------------------------------------------------------
const PLAYED = [['lantern', 'av1', '99.10', '99.62'], ['tidal', 'av2', '99.54', '98.85'], ['redshift', '', '99.12', '99.20']]
const songRow = (x, y, w, [k, who, a, b], o) => { const h = 138, [n, , lv, c] = SONGS[k], won = parseFloat(a) > parseFloat(b), art = o.art || 230
  let s = bar(x, y, w, h, o.next ? C.own : o.bg || C.faint) + cover(x, y, art, h, k, n) + txt(x + art + 6, y + 46, 36, n) + plate(x + art + 4, y + 80, 108, 40, C[lv], `${lv} ${c}`, 25)
    + (who ? avatar(x + art + 122, y + 100, 38, who, who === 'av1' ? 'Lumi' : 'Kaito_Mochi') + txt(x + art + 170, y + 100, 26, 'Pick', { c: C.dim }) : txt(x + art + 122, y + 100, 26, 'Decider', { c: C.gold }))
  if (o.next) return s + txt(x + w - 60, y + h / 2, 32, 'Up next', { align: 'r' })
  const q = o.acc || 38; return s + txt(x + w - 220, y + h / 2, q, `${a}%`, { align: 'r', c: won ? C.white : C.dim }) + txt(x + w - 50, y + h / 2, q, `${b}%`, { align: 'r', c: won ? C.dim : C.white }) }
const heads = (x, y) => avatar(x - 220 - 96, y, 48, 'av1', 'Lumi') + avatar(x - 50 - 96, y, 48, 'av2', 'Kaito_Mochi')
{ let s = under + back() + title('Song 3 of 3') + heads(1100, 176)
  PLAYED.forEach((p, i) => { s += songRow(110 - i * 0, 216 + i * 156, 980, p, { next: i === 2 }) })
  s += bar(110, 700, 980, 108, 'rgba(255,255,255,.1)') + bar(110, 700, 470, 108, C.white) + txt(128, 754, 34, 'Lumi', { c: '#000' }) + txt(526, 754, 52, '198.64%', { c: '#000', align: 'r' }) + txt(612, 754, 34, 'Kaito_Mochi', { c: C.dim }) + txt(1040, 754, 52, '198.47%', { align: 'r' })
  s += txt(80, 860, 30, 'You lead by 0.17% before the last song.', { c: C.dim })
  s += `<img src="${src('redshift')}" alt="Red Shift Parade" style="position: absolute; left: 1180px; top: 150px; width: 660px; height: 348px; object-fit: cover">\n` + txt(1180, 546, 44, 'Red Shift Parade') + txt(1180, 596, 28, 'Orbit Drive', { c: C.dim }) + plate(1195, 630, 170, 56, C.AT, 'AT 16.6', 30) + txt(1400, 658, 28, 'Your best 98.74%', { c: C.dim })
  s += txt(1490, 954, 30, 'Kaito_Mochi is ready', { align: 'r' }) + txt(1482, 996, 28, 'Starts by itself in 0:42', { align: 'r', c: C.dim }) + action(1520, 936, 320, 'Ready', { bg: C.green, fg: C.dark, href: 'InSong.dc.html' })
  page('Between', 'Between two songs', s) }

// 6. in the song ---------------------------------------------------------------------------------------------------
{ let s = `<a href="Result.dc.html" aria-label="Finish the song" style="position: absolute; left: 0; top: 0; width: ${W}px; height: ${H}px"><img src="${src('bggame')}" alt="" style="width: 100%; height: 100%; object-fit: cover"></a>\n<div style="position: absolute; left: 0; top: 0; width: ${W}px; height: ${H}px; pointer-events: none">`
  s += `<div style="position: absolute; left: 0; top: 0; width: 1362px; height: 12px; background: rgba(255,255,255,.6)"></div><div style="position: absolute; left: 1360px; top: 0; width: 4px; height: 12px; background: #fff"></div>`
  const hold = (x) => `<div style="position: absolute; left: ${x}px; top: 180px; width: 236px; height: 318px; box-sizing: border-box; border: 5px solid #fff; border-top: 0; background: linear-gradient(rgba(180,225,245,.45), rgba(170,230,250,.95))"></div>`, tap = (x, y) => `<div style="position: absolute; left: ${x}px; top: ${y}px; width: 236px; height: 26px; box-sizing: border-box; border: 6px solid #fff; border-left-width: 18px; border-right-width: 18px; background: #5cbcf5"></div>`
  s += hold(520) + hold(1168) + tap(300, 762) + tap(950, 762) + `<div style="position: absolute; left: 1520px; top: 850px; width: 72px; height: 72px; transform: rotate(45deg); background: #eceff0; border: 4px solid #12201f; box-sizing: border-box"></div><div style="position: absolute; left: 0; top: 968px; width: ${W}px; height: 6px; background: #fff"></div>`
  s += icon(44, 66, 44, 'pause', 'rgba(255,255,255,.35)') + txt(960, 58, 84, '612', { align: 'c' }) + txt(960, 118, 30, 'COMBO', { align: 'c' }) + txt(1872, 62, 62, '0688214', { align: 'r', weight: 300 }) + txt(1872, 124, 32, 'V 99.31%', { align: 'r' })
  s += txt(36, 380, 28, '1&nbsp; 99.31%&nbsp; 0688214&nbsp; Lumi') + txt(36, 424, 28, '2&nbsp; 99.08%&nbsp; 0684903&nbsp; Kaito_Mochi', { c: C.dim }) + txt(36, 474, 28, `Total&nbsp; <span style="color: ${C.green}">+0.40%</span>`)
  s += txt(52, 1026, 44, 'Red Shift Parade') + txt(1870, 1026, 44, 'AT&nbsp; Lv.16', { align: 'r' }) + `</div>`
  page('InSong', 'In the song', s) }

// 7. the result ----------------------------------------------------------------------------------------------------
{ let s = `<img src="${src('bgresult')}" alt="" style="position: absolute; left: 0; top: 0; width: 100%; height: 100%; object-fit: cover">\n`
  s += cover(136, 110, 290, 300, 'av1', "Lumi's avatar") + icon(490, 160, 60, 'crown', C.gold) + txt(470, 246, 84, 'Lumi', { tag: 'h1', weight: 500 }) + txt(452, 336, 44, 'wins by 0.09%')
  s += bar(108, 480, 760, 120, C.white) + avatar(126, 540, 76, 'av1', 'Lumi') + txt(224, 540, 42, 'Lumi', { c: '#000' }) + txt(820, 540, 68, '297.76%', { c: '#000', align: 'r' })
  s += bar(74, 612, 760, 120, 'rgba(0,0,0,.45)') + avatar(92, 672, 76, 'av2', 'Kaito_Mochi') + txt(190, 672, 42, 'Kaito_Mochi') + txt(786, 672, 68, '297.67%', { align: 'r', c: 'rgba(255,255,255,.85)' })
  s += heads(1850, 190); PLAYED.forEach((p, i) => { s += songRow(1010 - i * 42, 230 + i * 158, 840, p, { bg: 'rgba(0,0,0,.45)', art: 180, acc: 36 }) })
  const big = (x, w, n, label, href, bg = '#fff', fg = '#000') => bar(x, 870, w, 144, bg, svg(n, 60, fg) + `<span style="font-size: 26px; line-height: 1; color: ${fg}">${label}</span>`, { href, css: 'display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 12px; text-decoration: none;' })
  s += txt(80, 942, 30, '3 songs, constant 15.0 – 16.9', { c: 'rgba(255,255,255,.8)' }) + big(1330, 270, 'refresh-cw', 'Rematch', 'Waiting.dc.html') + big(1610, 360, 'arrow-left', 'Back to 1v1', 'Main.dc.html')
  page('Result', 'Match result', s) }

// 8. the opponent left a song --------------------------------------------------------------------------------------
{ let s = under + title('Song 3 of 3') + back() + PLAYED.map((p, i) => songRow(110, 216 + i * 156, 980, p, { next: i === 2 })).join('') + `<div style="position: absolute; left: 0; top: 0; width: ${W}px; height: ${H}px; background: rgba(0,0,0,.75)"></div>\n`
  s += bar(500, 290, 1080, 470, 'rgba(38,40,46,.98)') + txt(520, 372, 56, 'Kaito_Mochi left the song', { tag: 'h2' }) + txt(500, 460, 34, 'They stopped 72% into Red Shift Parade.') + txt(500, 508, 34, 'Play it again together, or count it as 0% for them?') + txt(500, 580, 28, 'It is played again if you choose nothing in 0:27.', { c: C.dim })
  s += `<a href="Result.dc.html" style="position: absolute; left: 850px; top: 660px; width: 260px; height: 72px; ${mid} font-size: 38px; color: ${C.danger}; filter: brightness(1.25)">Count 0%</a><a href="InSong.dc.html" style="position: absolute; left: 1130px; top: 660px; width: 260px; height: 72px; ${mid} font-size: 38px; color: #fff">Play again</a>\n`
  page('Left', 'The opponent left', s) }

const at = (c, r) => ({ x: c * 2000, y: r * 1500, w: W, h: H })
const boards = { Main: [0, 0, 'Danh sách phòng 1v1'], Create: [1, 0, 'Tạo phòng: chọn khoảng constant'], Waiting: [2, 0, 'Phòng chờ'], PickBan: [0, 1, 'Chọn–cấm, trận 3 bài (bấm Play để thử)'], PickBan5: [1, 1, 'Chọn–cấm, trận 5 bài (bấm Play để thử)'], Between: [2, 1, 'Giữa hai bài'], InSong: [3, 1, 'Trong bài'], Result: [0, 2, 'Kết quả cuối cùng'], Left: [1, 2, 'Khi đối thủ thoát giữa bài'] }
fs.writeFileSync('design/project/canvas.json', JSON.stringify({ v: 3, createdOnFiles: { v: 1, at: new Date().toISOString().replace(/\.\d+Z/, 'Z') }, title: 'Mod 1v1 Phigros++: bản xem trước giao diện', launch: { view: 'canvas' }, pages: [],
  boards: Object.fromEntries(Object.entries(boards).map(([k, [c, r, title]]) => [`${k}.dc.html`, { ...at(c, r), title, is_interactive: true }])), order: Object.keys(boards).map((k) => `${k}.dc.html`),
  notes: { t1: { x: 0, y: -260, text: '1. Vào phòng', kind: 'title1', maxW: 1900 }, t2: { x: 0, y: 1240, text: '2. Trận đấu', kind: 'title1', maxW: 1900 }, t3: { x: 0, y: 2740, text: '3. Kết quả', kind: 'title1', maxW: 1900 }, s1: { x: 4000, y: 3000, w: 700, text: 'Tên bài, constant, người chơi, ảnh bìa và số liệu đều là mẫu. Trong mod thật, mod lấy ảnh bìa, avatar và tên từ chính game.', fill: 'gray' } }, designSystems: [] }, null, 1))
