(() => {
  'use strict';

  const KEY = 'trading-journal-v1';
  const PRESETS = ['XAUUSD', 'XAUEUR', 'EURUSD', 'GBPUSD', 'USDJPY', 'BTCUSD', 'US30', 'NAS100'];
  const MONTHS = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
  const DOW = ['Lun','Mar','Mié','Jue','Vie','Sáb','Dom'];

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

  /* ---------- Datos ---------- */
  function load() {
    try {
      const d = JSON.parse(localStorage.getItem(KEY));
      if (d && Array.isArray(d.trades)) return { trades: d.trades, settings: { currency: 'USD', balance: 0, ...(d.settings || {}) } };
    } catch (e) { /* datos corruptos: empezar de cero */ }
    return { trades: [], settings: { currency: 'USD', balance: 0 } };
  }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) { toast('No se pudo guardar en el navegador'); } };
  let db = load();

  const now = new Date();
  const view = { y: now.getFullYear(), m: now.getMonth() };
  let scope = 'month';
  let editingId = null;

  /* ---------- Utilidades ---------- */
  const pad = n => String(n).padStart(2, '0');
  const key = (y, m, d) => `${y}-${pad(m + 1)}-${pad(d)}`;
  const todayKey = () => { const t = new Date(); return key(t.getFullYear(), t.getMonth(), t.getDate()); };
  const monthPrefix = () => `${view.y}-${pad(view.m + 1)}`;
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

  const moneyFmt = () => new Intl.NumberFormat('es-CO', { style: 'currency', currency: db.settings.currency, signDisplay: 'exceptZero' });
  const money = n => moneyFmt().format(n);
  const num2 = new Intl.NumberFormat('es-CO', { minimumFractionDigits: 2, maximumFractionDigits: 2, signDisplay: 'exceptZero' });
  const cls = n => n > 0 ? 'pos' : n < 0 ? 'neg' : '';
  const sum = a => a.reduce((s, t) => s + t.profit, 0);
  const sortAsc = (a, b) => (a.date + (a.time || '')).localeCompare(b.date + (b.time || '')) || a.id.localeCompare(b.id);

  let toastT;
  function toast(msg) {
    const el = $('#toast');
    el.textContent = msg; el.classList.add('show');
    clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('show'), 2200);
  }

  /* ---------- Estadísticas ---------- */
  function stats(list) {
    const wins = list.filter(t => t.profit > 0), losses = list.filter(t => t.profit < 0);
    const grossWin = sum(wins), grossLoss = Math.abs(sum(losses));
    const net = sum(list);

    const days = {};
    list.forEach(t => { days[t.date] = (days[t.date] || 0) + t.profit; });
    const dayVals = Object.entries(days);
    const bestDay = dayVals.sort((a, b) => b[1] - a[1])[0];
    const worstDay = dayVals.sort((a, b) => a[1] - b[1])[0];

    let eq = 0, peak = 0, dd = 0;
    [...list].sort(sortAsc).forEach(t => { eq += t.profit; peak = Math.max(peak, eq); dd = Math.max(dd, peak - eq); });

    return {
      net, count: list.length, wins: wins.length, losses: losses.length,
      winRate: list.length ? wins.length / list.length : 0,
      pf: grossLoss ? grossWin / grossLoss : (grossWin ? Infinity : 0),
      avgWin: wins.length ? grossWin / wins.length : 0,
      avgLoss: losses.length ? -grossLoss / losses.length : 0,
      expectancy: list.length ? net / list.length : 0,
      bestDay, worstDay, dd
    };
  }

  const scoped = () => scope === 'month' ? db.trades.filter(t => t.date.startsWith(monthPrefix())) : db.trades;

  /* ---------- Render ---------- */
  function render() {
    renderHeader(); renderKpis(); renderCalendar(); renderEquity(); renderSymbols(); renderTable(); renderSymbolLists();
  }

  function renderHeader() {
    $('#subtitle').textContent = scope === 'month'
      ? `Estadísticas de ${MONTHS[view.m]} ${view.y}`
      : 'Estadísticas de todas las operaciones';
    $$('.seg button').forEach(b => b.classList.toggle('on', b.dataset.scope === scope));
  }

  function renderKpis() {
    const s = stats(scoped());
    const bal = Number(db.settings.balance) || 0;
    const pct = bal ? ` · ${s.net >= 0 ? '+' : ''}${(s.net / bal * 100).toFixed(1)}%` : '';
    const dayLine = d => d ? `${d[0].slice(8)}/${d[0].slice(5, 7)}` : '';
    const card = (label, value, sub = '', c = '', hero = false) =>
      `<div class="kpi${hero ? ' hero' : ''}"><small>${label}</small><b class="${c}">${value}</b><span class="sub">${sub}</span></div>`;

    $('#kpis').innerHTML = [
      card('Resultado neto', s.count ? money(s.net) : '—', s.count ? `${s.count} operaciones${pct}` : 'Sin operaciones', cls(s.net), true),
      card('Aciertos', s.count ? `${(s.winRate * 100).toFixed(0)}%` : '—', s.count ? `${s.wins} ganadas · ${s.losses} perdidas` : ''),
      card('Factor de beneficio', s.count ? (s.pf === Infinity ? '∞' : s.pf.toFixed(2)) : '—', 'Ganado ÷ perdido'),
      card('Ganancia media', s.wins ? money(s.avgWin) : '—', '', 'pos'),
      card('Pérdida media', s.losses ? money(s.avgLoss) : '—', '', 'neg'),
      card('Esperanza por trade', s.count ? money(s.expectancy) : '—', 'Lo que rinde cada trade', cls(s.expectancy)),
      card('Mejor día', s.bestDay ? money(s.bestDay[1]) : '—', dayLine(s.bestDay), cls(s.bestDay?.[1])),
      card('Peor día', s.worstDay ? money(s.worstDay[1]) : '—', dayLine(s.worstDay), cls(s.worstDay?.[1])),
      card('Caída máxima', s.count ? money(-s.dd).replace('+', '') : '—', 'Desde un pico de la curva', s.dd ? 'neg' : '')
    ].join('');
  }

  function renderCalendar() {
    const { y, m } = view;
    $('#monthTitle').textContent = `${MONTHS[m]} ${y}`;
    const monthTrades = db.trades.filter(t => t.date.startsWith(monthPrefix()));
    const mt = sum(monthTrades);
    $('#monthTotal').innerHTML = `<small>Total del mes</small><span class="${cls(mt)}">${monthTrades.length ? money(mt) : '—'}</span>`;

    const byDay = {};
    monthTrades.forEach(t => { (byDay[t.date] ||= []).push(t); });

    const offset = (new Date(y, m, 1).getDay() + 6) % 7;
    const dim = new Date(y, m + 1, 0).getDate();
    const rows = Math.ceil((offset + dim) / 7);
    const tk = todayKey();

    let h = DOW.map(d => `<div class="dow">${d}</div>`).join('') + '<div class="dow wk">Semana</div>';
    for (let r = 0; r < rows; r++) {
      let wTotal = 0, wCount = 0;
      for (let c = 0; c < 7; c++) {
        const d = r * 7 + c - offset + 1;
        if (d < 1 || d > dim) { h += '<div class="day out" aria-hidden="true"></div>'; continue; }
        const k = key(y, m, d), list = byDay[k] || [], t = sum(list);
        wTotal += t; wCount += list.length;
        const state = list.length ? (t > 0 ? 'win' : t < 0 ? 'loss' : '') : '';
        h += `<button type="button" class="day ${state}${k === tk ? ' today' : ''}" data-date="${k}" aria-label="${d} de ${MONTHS[m]}${list.length ? ', ' + money(t) : ''}">
          <span class="n">${d}</span>
          ${list.length ? `<span><span class="v">${num2.format(t)}</span><br><span class="c">${list.length} ${list.length === 1 ? 'trade' : 'trades'}</span></span>` : '<span></span>'}
        </button>`;
      }
      h += `<div class="week"><span class="n">Semana ${r + 1}</span>${wCount
        ? `<span><span class="v ${cls(wTotal)}">${num2.format(wTotal)}</span><br><span class="c">${wCount} ${wCount === 1 ? 'trade' : 'trades'}</span></span>`
        : '<span class="c">—</span>'}</div>`;
    }
    $('#cal').innerHTML = h;
  }

  function renderEquity() {
    const list = [...scoped()].sort(sortAsc);
    const box = $('#equity');
    if (list.length < 2) { box.innerHTML = '<p class="empty">Registra al menos 2 operaciones para ver la curva.</p>'; return; }
    let eq = 0; const pts = [0];
    list.forEach(t => { eq += t.profit; pts.push(eq); });
    const min = Math.min(...pts), max = Math.max(...pts), span = (max - min) || 1;
    const X = i => (i / (pts.length - 1)) * 300;
    const Y = v => 92 - ((v - min) / span) * 84;
    const line = pts.map((v, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)} ${Y(v).toFixed(1)}`).join(' ');
    const color = eq >= 0 ? 'var(--win)' : 'var(--loss)';
    const zero = min <= 0 && max >= 0 ? `<line x1="0" x2="300" y1="${Y(0)}" y2="${Y(0)}" stroke="var(--line)" stroke-dasharray="3 3" vector-effect="non-scaling-stroke"/>` : '';
    box.innerHTML = `<svg viewBox="0 0 300 100" preserveAspectRatio="none" role="img" aria-label="Curva de capital">
        ${zero}
        <path d="${line} L300 100 L0 100 Z" fill="${color}" opacity=".12"/>
        <path d="${line}" fill="none" stroke="${color}" stroke-width="2" vector-effect="non-scaling-stroke" stroke-linejoin="round"/>
      </svg>
      <div class="eq-meta"><span>Mín ${num2.format(min)}</span><span>Actual <b class="${cls(eq)}">${num2.format(eq)}</b></span><span>Máx ${num2.format(max)}</span></div>`;
  }

  function renderSymbols() {
    const groups = {};
    scoped().forEach(t => { (groups[t.symbol] ||= []).push(t); });
    const rows = Object.entries(groups).map(([s, l]) => ({ s, net: sum(l), n: l.length, wr: l.filter(t => t.profit > 0).length / l.length }))
      .sort((a, b) => b.net - a.net);
    if (!rows.length) { $('#bySymbol').innerHTML = '<p class="empty">Aún no hay operaciones en este periodo.</p>'; return; }
    const maxAbs = Math.max(...rows.map(r => Math.abs(r.net))) || 1;
    $('#bySymbol').innerHTML = rows.map(r => `
      <div class="sym-row">
        <b>${esc(r.s)}</b><b class="${cls(r.net)}">${money(r.net)}</b>
        <small>${r.n} ${r.n === 1 ? 'trade' : 'trades'} · ${(r.wr * 100).toFixed(0)}% aciertos</small><span></span>
        <div class="bar"><i style="width:${(Math.abs(r.net) / maxAbs * 100).toFixed(0)}%;background:${r.net >= 0 ? 'var(--win)' : 'var(--loss)'}"></i></div>
      </div>`).join('');
  }

  function usedSymbols() { return [...new Set(db.trades.map(t => t.symbol))]; }

  function renderSymbolLists() {
    const all = [...new Set([...usedSymbols(), ...PRESETS])];
    $('#symbols').innerHTML = all.map(s => `<option value="${esc(s)}">`).join('');
    const sel = $('#fSymbol'), cur = sel.value;
    sel.innerHTML = '<option value="">Todos los símbolos</option>' + usedSymbols().sort().map(s => `<option>${esc(s)}</option>`).join('');
    sel.value = usedSymbols().includes(cur) ? cur : '';
  }

  function filteredList() {
    const sym = $('#fSymbol').value, q = $('#fSearch').value.trim().toLowerCase();
    return scoped().filter(t => (!sym || t.symbol === sym) && (!q || (t.note || '').toLowerCase().includes(q) || t.symbol.toLowerCase().includes(q)))
      .sort((a, b) => sortAsc(b, a));
  }

  function renderTable() {
    const list = filteredList();
    const tbl = $('#tbl');
    if (!list.length) {
      tbl.innerHTML = `<tbody><tr><td class="empty" style="padding:22px 8px">${db.trades.length ? 'No hay operaciones con este filtro.' : 'Aún no hay operaciones. Pulsa “Registrar trade” o toca un día del calendario.'}</td></tr></tbody>`;
      return;
    }
    const fmtP = v => v === '' || v == null ? '—' : v;
    tbl.innerHTML = `<thead><tr>
      <th>Fecha</th><th>Símbolo</th><th>Tipo</th><th class="num">Lotes</th><th class="num">Entrada</th><th class="num">Salida</th><th class="num">Resultado</th><th>Nota</th></tr></thead><tbody>` +
      list.map(t => `<tr class="row" data-id="${t.id}" tabindex="0">
        <td>${t.date.split('-').reverse().join('/')}${t.time ? ' ' + t.time : ''}</td>
        <td><b>${esc(t.symbol)}</b></td>
        <td><span class="tag ${t.side}">${t.side === 'sell' ? 'Venta' : 'Compra'}</span></td>
        <td class="num">${fmtP(t.volume)}</td><td class="num">${fmtP(t.entry)}</td><td class="num">${fmtP(t.exit)}</td>
        <td class="num ${cls(t.profit)}"><b>${money(t.profit)}</b></td>
        <td class="note">${esc(t.note)}</td></tr>`).join('') + '</tbody>';
  }

  /* ---------- Formulario ---------- */
  const dlg = $('#dlg'), form = $('#form');

  function openForm(trade, date) {
    editingId = trade ? trade.id : null;
    form.reset();
    $('#dlgTitle').textContent = trade ? 'Editar trade' : 'Registrar trade';
    $('#btnSave').textContent = trade ? 'Guardar cambios' : 'Guardar trade';
    $('#btnDelete').hidden = !trade;
    const f = form.elements;
    if (trade) {
      f.symbol.value = trade.symbol; f.side.value = trade.side; f.date.value = trade.date; f.time.value = trade.time || '';
      f.volume.value = trade.volume ?? ''; f.entry.value = trade.entry ?? ''; f.exit.value = trade.exit ?? '';
      f.profit.value = trade.profit; f.note.value = trade.note || '';
    } else {
      f.date.value = date || todayKey();
      const last = [...db.trades].sort(sortAsc).pop();
      if (last) f.symbol.value = last.symbol;
    }
    renderChips(); renderDayList();
    if (!dlg.open) dlg.showModal();
    (trade ? f.profit : f.symbol).focus();
  }

  function renderChips() {
    const all = [...new Set([...usedSymbols(), ...PRESETS])].slice(0, 12);
    const cur = form.elements.symbol.value.toUpperCase();
    $('#chips').innerHTML = all.map(s => `<button type="button" class="chip${s === cur ? ' on' : ''}" data-sym="${esc(s)}">${esc(s)}</button>`).join('');
  }

  function renderDayList() {
    const d = form.elements.date.value;
    const list = db.trades.filter(t => t.date === d).sort(sortAsc);
    $('#dayList').innerHTML = list.length
      ? `<h4>Operaciones del ${d.split('-').reverse().join('/')} · ${money(sum(list))}</h4>` +
        list.map(t => `<button type="button" class="it" data-edit="${t.id}"><span><b>${esc(t.symbol)}</b> <span class="muted">${t.side === 'sell' ? 'Venta' : 'Compra'}</span></span><b class="${cls(t.profit)}">${money(t.profit)}</b></button>`).join('')
      : '';
  }

  const numOrNull = v => (v === '' || v == null || isNaN(Number(v))) ? null : Number(v);

  form.addEventListener('submit', e => {
    e.preventDefault();
    const f = form.elements;
    const profit = Number(f.profit.value);
    const symbol = f.symbol.value.trim().toUpperCase();
    if (!symbol || f.profit.value === '' || !isFinite(profit) || !f.date.value) { toast('Completa símbolo, fecha y resultado'); return; }
    const data = {
      symbol, side: f.side.value, date: f.date.value, time: f.time.value || '',
      volume: numOrNull(f.volume.value) ?? '', entry: numOrNull(f.entry.value) ?? '', exit: numOrNull(f.exit.value) ?? '',
      profit, note: f.note.value.trim()
    };
    if (editingId) {
      const i = db.trades.findIndex(t => t.id === editingId);
      if (i >= 0) db.trades[i] = { ...db.trades[i], ...data };
      toast('Cambios guardados');
    } else {
      db.trades.push({ id: uid(), ...data });
      toast('Trade guardado');
    }
    save();
    const [yy, mm] = data.date.split('-').map(Number);
    view.y = yy; view.m = mm - 1;
    dlg.close(); render();
  });

  $('#btnDelete').addEventListener('click', () => {
    if (!editingId || !confirm('¿Eliminar este trade? No se puede deshacer.')) return;
    db.trades = db.trades.filter(t => t.id !== editingId);
    save(); dlg.close(); render(); toast('Trade eliminado');
  });

  form.elements.date.addEventListener('change', renderDayList);
  form.elements.symbol.addEventListener('input', renderChips);

  /* ---------- Eventos ---------- */
  document.addEventListener('click', e => {
    const t = e.target;
    if (t.closest('[data-close]')) { t.closest('dialog').close(); return; }
    if (t.tagName === 'DIALOG') { t.close(); return; }

    const chip = t.closest('.chip');
    if (chip) { form.elements.symbol.value = chip.dataset.sym; renderChips(); form.elements.profit.focus(); return; }

    const it = t.closest('[data-edit]');
    if (it) { openForm(db.trades.find(x => x.id === it.dataset.edit)); return; }

    const day = t.closest('.day[data-date]');
    if (day) { openForm(null, day.dataset.date); return; }

    const row = t.closest('tr.row');
    if (row) { openForm(db.trades.find(x => x.id === row.dataset.id)); return; }
  });

  $('#tbl').addEventListener('keydown', e => {
    if (e.key === 'Enter') { const row = e.target.closest('tr.row'); if (row) openForm(db.trades.find(x => x.id === row.dataset.id)); }
  });

  $('#btnNew').addEventListener('click', () => openForm(null, todayKey()));
  $('#prev').addEventListener('click', () => { view.m--; if (view.m < 0) { view.m = 11; view.y--; } render(); });
  $('#next').addEventListener('click', () => { view.m++; if (view.m > 11) { view.m = 0; view.y++; } render(); });
  $('#today').addEventListener('click', () => { const t = new Date(); view.y = t.getFullYear(); view.m = t.getMonth(); render(); });
  $$('.seg button').forEach(b => b.addEventListener('click', () => { scope = b.dataset.scope; render(); }));
  $('#fSymbol').addEventListener('change', renderTable);
  $('#fSearch').addEventListener('input', renderTable);

  /* ---------- Ajustes y copias ---------- */
  const dlgSet = $('#dlgSet'), formSet = $('#formSet');

  $('#btnSettings').addEventListener('click', () => {
    formSet.elements.currency.value = db.settings.currency;
    formSet.elements.balance.value = db.settings.balance || '';
    dlgSet.showModal();
  });
  formSet.addEventListener('submit', e => {
    e.preventDefault();
    db.settings.currency = formSet.elements.currency.value;
    db.settings.balance = Number(formSet.elements.balance.value) || 0;
    save(); dlgSet.close(); render();
  });

  function download(name, text, type) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type }));
    a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  $('#btnExport').addEventListener('click', () => {
    download(`diario-trading-${todayKey()}.json`, JSON.stringify(db, null, 2), 'application/json');
  });

  $('#btnImport').addEventListener('click', () => $('#fileImport').click());
  $('#fileImport').addEventListener('change', async e => {
    const file = e.target.files[0]; e.target.value = '';
    if (!file) return;
    try {
      const d = JSON.parse(await file.text());
      if (!d || !Array.isArray(d.trades)) throw new Error('formato');
      const have = new Set(db.trades.map(t => t.id));
      const fresh = d.trades.filter(t => t && t.id && t.date && t.symbol && isFinite(Number(t.profit)) && !have.has(t.id))
        .map(t => ({ ...t, profit: Number(t.profit), symbol: String(t.symbol).toUpperCase(), side: t.side === 'sell' ? 'sell' : 'buy' }));
      db.trades.push(...fresh);
      save(); render(); toast(`${fresh.length} trades importados`);
    } catch (err) { toast('Archivo no válido'); }
  });

  $('#btnWipe').addEventListener('click', () => {
    if (!confirm('¿Borrar TODAS las operaciones de este navegador? Descarga una copia antes si la necesitas.')) return;
    db.trades = []; save(); dlgSet.close(); render(); toast('Datos borrados');
  });

  $('#btnCsv').addEventListener('click', () => {
    const list = filteredList();
    if (!list.length) { toast('No hay operaciones para exportar'); return; }
    const q = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const head = ['Fecha', 'Hora', 'Simbolo', 'Tipo', 'Lotes', 'Entrada', 'Salida', 'Resultado', 'Nota'];
    const rows = list.map(t => [t.date, t.time, t.symbol, t.side === 'sell' ? 'Venta' : 'Compra', t.volume, t.entry, t.exit, t.profit, t.note].map(q).join(','));
    download(`operaciones-${todayKey()}.csv`, '\ufeff' + [head.join(','), ...rows].join('\n'), 'text/csv;charset=utf-8');
  });

  render();
})();
