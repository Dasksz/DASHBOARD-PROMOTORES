(function (root) {
    'use strict';
    const flag = 'prime:promoter-test-panel:v2';
    const storageKey = 'sb-prime-promoter-test-v2';
    let main, test, makeTest, testMode = false, busy = false, sequence = 0, expectedId, ownerId, savedMode;
    const $ = id => document.getElementById(id);
    function storage() {
        try { return root.sessionStorage; } catch (_) { return null; }
    }
    function getTest() {
        if (!test) test = makeTest({ storageKey, storage: storage(), persistSession: true, detectSessionInUrl: false });
        return test;
    }
    function use(mainClient, createTest) {
        main = mainClient;
        makeTest = createTest;
        try { savedMode = JSON.parse(storage()?.getItem(flag) || 'null'); } catch (_) { savedMode = null; }
        const idLike = value => typeof value === 'string' && /^[0-9a-f-]{36}$/i.test(value);
        testMode = idLike(savedMode?.owner) && idLike(savedMode?.test) && savedMode.owner !== savedMode.test;
        return testMode ? getTest() : main;
    }
    async function returnToMain() {
        if (busy) return;
        busy = true;
        try {
            if (test) await Promise.race([test.auth.signOut({scope:'local'}), new Promise(resolve => setTimeout(resolve,900))]);
        } catch (_) { /* Always clear the test session from this tab. */ }
        storage()?.removeItem(flag);
        storage()?.removeItem(storageKey);
        // Recreate the original dashboard with its untouched Google session.
        root.location.reload();
    }
    async function enter() {
        if (busy || !expectedId) return;
        const button = $('user-menu-checkout-test');
        busy = true;
        button.disabled = true;
        try {
            const saved = storage();
            if (!saved) throw new Error('O navegador não permite salvar a sessão de teste nesta aba.');
            const {data, error} = await main.functions.invoke('promoter-test-panel', { method: 'POST' });
            if (error || data?.test_id !== expectedId || !data?.access_token || !data?.refresh_token)
                throw new Error('Não foi possível abrir seu perfil de teste. Tente novamente.');
            const session = await getTest().auth.setSession({ access_token: data.access_token, refresh_token: data.refresh_token });
            if (session.error || session.data.user?.id !== expectedId) throw new Error('Não foi possível confirmar o perfil de teste.');
            saved.setItem(flag, JSON.stringify({owner: ownerId, test: expectedId}));
            root.location.reload();
        } catch (error) {
            storage()?.removeItem(storageKey);
            root.showToast?.('error', error.message);
        } finally {
            busy = false;
            button.disabled = false;
        }
    }
    function bind(active) {
        const button = $('user-menu-checkout-test');
        if (!button || !active) return;
        const badge = $('promoter-test-mode-badge');
        if (testMode) {
            button.textContent = 'Voltar ao perfil principal';
            button.hidden = false;
            badge?.classList.remove('hidden');
            button.addEventListener('click', returnToMain);
            badge?.addEventListener('click', returnToMain);
            $('user-menu-logout-btn')?.classList.add('hidden');
            active.auth.onAuthStateChange((event, session) => {
                if (event === 'SIGNED_OUT' || (event === 'INITIAL_SESSION' && !matchesTestSession(session)))
                    setTimeout(returnToMain, 0);
            });
            main.auth.onAuthStateChange((event, session) => {
                if (event === 'SIGNED_OUT' || (['INITIAL_SESSION','SIGNED_IN'].includes(event) && session?.user?.id !== savedMode.owner))
                    setTimeout(returnToMain, 0);
            });
            return;
        }
        button.addEventListener('click', enter);
        active.auth.onAuthStateChange((event, session) => {
            if (!['INITIAL_SESSION','SIGNED_IN','SIGNED_OUT','USER_UPDATED'].includes(event)) return;
            const epoch = ++sequence;
            expectedId = null;
            ownerId = session?.user?.id || null;
            button.hidden = true;
            if (!session?.user?.id) return;
            setTimeout(async () => {
                try {
                    const { data, error } = await main.rpc('promoter_test_panel_context_v2');
                    if (error || epoch !== sequence || data?.mode !== 'owner' || !data.test_id) return;
                    expectedId = data.test_id;
                    button.hidden = false;
                } catch (_) { /* Default remains hidden for other profiles. */ }
            }, 0);
        });
    }
    const matchesTestSession = session => !testMode || session?.user?.id === savedMode?.test;
    root.PrimePromoterTest = Object.freeze({ use, bind, isTestMode: () => testMode, matchesTestSession });
})(window);
