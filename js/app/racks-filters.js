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
        if (result.inicio && result.fim && result.inicio > result.fim) return null;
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
        const {cocoord, promotor, inicio, fim} = el.elements;
        cocoord.disabled = !showCo;
        promotor.disabled = !showPromotor;
        cocoord.closest('label').hidden = !showCo;
        promotor.closest('label').hidden = !showPromotor;
        options(cocoord, showCo ? rows : [], 'cod_cocoord', 'nome_cocoord');
        options(promotor, showPromotor ? rows.filter(row => !cocoord.value || key(row.cod_cocoord) === cocoord.value) : [], 'cod_promotor', 'nome_promotor');
        inicio.max = fim.value || '';
        fim.min = inicio.value || '';
    }
    function report(el) {
        el.dispatchEvent(new CustomEvent('racks:filterschange', {bubbles:true, detail:read()}));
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
        if (!state.has(el)) {
            el.addEventListener('submit', event => event.preventDefault());
            el.addEventListener('change', () => { sync(el); report(el); });
            el.addEventListener('reset', () => setTimeout(() => { sync(el); report(el); }, 0));
        }
        state.set(el, {rows, showCo:admin || isCoord, showPromotor:admin || isCoord || isCo});
        sync(el);
    }
    root.PrimeRacksFilters = Object.freeze({init, read});
})(window);
