// Shared helpers for The Classes virtual labs: a scatter/line plot and shuffled MCQs.
const Lab = {
  // pts: [[x,y],...]; o: {xmin,xmax,ymin,ymax,xl,yl,line:[[x,y],[x,y]],fn:x=>y}
  plot(svg, pts, o) {
    const W = 360, H = 240, L = 46, R = 12, T = 12, B = 38;
    const X = x => L + (x - o.xmin) / (o.xmax - o.xmin) * (W - L - R);
    const Y = y => H - B - (y - o.ymin) / (o.ymax - o.ymin) * (H - T - B);
    const tick = (a, b, n) => [...Array(n + 1)].map((_, i) => a + (b - a) * i / n);
    const f = v => +v.toFixed(3);
    let s = `<rect x='${L}' y='${T}' width='${W - L - R}' height='${H - T - B}' fill='#fff' stroke='#cbd5e1'/>`;
    for (const x of tick(o.xmin, o.xmax, 5)) s += `<path d='M${X(x)} ${T}V${H - B}' stroke='#eef2f7'/><text x='${X(x)}' y='${H - B + 14}' font-size='10' text-anchor='middle'>${f(x)}</text>`;
    for (const y of tick(o.ymin, o.ymax, 4)) s += `<path d='M${L} ${Y(y)}H${W - R}' stroke='#eef2f7'/><text x='${L - 4}' y='${Y(y) + 3}' font-size='10' text-anchor='end'>${f(y)}</text>`;
    if (o.ymin < 0 && o.ymax > 0) s += `<path d='M${L} ${Y(0)}H${W - R}' stroke='#64748b'/>`;
    s += `<text x='${(W + L - R) / 2}' y='${H - 6}' font-size='11' text-anchor='middle'>${o.xl}</text><text x='12' y='${(H - B + T) / 2}' font-size='11' text-anchor='middle' transform='rotate(-90 12 ${(H - B + T) / 2})'>${o.yl}</text>`;
    if (o.fn) { let d = ''; for (let i = 0; i <= 120; i++) { const x = o.xmin + (o.xmax - o.xmin) * i / 120, y = o.fn(x); if (y >= o.ymin - 1e3 && y <= o.ymax + 1e3) d += (d ? 'L' : 'M') + X(x).toFixed(1) + ' ' + Math.max(T - 40, Math.min(H + 40, Y(y))).toFixed(1); } s += `<path d='${d}' fill='none' stroke='#0f8b8d' stroke-width='2.5'/>`; }
    if (o.line) s += `<path d='M${X(o.line[0][0])} ${Y(o.line[0][1])}L${X(o.line[1][0])} ${Y(o.line[1][1])}' stroke='#f59e0b' stroke-width='2' stroke-dasharray='5 4'/>`;
    for (const [x, y] of pts) s += `<circle cx='${X(x)}' cy='${Y(y)}' r='4.5' fill='#14213d'/>`;
    if (o.marks) for (const [x, y, c] of o.marks) s += `<circle cx='${X(x)}' cy='${Y(y)}' r='5' fill='${c || '#dc2626'}'/>`;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.innerHTML = `<defs><clipPath id='pc'><rect x='${L}' y='${T}' width='${W - L - R}' height='${H - T - B}'/></clipPath></defs><g>${s}</g>`;
    svg.querySelectorAll('path[stroke-width="2.5"]').forEach(p => p.setAttribute('clip-path', 'url(#pc)'));
  },
  // items: [{q, o:[correct, ...wrong], w: why}]
  mcq(box, items) {
    items.forEach((it, i) => {
      const d = document.createElement('div'); d.className = 'card mcq'; d.innerHTML = `<b>${it.n || 'Q' + (i + 1) + '.'}</b> ${it.q}`;
      const fb = document.createElement('p'); fb.setAttribute('aria-live', 'polite');
      it.o.map((_, k) => [Math.random(), k]).sort((a, b) => a[0] - b[0]).map(p => p[1]).forEach(k => {
        const b = document.createElement('button'); b.innerHTML = it.o[k];
        b.onclick = () => { b.className = k ? 'no' : 'ok'; fb.innerHTML = k ? '💡 Hint: ' + (it.h || 'upar Concept wala hissa dobara parhein.') : '✅ Sahi! ' + it.w; };
        d.appendChild(b);
      });
      d.appendChild(fb); box.appendChild(d);
    });
  },
  // solved questions: hint first, then steps one by one. items: [{q, h, s:[...]}]
  solved(box, items) {
    items.forEach((it, i) => {
      const d = document.createElement('div'); d.className = 'card'; d.innerHTML = `<b>Numerical ${i + 1}.</b> ${it.q}`;
      const hb = document.createElement('button'); hb.textContent = '💡 Hint dekhein'; d.appendChild(hb);
      const sb = document.createElement('button'); sb.textContent = 'Agla step dikhayein'; sb.className = 'primary'; d.appendChild(sb);
      hb.onclick = () => { const p = document.createElement('p'); p.className = 'step'; p.innerHTML = '💡 ' + it.h; d.insertBefore(p, hb); hb.remove(); };
      let k = 0; sb.onclick = () => { const p = document.createElement('p'); p.className = 'step'; p.innerHTML = it.s[k++]; d.insertBefore(p, sb); if (k === it.s.length) sb.remove(); };
      box.appendChild(d);
    });
  },
  // normal-ish noise for readings
  noise: s => (Math.random() + Math.random() + Math.random() - 1.5) * s * 1.2,
};
