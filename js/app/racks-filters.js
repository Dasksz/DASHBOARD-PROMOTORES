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
    function displayKpis(summary, filters={}) {
        const set = (id,value) => {
            const node=document.getElementById('racks-kpi-' + id);
            if (node) node.textContent=value;
        };
        const ready = Number.isSafeInteger(summary?.in_use) && summary.in_use >= 0;
        set('total-value',ready ? fmt.format(summary.in_use) : '—');
        const missing=summary?.without_rack;
        set('missing-value',ready && Number.isSafeInteger(missing) && missing>=0 ? fmt.format(missing) : '—');
        set('missing-detail', filters.modelo ? 'Um modelo selecionado exclui PDVs sem rack' : 'Sem rack na última auditoria');
        for (const kind of ['city','promoter']) {
            const item=ready ? summary[kind] : null;
            const hasLeader=typeof item?.name === 'string' && item.name.trim() &&
                Number.isSafeInteger(item.quantity) && item.quantity > 0;
            set(kind + '-value',hasLeader ? item.name.trim() : '—');
            set(kind + '-detail',hasLeader ? fmt.format(item.quantity) + (item.quantity === 1 ? ' rack' : ' racks') :
                ready ? 'Sem racks no recorte' : '');
        }
    }
    const displayOrder = ['Checkout Ultra','4C Aramado','Mini Lego','7C - M','Ciranda Torcida','5C','Ilha Quadrada','8C','Modular Torcida','7C - P','Lego 4C Smart','Rack de Amendoim','6C','Checkout Torre Dupla','7C - G','Lego 4C','Outro'];
    let previousChartKey;
    function displayChart(summary, filters={}, loading=false) {
        const status=document.getElementById('racks-chart-status');
        const plot=document.getElementById('racks-chart-plot');
        const axis=document.getElementById('racks-chart-axis');
        const columns=document.getElementById('racks-chart-columns');
        const total=document.getElementById('racks-chart-total');
        if (!status || !plot || !axis || !columns || !total) return;
        const counts=summary?.by_model;
        if (!counts || typeof counts !== 'object' || Array.isArray(counts)) {
            plot.hidden=true; total.hidden=true;
            status.hidden=false;
            status.textContent=loading?'Atualizando quantidades…':'Quantidades indisponíveis neste recorte.';
            return;
        }
        const all=Array.from(form()?.elements.modelo?.options || [],o=>o.value).filter(Boolean);
        const models=filters.modelo ? all.filter(m=>m===filters.modelo) :
            [...displayOrder.filter(m=>all.includes(m)), ...all.filter(m=>!displayOrder.includes(m))];
        const rows=models.map(model=>{
            const n=counts[model.toLowerCase()];
            return {model,qty:Number.isSafeInteger(n)&&n>=0?n:0};
        });
        const sum=rows.reduce((acc,row)=>acc+row.qty,0);
        total.textContent=fmt.format(sum)+(sum===1?' rack':' racks');
        total.hidden=false;
        status.hidden=!!sum;
        status.textContent=sum?'':'Nenhum rack registrado nos filtros atuais.';
        plot.hidden=!rows.length;
        const plotKey=JSON.stringify(rows);
        if (plotKey===previousChartKey) return;
        previousChartKey=plotKey;
        const peak=Math.max(1,...rows.map(row=>row.qty));
        const divisions=Math.min(4,peak);
        const step=Math.ceil(peak/divisions);
        const max=step*divisions;
        const tickLabels=[];
        for (let i=0;i<=divisions;i++) {
            const label=document.createElement('span');
            label.textContent=fmt.format(i*step);
            label.style.bottom=(i/divisions*100)+'%';
            tickLabels.push(label);
        }
        axis.replaceChildren(...tickLabels);
        columns.style.setProperty('--rack-columns',rows.length||1);
        columns.style.setProperty('--rack-tick',(100/divisions)+'%');
        columns.replaceChildren(...rows.map(({model,qty})=>{
            const item=document.createElement('li');
            item.className='racks-chart__column';
            item.dataset.zero=String(qty===0);
            item.style.setProperty('--rack-height', (qty/max*100)+'%');
            item.title=model+': '+fmt.format(qty)+(qty===1?' rack':' racks');
            const lane=document.createElement('div');
            lane.className='racks-chart__lane';
            const bar=document.createElement('span');
            bar.className='racks-chart__bar'; bar.setAttribute('aria-hidden','true');
            const value=document.createElement('span');
            value.className='racks-chart__quantity'; value.textContent=fmt.format(qty);
            lane.append(bar,value);
            const caption=document.createElement('span');
            caption.className='racks-chart__model'; caption.textContent=model;
            item.append(lane,caption);
            return item;
        }));
    }
    const rankKinds = ['promoter','city'];
    const rankAscending = {promoter:false,city:false};
    const rankKeys = {};
    let rankData = null;
    let rankLoading = true;
    function renderRanking(kind) {
        const id = 'racks-ranking-' + kind;
        const button = document.getElementById(id+'-sort');
        const list = document.getElementById(id+'-list');
        const status = document.getElementById(id+'-status');
        if (!button || !list || !status) return;
        const input = rankData?.[kind];
        const rows = Array.isArray(input) ? input.filter(item => typeof item?.name === 'string' && item.name.trim() &&
            Number.isSafeInteger(item.quantity) && item.quantity >= 0) : [];
        const ascending = rankAscending[kind];
        rows.sort((a,b) => (ascending ? a.quantity-b.quantity : b.quantity-a.quantity) ||
            a.name.localeCompare(b.name,'pt-BR'));
        button.disabled = !rows.length;
        button.setAttribute('aria-pressed', String(ascending));
        button.lastElementChild.textContent = ascending ? 'Menor → maior' : 'Maior → menor';
        const message = rankLoading ? 'Carregando ranking…' : !Array.isArray(input) ? 'Ranking indisponível.' :
            !rows.length ? 'Nenhum PDV auditado neste recorte.' : '';
        if (status.textContent !== message) status.textContent = message;
        status.hidden = !message;
        list.hidden = !rows.length;
        const cacheKey = JSON.stringify(rows);
        if (rankKeys[kind] === cacheKey) return;
        rankKeys[kind] = cacheKey;
        list.replaceChildren(...rows.map((item, i) => {
            const row = document.createElement('li');
            row.className = 'rack-ranking__row';
            for (const [kind, value] of [['pos',String(i+1).padStart(2,'0')],['name',item.name],['qty',fmt.format(item.quantity)]]) {
                const span = document.createElement('span');
                span.className = 'rack-ranking__' + kind;
                span.textContent = value;
                if (kind === 'pos') span.setAttribute('aria-hidden','true');
                if (kind === 'qty') span.setAttribute('aria-label', value + (item.quantity === 1 ? ' rack' : ' racks'));
                row.append(span);
            }
            return row;
        }));
        list.scrollTop = 0;
    }
    function displayRankings(data, loading=false) {
        rankData = data;
        rankLoading = loading;
        rankKinds.forEach(renderRanking);
    }
    const clientMoney = new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'});
    const clientMonth = new Intl.DateTimeFormat('pt-BR',{month:'short',year:'numeric',timeZone:'UTC'});
    const clientRowsPerPage = 20;
    let clientAudits = null, clientPage = 0, clientLoading = true, clientRenderKey, clientHeaderKey;
    const fixedClientModels = displayOrder.filter(model => model !== 'Outro');
    function reportMonth(key) {
        return typeof key === 'string' && /^\d{4}-\d{2}$/.test(key) ? clientMonth.format(new Date(key + '-01T00:00:00Z')).replace('. de ','/').replace(' de ','/') : '';
    }
    function displayClientAudits(data, loading=false) {
        clientAudits = data;
        clientLoading = loading;
        renderClientAudits();
    }
    function renderClientAudits() {
        const get = name => document.getElementById('racks-clients-'+name);
        const body=get('rows'),wrap=get('wrap'),status=get('status'),note=get('period'),pages=get('pages');
        if (!body || !wrap || !status || !note || !pages) return;
        const rows=Array.isArray(clientAudits?.rows) ? clientAudits.rows : [];
        const fixedKeys=new Set(fixedClientModels.map(key));
        const extraModels=new Map();
        for (const item of rows) {
            for (const rack of (Array.isArray(item.racks) ? item.racks : [])) {
                const model=String(rack.model || '').trim();
                const id=key(model);
                if (id && !fixedKeys.has(id) && !extraModels.has(id)) extraModels.set(id,model);
            }
        }
        const models=[...fixedClientModels,...[...extraModels.values()].sort((a,b)=>a.localeCompare(b,'pt-BR'))];
        const header=get('head');
        const headerKey=JSON.stringify(models);
        if (header && clientHeaderKey!==headerKey) {
            clientHeaderKey=headerKey;
            header.querySelectorAll('[data-rack-model-column]').forEach(cell=>cell.remove());
            header.append(...models.map(model=>{
                const th=document.createElement('th');
                th.scope='col';th.dataset.rackModelColumn='';th.className='rack-clients__model';th.textContent=model;
                return th;
            }));
        }
        clientPage=Math.max(0,Math.min(clientPage,Math.ceil(rows.length/clientRowsPerPage)-1));
        const start=clientPage*clientRowsPerPage;
        const shown=rows.slice(start,start+clientRowsPerPage);
        const period=reportMonth(clientAudits?.month);
        const from=reportMonth(clientAudits?.average_from);
        const to=reportMonth(clientAudits?.average_to);
        note.textContent=period && from && to ?
            'Média mensal: '+from+' a '+to+'. Faturado no mês: '+period+'. Valores líquidos de devoluções, sem bonificações.' :
            'Média mensal dos últimos três meses fechados. Faturamento líquido, sem bonificações.';
        if (clientAudits && (!clientAudits.month_available || !clientAudits.average_available)) {
            note.textContent+=' “—” indica que a base do período ainda não está completa.';
        }
        const msg=clientLoading ? 'Carregando clientes auditados…' : !clientAudits ?
            'Não foi possível consultar os clientes auditados.' : !rows.length ? 'Nenhum cliente auditado neste recorte.' :
            fmt.format(rows.length)+(rows.length===1 ? ' cliente auditado' : ' clientes auditados');
        if(status.textContent!==msg) status.textContent=msg;
        wrap.hidden=!rows.length;
        const hint=get('scroll-hint');
        if(hint)hint.hidden=!rows.length;
        pages.hidden=rows.length<=clientRowsPerPage;
        get('prev').disabled=clientPage===0;
        get('next').disabled=start+clientRowsPerPage>=rows.length;
        const range=fmt.format(start+1)+'–'+fmt.format(start+shown.length)+' de '+fmt.format(rows.length);
        if (rows.length && get('range').textContent!==range) get('range').textContent=range;
        const renderKey=JSON.stringify([clientPage,models,shown]);
        if (clientRenderKey===renderKey) return;
        clientRenderKey=renderKey;
        body.replaceChildren(...shown.map(item=>{
            const row=document.createElement('tr');
            function cell(value,style='') {
                const td=document.createElement('td');
                if(style)td.className=style;
                td.textContent=value;
                row.append(td);
                return td;
            }
            const client=document.createElement('th');
            client.scope='row';client.className='rack-clients__customer';client.textContent=item.name || item.code;
            row.append(client);
            const code=document.createElement('small');code.className='rack-clients__code';code.textContent='Cód. '+item.code;client.append(code);
            for (const amount of [item.purchase_average,item.month_revenue]) cell(Number.isFinite(amount)?clientMoney.format(amount):'—','rack-clients__money');
            cell(item.promoter || 'Não identificado','rack-clients__promoter');
            const quantities=new Map();
            for (const rack of (Array.isArray(item.racks) ? item.racks : [])) {
                const id=key(rack.model);
                if(id && Number.isSafeInteger(rack.quantity) && rack.quantity>=0) {
                    quantities.set(id,(quantities.get(id)||0)+rack.quantity);
                }
            }
            for (const model of models) {
                const qty=quantities.get(key(model)) || 0;
                const td=cell(fmt.format(qty),'rack-clients__model');td.dataset.zero=String(qty===0);
            }
            return row;
        }));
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
            displayChart(null,filters);
            displayRankings(null);
            displayClientAudits(null);
            percent.textContent = '—';
            detail.textContent = result?.authorized === false ? 'Sem acesso a uma carteira de promotores.' : 'Não foi possível atualizar a auditoria.';
            bar.removeAttribute('aria-valuenow');
            bar.setAttribute('aria-valuetext', detail.textContent);
            fill.style.width = '0%';
            return;
        }
        displayKpis(result.rack_summary,filters);
        displayChart(result.rack_summary,filters);
        displayRankings(result.rack_summary?.rankings);
        displayClientAudits(result.client_audits);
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
            displayChart(null,{},true);
            displayRankings(null,true);
            clientPage=0;
            displayClientAudits(null,true);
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
            document.getElementById('racks-clients-prev')?.addEventListener('click', () => { clientPage--; renderClientAudits(); });
            document.getElementById('racks-clients-next')?.addEventListener('click', () => { clientPage++; renderClientAudits(); });
            for (const kind of rankKinds) document.getElementById('racks-ranking-'+kind+'-sort')?.addEventListener('click', () => {
                rankAscending[kind] = !rankAscending[kind];
                renderRanking(kind);
            });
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
