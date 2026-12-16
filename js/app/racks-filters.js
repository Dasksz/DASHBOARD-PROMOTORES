(function (root) {
    'use strict';
    const form = () => document.getElementById('racks-filters');
    const key = value => String(value ?? '').trim().toUpperCase();
    const state = new WeakMap();
    const synthetic = new Set(['PROMOTOR_TESTE', 'PROMOTOR_TESTE_PEDRO']);
    const fields = el => Object.fromEntries(new FormData(el));
    function read() {
        const el = form();
        if (!el) return null;
        const result = fields(el);
        result.cliente = result.cliente.trim();
        return result;
    }
    function options(select, rows, codeField, nameField) {
        const selected = select.value;
        const unique = new Map();
        for (const row of rows) {
            const code = key(row[codeField]);
            const name = String(row[nameField] ?? '').trim();
            if (code && name) unique.set(code, name);
        }
        const entries = [...unique].sort((a, b) => a[1].localeCompare(b[1], 'pt-BR'));
        select.replaceChildren(new Option('Todos', '', true, true), ...entries.map(([code, label]) => new Option(label, code)));
        select.value = unique.has(selected) ? selected : '';
    }
    function sync(el) {
        const {rows, showCo, showPromotor} = state.get(el);
        const {cocoord, promotor} = el.elements;
        cocoord.disabled = !showCo;
        promotor.disabled = !showPromotor;
        cocoord.closest('label').hidden = !showCo;
        promotor.closest('label').hidden = !showPromotor;
        options(cocoord, showCo ? rows : [], 'cod_cocoord', 'nome_cocoord');
        options(promotor, showPromotor ? rows.filter(row => !cocoord.value || key(row.cod_cocoord) === cocoord.value) : [], 'cod_promotor', 'nome_promotor');
    }
    function report(el) {
        el.dispatchEvent(new CustomEvent('racks:filterschange', {bubbles:true, detail:read()}));
    }
    const fmt = new Intl.NumberFormat('pt-BR');
    const formatPct = new Intl.NumberFormat('pt-BR', {style:'percent', maximumFractionDigits:2});
    function displayKpis(summary) {
        const set = (id,value) => {
            const node=document.getElementById('racks-kpi-' + id);
            if (node) node.textContent=value;
        };
        const ready = Number.isSafeInteger(summary?.in_use) && summary.in_use >= 0;
        set('total-value',ready ? fmt.format(summary.in_use) : '—');
        for (const kind of ['city','promoter']) {
            const item=ready ? summary[kind] : null;
            const hasLeader=typeof item?.name === 'string' && item.name.trim() &&
                Number.isSafeInteger(item.quantity) && item.quantity > 0;
            set(kind + '-value',hasLeader ? item.name.trim() : '—');
            set(kind + '-detail',hasLeader ? fmt.format(item.quantity) + (item.quantity === 1 ? ' rack' : ' racks') :
                ready ? 'Sem racks no recorte' : '');
        }
    }
    function display(result, filters) {
        const bar = document.getElementById('racks-audit-progress');
        const percent = document.getElementById('racks-audit-progress-percent');
        const fill = document.getElementById('racks-audit-progress-fill');
        const detail = document.getElementById('racks-audit-progress-detail');
        if (!bar || !percent || !fill || !detail) return;
        if (!result || !result.authorized || !Number.isSafeInteger(result.audited) ||
            !Number.isSafeInteger(result.total) || result.audited < 0 || result.audited > result.total) {
            displayKpis(null);
            percent.textContent = '—';
            detail.textContent = result?.authorized === false ? 'Sem acesso a uma carteira de promotores.' : 'Não foi possível atualizar a auditoria.';
            bar.removeAttribute('aria-valuenow');
            bar.setAttribute('aria-valuetext', detail.textContent);
            fill.style.width = '0%';
            return;
        }
        displayKpis(result.rack_summary);
        const ratio = result.total ? result.audited / result.total : 0;
        const label = formatPct.format(ratio);
        percent.textContent = label;
        detail.textContent = !result.total ? 'Nenhum PDV na malha filtrada.' :
            fmt.format(result.audited) + ' de ' + fmt.format(result.total) +
            (filters.modelo ? ' PDVs da malha com o modelo selecionado' : ' PDVs da malha auditados');
        bar.setAttribute('aria-valuenow', String(ratio * 100));
        bar.setAttribute('aria-valuetext', label + ', ' + detail.textContent);
        fill.style.width = (ratio * 100) + '%';
    }
    function visible(el) {
        return !document.hidden && root.location.hash === '#racks' &&
            !el.closest('#racks-view')?.classList.contains('hidden');
    }
    function refresh(el, invalidate=false) {
        const {request} = state.get(el);
        if (!visible(el)) return;
        if (invalidate) {
            ++request.seq;
            displayKpis(null);
            document.getElementById('racks-audit-progress-percent').textContent = '…';
            document.getElementById('racks-audit-progress-detail').textContent = 'Atualizando…';
        }
        clearTimeout(request.timer);
        request.timer = setTimeout(async () => {
            if (!visible(el)) return;
            const filters = read();
            const seq = ++request.seq;
            const bar = document.getElementById('racks-audit-progress');
            bar?.setAttribute('aria-busy', 'true');
            try {
                const {data,error} = await root.supabaseClient.rpc('racks_audit_progress_v1', {
                    p_filial: filters.filial || null, p_cocoord: filters.cocoord || null,
                    p_promotor: filters.promotor || null, p_modelo: filters.modelo || null,
                    p_cliente: filters.cliente || null
                });
                if (seq === request.seq && visible(el)) display(error ? null : data, filters);
            } catch (_) {
                if (seq === request.seq && visible(el)) display(null, filters);
            } finally {
                if (seq === request.seq) bar?.removeAttribute('aria-busy');
            }
        }, invalidate ? 200 : 0);
    }
    function init(hierarchy, context, rawRole) {
        const el = form();
        if (!el) return;
        const admin = ['ADM','ADMIN'].includes(key(rawRole));
        const isCoord = context?.role === 'coord' && !!key(context.coord);
        const isCo = context?.role === 'cocoord' && !!key(context.cocoord);
        const rows = (Array.isArray(hierarchy) ? hierarchy : []).filter(row =>
            row && !synthetic.has(key(row.cod_promotor)) &&
            (admin || (isCoord && key(row.cod_coord) === key(context.coord)) ||
                (isCo && key(row.cod_cocoord) === key(context.cocoord))));
        const previous = state.get(el);
        const request = previous?.request || {seq:0, timer:null};
        if (!previous) {
            el.addEventListener('racks:filterschange', () => refresh(el,true));
            el.elements.cliente.addEventListener('input', () => refresh(el,true));
            root.setInterval(() => refresh(el), 30000);
            root.addEventListener('focus', () => refresh(el));
            document.addEventListener('visibilitychange', () => refresh(el));
            el.addEventListener('submit', event => event.preventDefault());
            el.addEventListener('change', () => { sync(el); report(el); });
            el.addEventListener('reset', () => setTimeout(() => { sync(el); report(el); }, 0));
        }
        state.set(el, {request, rows, showCo:admin || isCoord, showPromotor:admin || isCoord || isCo});
        sync(el);
        refresh(el);
    }
    root.PrimeRacksFilters = Object.freeze({init, read});
})(window);
