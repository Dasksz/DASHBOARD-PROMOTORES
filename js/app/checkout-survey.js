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
    function valid(q) {
        return !!q && q.versao === 2 && questions.every(([key]) => validScore(q.notas?.[key])) &&
            validSelection(q.oportunidades) && (q.descricao === undefined ||
                (typeof q.descricao === 'string' && q.descricao.length <= maxDescription));
    }
    function render(container) {
        const fields = questions.map(([key, title, prompt, answers], i) =>
            `<div class="space-y-1.5"><label for="checkout-nota-${key}" class="block font-semibold text-slate-200">${i + 1}. ${title}</label>
            <p class="text-sm text-slate-400" id="checkout-ajuda-${key}">${prompt}</p>
            <select id="checkout-nota-${key}" name="nota_${key}" required aria-describedby="checkout-ajuda-${key}" class="w-full glass-input border border-slate-600 rounded-lg p-2.5 text-white">
                <option value="">Selecione uma resposta</option>${answers.map((label, idx) => `<option value="${idx + 1}">${idx + 1} · ${label}</option>`).join('')}
                ${Object.entries(exceptions).map(([value, label]) => `<option value="${value}">${label}</option>`).join('')}
            </select></div>`).join('');
        container.innerHTML = `<section class="space-y-4" aria-label="Execução na loja">${fields}</section>
            <section class="space-y-4 border-t border-slate-700 pt-4" aria-label="Oportunidades na loja">
                <fieldset class="space-y-2" aria-describedby="checkout-oportunidades-ajuda">
                    <legend class="font-semibold text-slate-200">10. Que oportunidades você identificou na loja?</legend>
                    <p id="checkout-oportunidades-ajuda" class="text-sm text-slate-400">Selecione pelo menos uma opção. Pode marcar mais de uma.</p>
                    ${Object.entries(options).map(([value, label]) => `<label class="flex items-center gap-2 text-slate-200"><input type="checkbox" name="oportunidades_checkout" value="${value}" class="w-4 h-4 accent-orange-500"><span>${label}</span></label>`).join('')}
                </fieldset>
                <div class="space-y-1.5"><label for="checkout-descricao" class="block font-semibold text-slate-200">11. Descreva o que você viu <span class="font-normal text-slate-400">(opcional)</span></label>
                    <textarea name="descricao_checkout" id="checkout-descricao" rows="2" maxlength="${maxDescription}" placeholder="Até ${maxDescription} caracteres" class="w-full glass-input border border-slate-600 rounded-lg p-2.5 text-white"></textarea>
                </div>
            </section>`;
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
        return questionario;
    }
    function fill(form, q) {
        if (!valid(q)) return;
        for (const [key] of questions) form.elements.namedItem('nota_' + key).value = String(q.notas[key]);
        for (const box of form.querySelectorAll('[name="oportunidades_checkout"]')) box.checked = q.oportunidades.includes(box.value);
        form.elements.namedItem('descricao_checkout').value = q.descricao || '';
    }
    function summary(q) {
        if (!valid(q)) return [];
        return [...questions.map(([key, label, , answers]) => {
            const score = q.notas[key];
            return [label, typeof score === 'number' ? `${score} · ${answers[score - 1]}` : exceptions[score]];
        }), ['Oportunidades', q.oportunidades.map(key => options[key]).join('; ')]];
    }
    root.PrimeCheckoutSurvey = { valid, render, read, fill, summary };
})(window);
