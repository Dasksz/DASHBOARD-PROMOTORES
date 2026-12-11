(function () {
    'use strict';
    const $ = (id) => document.getElementById(id);
    const root = $('checkout-test-dialog');
    const menu = $('user-menu-checkout-test');
    const form = $('checkout-test-form');
    if (!root || !menu || !form || !window.PrimeCheckoutSurvey) return;
    const status = $('checkout-test-status');
    const result = $('checkout-test-result');
    const checkIn = $('checkout-test-checkin');
    const checkout = $('checkout-test-checkout');
    const finish = $('checkout-test-finish');
    const gallery = $('checkout-test-gallery');
    const camera = $('checkout-test-camera');
    const photoCount = $('checkout-test-photo-count');
    let state = null, busy = false, files = [], preparedPhotos = null, started = false;
    let authEpoch = 0;
    const say = (message, error = false) => {
        status.textContent = message;
        status.classList.toggle('text-red-300', error);
    };
    const rpc = async (name, args) => {
        const {data, error} = await window.supabaseClient.rpc(name, args);
        if (error) throw error;
        return data;
    };
    const authorized = data => data?.enabled === true && data.pdv === '999999';
    function renderState() {
        const active = !!state?.visit_id && !state.checkout_at;
        checkIn.hidden = active;
        checkIn.textContent = state?.checkout_at ? 'Iniciar outro check-in de teste' : 'Fazer check-in';
        checkout.hidden = !active;
        result.textContent = active ? 'Visita de teste em andamento.'
            : state?.checkout_at ? `Visita de teste finalizada com ${state.photo_count} foto(s).`
            : 'Aguardando check-in.';
    }
    function resetDraft() {
        form.reset();
        files = [];
        preparedPhotos = null;
        photoCount.textContent = 'Nenhuma foto selecionada';
        form.hidden = true;
    }
    function close() {
        if (!busy && root.open) {
            window.PrimeCheckoutSurvey.hidePhotoWarning(root);
            root.close();
        }
    }
    const errText = err => err?.message || 'Não foi possível concluir. Tente novamente.';
    async function lock(fn) {
        if (busy) return;
        busy = true;
        const buttons = [checkIn,checkout,finish,gallery,camera,$('checkout-test-close')];
        buttons.forEach(x => { x.disabled = true; });
        try { await fn(); } catch (err) { say(errText(err), true); }
        finally { busy = false; buttons.forEach(x => { x.disabled = false; }); }
    }
    async function open() {
        root.showModal();
        $('user-menu-dropdown')?.classList.add('hidden');
        say('Carregando perfil de teste…');
        checkIn.hidden = true; checkout.hidden = true;
        await lock(async () => {
            const current = await rpc('checkout_test_get_v1');
            if (!authorized(current)) {
                menu.hidden = true;
                root.close();
                return;
            }
            if (state?.visit_id !== current.visit_id || current.checkout_at) resetDraft();
            state = current; renderState(); say('');
        });
    }
    async function refreshAvailability(session) {
        const epoch = ++authEpoch;
        menu.hidden = true;
        if (!session?.user?.id) {
            state = null;
            resetDraft();
            if (root.open) root.close();
            return;
        }
        try {
            const data = await rpc('checkout_test_get_v1');
            if (epoch === authEpoch) menu.hidden = !authorized(data);
        } catch (_) { /* No test grant, or not yet published; leave production dashboard unchanged. */ }
    }
    function connect() {
        if (started || !window.supabaseClient?.auth) return false;
        started = true;
        window.supabaseClient.auth.onAuthStateChange((event, session) => {
            if (['INITIAL_SESSION','SIGNED_IN','SIGNED_OUT','USER_UPDATED'].includes(event)) {
                setTimeout(() => refreshAvailability(session), 0);
            }
        });
        return true;
    }
    if (!connect()) document.addEventListener('DOMContentLoaded', () => {
        if (connect()) return;
        let attempts = 0;
        const retry = setInterval(() => { if (connect() || ++attempts >= 15) clearInterval(retry); }, 200);
    }, {once:true});
    window.PrimeCheckoutSurvey.render($('checkout-test-questions'));
    menu.addEventListener('click', open);
    $('checkout-test-close').addEventListener('click', close);
    root.addEventListener('cancel', event => { event.preventDefault(); close(); });
    checkIn.addEventListener('click', () => lock(async () => {
        say('Registrando check-in de teste…');
        // Same device permission check as the field flow; no coordinates are saved for the test PDV.
        if (window.PrimeLocation) {
            try { await window.PrimeLocation.getCurrentPosition(); }
            catch (error) { throw new Error(window.PrimeLocation.message(error)); }
        }
        const next = await rpc('checkout_test_start_v1');
        if (!authorized(next)) throw new Error('Perfil de teste não autorizado.');
        resetDraft(); state = next; renderState(); say('Check-in registrado no perfil de teste.');
    }));
    checkout.addEventListener('click', () => {
        if (!state?.visit_id || state.checkout_at) return;
        form.hidden = false;
        say('');
        form.querySelector('select')?.focus();
    });
    for (const input of [gallery,camera]) {
        input.addEventListener('change', () => {
            const selected = [...input.files];
            input.value = '';
            if (!selected.length) return;
            if (selected.some(f => !f.type.startsWith('image/'))) {
                say('Selecione somente arquivos de imagem.', true); return;
            }
            if (files.length + selected.length > 4) {
                say('Você pode anexar até quatro fotos.', true); return;
            }
            files.push(...selected);
            window.PrimeCheckoutSurvey.hidePhotoWarning(root);
            preparedPhotos = null;
            photoCount.textContent = `${files.length} foto(s) selecionada(s)`;
            say('');
        });
    }
    $('checkout-test-clear-photos').addEventListener('click', () => {
        if (busy) return;
        files = []; preparedPhotos = null;
        photoCount.textContent = 'Nenhuma foto selecionada';
    });
    async function compress(file) {
        let image;
        try {
            image = await createImageBitmap(file);
            const ratio = Math.min(1, 1280 / Math.max(image.width, image.height));
            const canvas = document.createElement('canvas');
            canvas.width = Math.max(1, Math.round(image.width * ratio));
            canvas.height = Math.max(1, Math.round(image.height * ratio));
            const ctx = canvas.getContext('2d');
            if (!ctx) throw Error();
            ctx.drawImage(image,0,0,canvas.width,canvas.height);
            for (const quality of [0.8,0.65,0.5,0.35,0.2]) {
                const blob = await new Promise(resolve => canvas.toBlob(resolve,'image/jpeg',quality));
                if (!blob || blob.size > 250 * 1024) continue;
                const bytes = new Uint8Array(await blob.arrayBuffer());
                let raw = '';
                for (let i=0; i<bytes.length; i+=16384) raw += String.fromCharCode(...bytes.subarray(i,i+16384));
                return btoa(raw);
            }
        } catch (_) { /* Convert low-level image errors to a safe, actionable message. */ }
        finally { image?.close(); }
        throw new Error('Não consegui preparar uma das fotos. Tente outra imagem.');
    }
    form.addEventListener('submit', e => {
        e.preventDefault();
        if (busy || !state?.visit_id || state.checkout_at) return;
        const answers = window.PrimeCheckoutSurvey.read(form);
        if (!window.PrimeCheckoutSurvey.valid(answers)) {
            say('Responda às 10 primeiras perguntas. Na 10, marque pelo menos uma oportunidade.', true);
            form.querySelector('[name="oportunidades_checkout"]')?.focus();
            return;
        }
        if (!files.length) {
            say('');
            window.PrimeCheckoutSurvey.showPhotoWarning(root);
            gallery.focus();
            return;
        }
        window.PrimeCheckoutSurvey.hidePhotoWarning(root);
        const visitId = state.visit_id;
        lock(async () => {
            say('Preparando fotos e finalizando o checkout…');
            if (!preparedPhotos) preparedPhotos = await Promise.all(files.map(compress));
            let gpsAvailable = null;
            if (window.PrimeLocation) {
                try { await window.PrimeLocation.getCurrentPosition(); gpsAvailable = true; }
                catch (_) {
                    if (!window.confirm('A localização não está disponível. Finalizar o checkout de teste mesmo assim?')) {
                        say('Visita de teste ainda em andamento.'); return;
                    }
                    gpsAvailable=false;
                }
            }
            const next = await rpc('checkout_test_finish_v1',{p_visit_id:visitId,p_questionnaire:answers,p_photos:preparedPhotos,p_gps_available:gpsAvailable});
            if (!authorized(next) || !next.checkout_at) throw new Error('Não foi possível confirmar o checkout. Tente novamente.');
            state = next; resetDraft(); renderState(); say('Checkout de teste concluído.');
        });
    });
})();
