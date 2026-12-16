(function (root) {
    'use strict';
    const scale = ['Menos de 25%', 'De 25% a menos de 50%', 'De 50% a menos de 75%', 'De 75% a menos de 100%', '100%'];
    const share = ['0%', 'Acima de 0% e abaixo de 25%', 'De 25% a menos de 50%', 'De 50% a menos de 75%', '75% ou mais'];
    const checks = ['Nenhum', 'Um', 'Dois', 'Três', 'Quatro'];
    const questions = [
        ['disponibilidade', 'Disponibilidade', 'Qual percentual dos produtos-chave previstos para a loja está disponível na gôndola?', scale],
        ['exposicao', 'Exposição', 'Quantos critérios foram atendidos: gôndola organizada, frentes preenchidas, rótulos para a frente e produtos agrupados por marca?', checks],
        ['validade', 'Validade', 'Qual é o prazo mais curto entre os produtos conferidos? Se o lote mais próximo do vencimento estiver atrás de um lote mais novo, dê no máximo nota 2.', ['Há produto vencido', 'Vence hoje ou em até 7 dias', 'De 8 a 15 dias', 'De 16 a 30 dias', 'Mais de 30 dias']],
        ['preco', 'Preço', 'Qual percentual dos produtos expostos tem etiqueta visível e com o preço correto?', scale],
        ['espaco_concorrencia', 'Espaço x concorrência', 'Qual percentual das frentes na gôndola principal de salgadinhos é da Elma Chips? Conte como frente a embalagem visível de frente para o cliente.', share],
        ['checkout', 'Checkout', 'Qual percentual das frentes de salgadinhos nos caixas ativos é da Elma Chips? A meta de 50% é atingida nas notas 4 e 5.', share],
        ['mix', 'Mix', 'Qual percentual do mix de referência faz parte do sortimento regular da loja, mesmo se algum item estiver em falta hoje?', scale],
        ['pontos_extras', 'Pontos extras', 'Quantos destes tipos têm Elma Chips exposta: rack, display, ponta de gôndola e checkout? Conte cada tipo uma vez, sem contar a mesma exposição em dois tipos.', checks],
        ['relacao_loja', 'Relação com a loja', 'Como foi o acesso ao estoque e a conversa sobre melhorias?', ['Sem acesso e sem conversa sobre melhorias', 'Sem acesso, mas houve conversa sobre melhorias', 'Com acesso, sem conversa sobre melhorias', 'Com acesso e conversa, sem próximo passo combinado', 'Com acesso e próximo passo de melhoria combinado']]
    ];
    const options = {
        ruptura: 'Corrigir ruptura',
        espaco_frentes: 'Ganhar espaço ou frentes',
        ponto_extra: 'Conquistar ponto extra',
        itens_categorias: 'Incluir itens ou categorias que faltam',
        preco_etiqueta: 'Ajustar preço ou etiqueta',
        vencimento: 'Produtos perto do vencimento',
        relacao_loja: 'Melhorar relação com a loja',
        nenhuma: 'Nenhuma oportunidade no momento'
    };
    const exceptions = { nao_se_aplica: 'Não se aplica', nao_verificado: 'Não foi possível verificar' };
    const maxDescription = 300;
    const validScore = (v) => ([1, 2, 3, 4, 5].includes(v) || Object.hasOwn(exceptions, v));
    const validSelection = (v) => Array.isArray(v) && v.length > 0 && new Set(v).size === v.length &&
        v.every(key => typeof key === 'string' && Object.hasOwn(options, key)) && (!v.includes('nenhuma') || v.length === 1);
    const maxRackTypes = 24;
    const rackModels = ["4C Aramado","5C","6C","7C - G","7C - M","7C - P","8C","Checkout Torre Dupla","Checkout Ultra","Ciranda Torcida","Ilha Quadrada","Lego 4C","Lego 4C Smart","Mini Lego","Modular Torcida","Rack de Amendoim"];
    const otherRack = '__outro__';
    const maxRackName = 60;
    const validRacks = racks => racks === undefined || (
        Array.isArray(racks) && racks.length <= maxRackTypes && racks.every(r =>
            r && typeof r.tipo === 'string' && r.tipo.trim().length > 0 &&
            r.tipo.length <= maxRackName && Number.isInteger(r.quantidade) &&
            r.quantidade >= 1 && r.quantidade <= 999
        )
    );
    const hasRackAnswer = q => Array.isArray(q?.racks) && validRacks(q.racks);
    function refreshRackControls(section) {
        const none = section.querySelector('[data-no-racks]').checked;
        const fields = section.querySelector('[data-rack-fields]');
        fields.hidden = none;
        const rows = [...section.querySelectorAll('[data-rack-row]')];
        section.querySelector('[data-add-rack]').disabled = none || rows.length >= maxRackTypes;
        for (const row of rows) row.querySelector('[data-remove-rack]').hidden = rows.length === 1;
        for (const input of fields.querySelectorAll('input,select')) input.disabled = none || (input.matches('[data-rack-type]') && input.closest('label').hidden);
    }
    function addRackRow(section, rack, focus = false) {
        if (section.querySelectorAll('[data-rack-row]').length >= maxRackTypes) return;
        const row = document.createElement('div');
        row.dataset.rackRow = '';
        row.style.cssText = 'display:flex;flex-wrap:wrap;align-items:end;gap:.55rem;margin:.7rem 0';
        row.innerHTML = '<label style="flex:1 1 10rem;min-width:0"><span class="checkout-help">Modelo</span><select class="checkout-field" data-rack-model style="width:100%"><option value="">Selecione o modelo</option>' +
            rackModels.map(model => '<option>' + model + '</option>').join('') + '<option value="__outro__">Outro</option></select></label>' +
            '<label style="flex:0 0 6rem"><span class="checkout-help">Quantidade</span><input type="number" inputmode="numeric" class="checkout-field" data-rack-qty min="1" max="999" step="1" placeholder="Ex.: 2" style="width:100%"></label>' +
            '<button type="button" class="checkout-field" data-remove-rack aria-label="Remover este tipo de rack">Remover</button>' +
            '<label data-rack-other-label style="flex:1 0 100%" hidden><span class="checkout-help">Nome do outro modelo</span><input type="text" class="checkout-field" data-rack-type maxlength="60" style="width:100%"></label>';
        const model = row.querySelector('[data-rack-model]');
        const tipo = row.querySelector('[data-rack-type]');
        const qty = row.querySelector('[data-rack-qty]');
        const validate = () => {
            const isOther = model.value === otherRack;
            tipo.closest('label').hidden = !isOther;
            tipo.disabled = !isOther;
            tipo.required = isOther;
            model.required = true;
            qty.required = true;
        };
        if (rack) {
            model.value = rackModels.includes(rack.tipo) ? rack.tipo : otherRack;
            if (model.value === otherRack) tipo.value = rack.tipo;
            qty.value = String(rack.quantidade);
        }
        row.addEventListener('input', validate);
        row.addEventListener('change', validate);
        row.querySelector('button').onclick = () => {
            row.remove();
            refreshRackControls(section);
            section.querySelector('[data-add-rack]').focus();
        };
        section.querySelector('[data-rack-rows]').append(row);
        validate();
        refreshRackControls(section);
        if (focus) model.focus();
    }
    function valid(q) {
        return !!q && q.versao === 2 && questions.every(([key]) => validScore(q.notas?.[key])) &&
            validSelection(q.oportunidades) && validRacks(q.racks) && (q.descricao === undefined ||
                (typeof q.descricao === 'string' && q.descricao.length <= maxDescription));
    }
    const rackResetBound = new WeakSet();
    function clearRacks(section, seed = true) {
        if (!section) return;
        section.querySelector('[data-rack-rows]').replaceChildren();
        section.querySelector('[data-no-racks]').checked = false;
        if (seed) addRackRow(section, null);
        else refreshRackControls(section);
    }
    const photoToastTimers = new WeakMap();
    function hidePhotoWarning(shell) {
        const toast = shell?.querySelector('.checkout-photo-toast');
        if (!toast) return;
        clearTimeout(photoToastTimers.get(toast));
        photoToastTimers.delete(toast);
        toast.replaceChildren();
    }
    function showPhotoWarning(shell) {
        const toast = shell?.querySelector('.checkout-photo-toast');
        if (!toast) return false;
        hidePhotoWarning(shell);
        const message = document.createElement('span');
        message.className = 'checkout-photo-toast-message';
        message.textContent = 'Anexe pelo menos uma foto para finalizar o checkout.';
        toast.append(message);
        photoToastTimers.set(toast, setTimeout(() => hidePhotoWarning(shell), 3000));
        return true;
    }
    function render(container) {
        const prefix = container.id;
        const labelText = (number, title) => `<span class="checkout-number">${number}</span><span>${title}</span>`;
        const fields = questions.map(([key, title, prompt, answers], i) => {
            const id = `${prefix}-nota-${key}`;
            return `<div class="checkout-question">
                <label for="${id}" class="checkout-label">${labelText(i + 1, title)}</label>
                <p class="checkout-help" id="${id}-ajuda">${prompt}</p>
                <select id="${id}" name="nota_${key}" required aria-describedby="${id}-ajuda" class="checkout-field">
                    <option value="">Selecione uma resposta</option>${answers.map((label, idx) => `<option value="${idx + 1}">${idx + 1} · ${label}</option>`).join('')}
                    ${Object.entries(exceptions).map(([value, label]) => `<option value="${value}">${label}</option>`).join('')}
                </select>
            </div>`;
        }).join('');
        container.innerHTML = `<section class="checkout-section" aria-label="Execução na loja">
                <h4 class="checkout-section-label">01 / Execução na loja</h4>${fields}
            </section>
            <section class="checkout-section" aria-label="Oportunidades na loja">
                <h4 class="checkout-section-label">02 / Oportunidades</h4>
                <fieldset class="checkout-question" aria-describedby="${prefix}-oportunidades-ajuda">
                    <legend class="checkout-legend"><span class="checkout-label">${labelText(10, 'Que oportunidades você identificou na loja?')}</span></legend>
                    <p id="${prefix}-oportunidades-ajuda" class="checkout-help">Selecione pelo menos uma opção. Pode marcar mais de uma.</p>
                    <div class="checkout-choice-list">${Object.entries(options).map(([value, label]) => `<label class="checkout-choice"><input type="checkbox" name="oportunidades_checkout" value="${value}"><span>${label}</span></label>`).join('')}</div>
                </fieldset>
                <div class="checkout-question">
                    <label for="${prefix}-descricao" class="checkout-label">${labelText(11, 'Descreva o que você viu <span class="checkout-optional">(opcional)</span>')}</label>
                    <textarea name="descricao_checkout" id="${prefix}-descricao" rows="2" maxlength="${maxDescription}" placeholder="Até ${maxDescription} caracteres" class="checkout-field checkout-description"></textarea>
                </div>
            </section>
            <section class="checkout-section" data-rack-section aria-label="Racks no cliente">
                <h4 class="checkout-section-label">03 / Racks no cliente</h4>
                <div class="checkout-question">
                    <p class="checkout-label">${labelText(12, 'Racks no cliente (obrigatório)')}</p>
                    <p class="checkout-help">Selecione o primeiro modelo e preencha a quantidade. Para outros modelos, toque em “Adicionar outro modelo”.</p>
                    <label class="checkout-choice"><input type="checkbox" data-no-racks><span>Não há racks na loja</span></label>
                    <div data-rack-fields>
                        <div data-rack-rows></div>
                        <button type="button" class="checkout-field" data-add-rack style="width:auto;margin-top:.75rem">+ Adicionar outro modelo</button>
                    </div>
                </div>
            </section>`;
        const rackSection = container.querySelector('[data-rack-section]');
        rackSection.querySelector('[data-add-rack]').onclick = () => addRackRow(rackSection, null, true);
        rackSection.querySelector('[data-no-racks]').onchange = () => refreshRackControls(rackSection);
        clearRacks(rackSection);
        const form = container.closest('form');
        if (form && !rackResetBound.has(container)) {
            rackResetBound.add(container);
            form.addEventListener('reset', () => clearRacks(container.querySelector('[data-rack-section]')));
        }
        container.addEventListener('change', event => {
            const target = event.target;
            if (target.name !== 'oportunidades_checkout' || !target.checked) return;
            for (const box of container.querySelectorAll('[name="oportunidades_checkout"]')) {
                if (box !== target && (target.value === 'nenhuma' || box.value === 'nenhuma')) box.checked = false;
            }
        });
    }
    function read(form) {
        const data = new FormData(form);
        const notas = Object.fromEntries(questions.map(([key]) => {
            const value = data.get('nota_' + key);
            return [key, /^[1-5]$/.test(value) ? Number(value) : value || ''];
        }));
        const questionario = { versao: 2, notas, oportunidades: data.getAll('oportunidades_checkout') };
        const descricao = (data.get('descricao_checkout') || '').trim();
        if (descricao) questionario.descricao = descricao;
        const rackSection = form.querySelector('[data-rack-section]');
        if (rackSection?.querySelector('[data-no-racks]').checked) {
            questionario.racks = [];
        } else if (rackSection) {
            const racks = [...rackSection.querySelectorAll('[data-rack-row]')].map(row => {
                const model = row.querySelector('[data-rack-model]').value;
                const tipo = model === otherRack ? row.querySelector('[data-rack-type]').value.trim() : model;
                const input = row.querySelector('[data-rack-qty]');
                return { tipo, quantidade: /^[1-9]\d{0,2}$/.test(input.value) ? Number(input.value) : null };
            });
            if (racks.length) questionario.racks = racks;
        }
        return questionario;
    }
    function fill(form, q) {
        const rackSection = form.querySelector('[data-rack-section]');
        clearRacks(rackSection, false);
        if (!valid(q)) {
            if (rackSection) addRackRow(rackSection, null);
            return;
        }
        for (const [key] of questions) form.elements.namedItem('nota_' + key).value = String(q.notas[key]);
        for (const box of form.querySelectorAll('[name="oportunidades_checkout"]')) box.checked = q.oportunidades.includes(box.value);
        form.elements.namedItem('descricao_checkout').value = q.descricao || '';
        if (rackSection) {
            rackSection.querySelector('[data-no-racks]').checked = q.racks?.length === 0;
            if (q.racks?.length) {
                for (const rack of q.racks) addRackRow(rackSection, rack);
            } else addRackRow(rackSection, null);
            refreshRackControls(rackSection);
        }
    }
    function summary(q) {
        if (!valid(q)) return [];
        return [...questions.map(([key, label, , answers]) => {
            const score = q.notas[key];
            return [label, typeof score === 'number' ? `${score} · ${answers[score - 1]}` : exceptions[score]];
        }), ['Oportunidades', q.oportunidades.map(key => options[key]).join('; ')],
            ...(q.racks ? [['Racks', q.racks.length ? q.racks.map(r => r.tipo + ' × ' + r.quantidade).join('; ') : 'Não há racks']] : [])];
    }
    root.PrimeCheckoutSurvey = { valid, hasRackAnswer, render, read, fill, summary, showPhotoWarning, hidePhotoWarning };
})(window);
