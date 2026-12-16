const FeedVisitas = (() => {
    let isLoading = false;
    let isLoadingMore = false;
    let hasMore = true;
    let currentPage = 0;
    const PAGE_SIZE = 30;
    let observer = null;
    let currentStartBound = null;
    let currentEndBound = null;
    let initialized = false;
    let reloadPending = false;
    let showWithoutPhotos = false;
    let periodPosts = [];
    let monthlyPosts = [];

    // Navigation State
    let showOnlyFavorites = false;
    let flatpickrInstance = null;

    // State Filtros
    let cachedHierarchyMap = null;
    let feedCurrentClientFilter = '';
    let feedCurrentCityFilter = '';
    let feedCurrentFilialFilter = 'all';
    let feedCurrentPromotorFilter = '';
    let feedCurrentCocoordFilter = '';
    let feedAllPosts = [];


    // DOM 
    let container;
    let cardsContainer;
    let loadingIndicator;
    let errorContainer;
    let periodInfo;

    function checkIsManager() {
        const role = (window.userRole || '').trim().toLowerCase();
        const hierarchyRole = typeof window.userHierarchyContext !== 'undefined' && window.userHierarchyContext ? window.userHierarchyContext.role : '';
        const isPromoter = window.userIsPromoter || hierarchyRole === 'promotor' || (typeof window.optimizedData !== 'undefined' && window.optimizedData.promotorMap && window.optimizedData.promotorMap.has((window.userRole || '').trim().toUpperCase()));
        const isAdmin = role === 'adm';
        const isCoord = (hierarchyRole === 'coord' || hierarchyRole === 'cocoord') && !isPromoter;
        const isSup = window.userIsSupervisor || hierarchyRole === 'supervisor' || role === 'supervisor';
        const isManager = isAdmin || isCoord || isSup;
        return { isManager, isAdmin, isCoord, isSup, isPromoter, role, hierarchyRole };
    }

    function init() {
        console.log("Inicializando FeedVisitas Simples...");

        container = document.getElementById('feed-view');
        cardsContainer = document.getElementById('feed-cards-container');
        loadingIndicator = document.getElementById('feed-loading');
        errorContainer = document.getElementById('feed-error-message');
        periodInfo = document.getElementById('feed-period-info');

        if (!container || !cardsContainer || !loadingIndicator || !errorContainer) {
            console.error("FeedVisitas: Elementos HTML base não encontrados!");
            return;
        }

        setupFiltersUI();
        // Always reload when opened to ensure fresh data and check errors
        resetFeed();
        loadFeed();
        initialized = true;

        if (!flatpickrInstance) {
            setupFlatpickr();
        }

        // Setup Favorites Buttons Visibility based on user role
        const { isManager } = checkIsManager();

        if (!isManager) {
            document.getElementById('feed-favorites-btn')?.classList.add('hidden');
            document.getElementById('feed-clear-favorites-btn')?.classList.add('hidden');
        }
    }

    
    function setupFiltersUI() {
        if (initialized) return;
        const toggleBtn = document.getElementById('feed-toggle-filters-btn');
        const panel = document.getElementById('feed-filters-panel');
        const clearBtn = document.getElementById('feed-clear-all-filters-btn');

        if (toggleBtn && panel) {
            toggleBtn.onclick = () => {
                panel.classList.toggle('hidden');
                if (!panel.classList.contains('hidden')) {
                    populateFiltersDropdowns();
                }
            };
        }

        if (clearBtn) {
            clearBtn.onclick = () => {
                feedCurrentClientFilter = '';
                feedCurrentCityFilter = '';
                feedCurrentFilialFilter = 'all';
                feedCurrentPromotorFilter = '';
                feedCurrentCocoordFilter = '';
                updateFiltersUI();
                loadFeed(true);
            };
        }

        const clientInput = document.getElementById('feed-client-filter');
        const cityInput = document.getElementById('feed-city-filter');
        
        if(clientInput) {
            clientInput.addEventListener('input', (e) => { feedCurrentClientFilter = e.target.value.toLowerCase(); checkClearBtn(); updateClientSuggestions(); });
        }
        if(cityInput) {
            cityInput.addEventListener('input', (e) => { feedCurrentCityFilter = e.target.value.toLowerCase(); checkClearBtn(); updateCitySuggestions(); });
        }

        // Setup radio filial
        if(clientInput) {
            clientInput.addEventListener('keydown', (e) => {
                if(e.key === 'Enter') {
                    e.preventDefault();
                    document.getElementById('feed-client-suggestions').classList.add('hidden');
                    loadFeed(true);
                }
            });
        }
        if(cityInput) {
            cityInput.addEventListener('keydown', (e) => {
                if(e.key === 'Enter') {
                    e.preventDefault();
                    document.getElementById('feed-city-suggestions').classList.add('hidden');
                    loadFeed(true);
                }
            });
        }

        document.addEventListener('click', (e) => {
            const clientSugg = document.getElementById('feed-client-suggestions');
            const citySugg = document.getElementById('feed-city-suggestions');
            if (clientSugg && !clientSugg.contains(e.target) && e.target !== clientInput) {
                clientSugg.classList.add('hidden');
            }
            if (citySugg && !citySugg.contains(e.target) && e.target !== cityInput) {
                citySugg.classList.add('hidden');
            }
        });
        const filialSelect = document.getElementById('feed-filial-filter');
        if (filialSelect) filialSelect.onchange = () => {
            feedCurrentFilialFilter = filialSelect.value;
            checkClearBtn();
            loadFeed(true);
        };
        const promoterSelect = document.getElementById('feed-promotor-filter');
        if (promoterSelect) promoterSelect.onchange = () => setPromotorFilter(promoterSelect.value);
        const cocoordSelect = document.getElementById('feed-cocoord-filter');
        if (cocoordSelect) cocoordSelect.onchange = () => {
            feedCurrentCocoordFilter = cocoordSelect.value;
            checkClearBtn();
            loadFeed(true);
        };
        const photosToggle = document.getElementById('feed-show-without-photos');
        if (photosToggle) photosToggle.onchange = () => {
            showWithoutPhotos = photosToggle.checked;
            loadFeed(true);
        };

    }


    function updateClientSuggestions() {
        const suggContainer = document.getElementById('feed-client-suggestions');
        if (!suggContainer) return;

        if (!feedCurrentClientFilter || feedCurrentClientFilter.length < 2) {
            suggContainer.classList.add('hidden');
            return;
        }

        const searchTerm = feedCurrentClientFilter.toLowerCase();
        const suggestions = new Map();

        if (feedAllPosts && feedAllPosts.length > 0) {
            feedAllPosts.forEach(post => {
                if (post.client_code && window.FeedVisitas.clientNamesMap && window.FeedVisitas.clientNamesMap.has(String(post.client_code).trim())) {
                    const cInfo = window.FeedVisitas.clientNamesMap.get(String(post.client_code).trim());
                    const code = String(cInfo.codigo).toLowerCase();
                    const name = String(cInfo.nome).toLowerCase();
                    const cnpj = String(cInfo.cnpj || '').toLowerCase();

                    if (code.includes(searchTerm) || name.includes(searchTerm) || cnpj.includes(searchTerm)) {
                        suggestions.set(cInfo.codigo, cInfo);
                    }
                }
            });
        }

        if (suggestions.size === 0) {
            suggContainer.classList.add('hidden');
            return;
        }

        let html = '';
        const limit = 10;
        let count = 0;
        for (const [code, cInfo] of suggestions.entries()) {
            if (count >= limit) break;

            const displayName = `${cInfo.codigo} - ${cInfo.nome}`;

            html += `<div class="p-3 hover:bg-slate-700 cursor-pointer text-sm text-white border-b border-slate-700/50 last:border-0"
                        onclick="window.FeedVisitas.selectClientSuggestion('${window.escapeHtml(String(cInfo.codigo))}', '${window.escapeHtml(displayName)}')">
                        ${window.escapeHtml(displayName)}
                     </div>`;
            count++;
        }

        suggContainer.innerHTML = html;
        suggContainer.classList.remove('hidden');
    }

    function selectClientSuggestion(code, displayName) {
        const clientInput = document.getElementById('feed-client-filter');
        if (clientInput) clientInput.value = displayName;
        feedCurrentClientFilter = code.toLowerCase();
        document.getElementById('feed-client-suggestions').classList.add('hidden');
        checkClearBtn();
        loadFeed(true);
    }

    function updateCitySuggestions() {
        const suggContainer = document.getElementById('feed-city-suggestions');
        if (!suggContainer) return;

        if (!feedCurrentCityFilter || feedCurrentCityFilter.length < 2) {
            suggContainer.classList.add('hidden');
            return;
        }

        const searchTerm = feedCurrentCityFilter.toLowerCase();
        const suggestions = new Set();

        if (feedAllPosts && feedAllPosts.length > 0) {
            feedAllPosts.forEach(post => {
                let city = '';
                if (post.client_code && window.FeedVisitas.clientNamesMap && window.FeedVisitas.clientNamesMap.has(String(post.client_code).trim())) {
                    const cInfo = window.FeedVisitas.clientNamesMap.get(String(post.client_code).trim());
                    if (cInfo.cidade) city = String(cInfo.cidade);
                } else if (post.respostas && post.respostas.client_city) {
                    city = String(post.respostas.client_city);
                }

                if (city && city.toLowerCase().includes(searchTerm)) {
                    suggestions.add(city.toUpperCase());
                }
            });
        }

        if (suggestions.size === 0) {
            suggContainer.classList.add('hidden');
            return;
        }

        let html = '';
        const limit = 10;
        let count = 0;
        const sortedCities = Array.from(suggestions).sort();

        for (const city of sortedCities) {
            if (count >= limit) break;
            html += `<div class="p-3 hover:bg-slate-700 cursor-pointer text-sm text-white border-b border-slate-700/50 last:border-0"
                        onclick="window.FeedVisitas.selectCitySuggestion('${window.escapeHtml(city)}')">
                        ${window.escapeHtml(city)}
                     </div>`;
            count++;
        }

        suggContainer.innerHTML = html;
        suggContainer.classList.remove('hidden');
    }

    function selectCitySuggestion(city) {
        const cityInput = document.getElementById('feed-city-filter');
        if (cityInput) cityInput.value = city;
        feedCurrentCityFilter = city.toLowerCase();
        document.getElementById('feed-city-suggestions').classList.add('hidden');
        checkClearBtn();
        loadFeed(true);
    }

    function checkClearBtn() {
        const btn = document.getElementById('feed-clear-all-filters-btn');
        if(btn) {
            if(feedCurrentClientFilter || feedCurrentCityFilter || feedCurrentFilialFilter !== 'all' || feedCurrentPromotorFilter || feedCurrentCocoordFilter) {
                btn.classList.remove('hidden');
            } else {
                btn.classList.add('hidden');
            }
        }
    }

    function updateFiltersUI() {
        const clientInput = document.getElementById('feed-client-filter');
        const cityInput = document.getElementById('feed-city-filter');
        if(clientInput) clientInput.value = feedCurrentClientFilter;
        if(cityInput) cityInput.value = feedCurrentCityFilter;

        document.getElementById('feed-filial-filter').value = feedCurrentFilialFilter;
        document.getElementById('feed-promotor-filter').value = feedCurrentPromotorFilter;
        const cocoordSelect = document.getElementById('feed-cocoord-filter');
        if (cocoordSelect) cocoordSelect.value = feedCurrentCocoordFilter;
        checkClearBtn();
    }

    function populateFiltersDropdowns() {
        populateCocoordFilter();
        const select = document.getElementById('feed-promotor-filter');
        if (!select) return;
        const names = new Set();
        for (const h of (window.embeddedData?.hierarchy || [])) {
            if (h.nome_promotor) names.add(h.nome_promotor.trim());
        }
        for (const visit of [...monthlyPosts, ...periodPosts]) {
            const name = promoterName(visit);
            if (name) names.add(name);
        }
        if (feedCurrentPromotorFilter) names.add(feedCurrentPromotorFilter);
        select.replaceChildren(new Option('Todos', ''));
        [...names].sort((a,b) => a.localeCompare(b, 'pt-BR')).forEach(name => select.add(new Option(name, name)));
        select.value = feedCurrentPromotorFilter;
    }

    function cocoordCode(value) {
        return String(value ?? '').trim().toUpperCase();
    }

    function visitCocoordKey(visit) {
        // Prefer the co-coordinator recorded for the visit, not the current assignment.
        return cocoordCode(visit.cod_cocoord) || cocoordCode(visit.hierarchy_cod_cocoord);
    }

    function populateCocoordFilter() {
        const select = document.getElementById('feed-cocoord-filter');
        if (!select) return;
        const knownNames = new Map();
        for (const row of (window.embeddedData?.hierarchy || [])) {
            const key = cocoordCode(row.cod_cocoord);
            const name = String(row.nome_cocoord || '').trim();
            if (key && name) knownNames.set(key, name);
        }
        const labels = new Map();
        for (const visit of [...monthlyPosts, ...periodPosts]) {
            const key = visitCocoordKey(visit);
            if (!key) continue;
            const hierarchyKey = cocoordCode(visit.hierarchy_cod_cocoord);
            const visitName = !hierarchyKey || key === hierarchyKey ? String(visit.nome_cocoord || '').trim() : '';
            const name = visitName || knownNames.get(key);
            if (name || !labels.has(key)) labels.set(key, name || (key.includes('@') ? 'Sem nome cadastrado' : key));
        }
        if (feedCurrentCocoordFilter && !labels.has(feedCurrentCocoordFilter)) {
            labels.set(feedCurrentCocoordFilter, select.selectedOptions[0]?.text || 'Co-coordenador selecionado');
        }
        select.replaceChildren(new Option('Todos', ''));
        [...labels].sort(([keyA, a], [keyB, b]) => a.localeCompare(b, 'pt-BR') || keyA.localeCompare(keyB))
            .forEach(([key, name]) => select.add(new Option(name, key)));
        select.value = feedCurrentCocoordFilter;
    }

    function setPromotorFilter(val) {
        feedCurrentPromotorFilter = val;
        checkClearBtn();
        loadFeed(true);
    }

    function promoterName(visit) {
        return String(visit.hierarchy_nome_promotor || visit.profile_promotor_name || visit.promotor_name || '').trim();
    }

    function photoReferences(answers) {
        if (typeof answers === 'string') {
            try { answers = JSON.parse(answers); } catch (_) { return []; }
        }
        if (!answers || typeof answers !== 'object') return [];
        const refs = [];
        for (const [key,value] of Object.entries(answers)) {
            if (!key.toLowerCase().includes('foto')) continue;
            for (const item of (Array.isArray(value) ? value : [value])) {
                const url = typeof item === 'string' ? item : item?.url;
                if (typeof url === 'string' && url.trim()) refs.push(url);
            }
        }
        return refs;
    }

    function matchesFeedFilters(visit, favorites = false) {
        if (feedCurrentCocoordFilter && visitCocoordKey(visit) !== feedCurrentCocoordFilter) return false;
        if (feedCurrentFilialFilter !== 'all' && String(visit.client_filial || '').padStart(2, '0') !== feedCurrentFilialFilter) return false;
        if (feedCurrentPromotorFilter && promoterName(visit) !== feedCurrentPromotorFilter) return false;
        if (feedCurrentCityFilter && !String(visit.client_cidade || '').toLowerCase().includes(feedCurrentCityFilter)) return false;
        const clientText = `${visit.client_nome || ''} ${visit.client_fantasia || ''} ${visit.client_code || visit.id_cliente || ''} ${window.FeedVisitas.clientNamesMap?.get(String(visit.client_code || '').trim())?.cnpj || ''}`.toLowerCase();
        if (feedCurrentClientFilter && !clientText.includes(feedCurrentClientFilter)) return false;
        if (favorites && showOnlyFavorites && !(visit.favoritado_por || []).includes(window.userId)) return false;
        return true;
    }

    async function loadClientDetails(rows) {
        const codes = [...new Set(rows.map(v => v.client_code).filter(Boolean))];
        const map = window.FeedVisitas.clientNamesMap;
        for (let offset = 0; offset < codes.length; offset += 200) {
            const {data, error} = await window.supabaseClient.from('data_clients')
                .select('codigo_cliente,nomecliente,cnpj_cpf,endereco,rca1,cidade').in('codigo_cliente', codes.slice(offset, offset + 200));
            if (error) throw error;
            for (const c of (data || [])) map.set(String(c.codigo_cliente).trim(), {codigo: c.codigo_cliente, nome: c.nomecliente, cnpj: c.cnpj_cpf, endereco: c.endereco, rca1: c.rca1, cidade: c.cidade});
        }
    }

    async function readVisits(start, end) {
        const rows = new Map();
        for (let offset = 0; ; offset += 500) {
            const { data, error } = await window.supabaseClient.from('view_visitas_expanded')
                .select('*').gte('data_visita', start.toISOString()).lte('data_visita', end.toISOString())
                .order('data_visita', { ascending: false }).order('id', { ascending: false }).range(offset, offset + 499);
            if (error) throw error;
            for (const row of (data || [])) rows.set(String(row.id), row);
            if (!data || data.length < 500) break;
        }
        return [...rows.values()];
    }

    function calculateMonthlyKpis(rows) {
        const clients = new Set(), photos = new Set();
        let totalMs = 0, completed = 0;
        for (const visit of rows) {
            const code = String(visit.client_code || visit.id_cliente || '').trim();
            if (code) {
                clients.add(code);
                if (photoReferences(visit.respostas).length) photos.add(code);
            }
            const start = Date.parse(visit.data_visita), end = Date.parse(visit.checkout_at);
            if (Number.isFinite(start) && Number.isFinite(end) && end >= start) {
                totalMs += window.PrimeVisitTiming?.activeMilliseconds(visit) ?? (end - start);
                completed++;
            }
        }
        return { visits: clients.size, photos: photos.size, averageMinutes: completed ? totalMs / completed / 60000 : null };
    }

    function renderMonthlyKpis() {
        const stats = calculateMonthlyKpis(monthlyPosts.filter(v => matchesFeedFilters(v)));
        document.getElementById('feed-kpi-visits').textContent = stats.visits.toLocaleString('pt-BR');
        document.getElementById('feed-kpi-photos').textContent = stats.photos.toLocaleString('pt-BR');
        document.getElementById('feed-kpi-duration').textContent = stats.averageMinutes === null ? '—' : `${stats.averageMinutes.toLocaleString('pt-BR', {maximumFractionDigits: 1})} min`;
        const month = new Date().toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo', month: 'long', year: 'numeric' });
        document.getElementById('feed-kpi-period').textContent = `Mês atual: ${month} • conforme os filtros de filial, co-coordenador, promotor, cliente e cidade`;
    }

    function resetFeed() {
        currentPage = 0;
        hasMore = true;
        if (cardsContainer) cardsContainer.innerHTML = '';
        feedAllPosts = [];
        if (observer) {
            observer.disconnect();
            observer = null;
        }
        removeLoadingMoreIndicator();
    }

    function removeLoadingMoreIndicator() {
        const loader = document.getElementById('feed-load-more-indicator');
        if (loader) loader.remove();
    }

    function addLoadingMoreIndicator() {
        removeLoadingMoreIndicator();
        if (!cardsContainer) return;
        const loader = document.createElement('div');
        loader.id = 'feed-load-more-indicator';
        loader.className = 'w-full py-6 flex justify-center items-center';
        loader.innerHTML = `<svg class="w-8 h-8 text-[#FF5E00] animate-spin" fill="none" viewBox="0 0 24 24">
                                <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
                                <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                            </svg>`;
        cardsContainer.appendChild(loader);
    }

    function setupObserver() {
        if (!cardsContainer || !hasMore) return;

        // Find the last card
        const cards = cardsContainer.querySelectorAll('.glass-card');
        if (cards.length === 0) return;
        const lastCard = cards[cards.length - 1];

        if (observer) observer.disconnect();

        observer = new IntersectionObserver((entries) => {
            if (entries[0].isIntersecting && !isLoading && !isLoadingMore && hasMore) {
                loadMoreFeed();
            }
        }, {
            root: null,
            rootMargin: '100px',
            threshold: 0.1
        });

        observer.observe(lastCard);
    }

    async function loadMoreFeed() {
        if (isLoading || isLoadingMore || !hasMore) return;
        isLoadingMore = true;
        addLoadingMoreIndicator();

        try {
            currentPage++;
            await fetchFeedData();
        } catch (error) {
            console.error("Erro ao carregar mais posts:", error);
            currentPage--; // Revert
        } finally {
            isLoadingMore = false;
            removeLoadingMoreIndicator();
            setupObserver();
        }
    }


    async function openFavoritesModal() {
        const modal = document.getElementById('feed-favorites-modal');
        const countEl = document.getElementById('feed-favorites-count');
        const viewBtn = document.getElementById('feed-favorites-view-btn');

        if (!modal || !countEl) return;

        countEl.innerHTML = '<span class="text-2xl animate-pulse">⏳</span>';
        modal.classList.remove('hidden');

        try {
            const { count, error } = await window.supabaseClient
                .from('view_visitas_expanded')
                .select('id', { count: 'estimated', head: true })
                .filter('favoritado_por', 'cs', `{${window.userId}}`)
                .gte('data_visita', currentStartBound.toISOString())
                .lte('data_visita', currentEndBound.toISOString())
                .not('respostas', 'is', null)
                .neq('respostas', '""')
                .neq('respostas', '{}')
                .neq('respostas', '[]');

            if (error) throw error;

            countEl.textContent = count || 0;

            if (count === 0) {
                 viewBtn.classList.add('opacity-50', 'cursor-not-allowed');
                 viewBtn.disabled = true;
            } else {
                 viewBtn.classList.remove('opacity-50', 'cursor-not-allowed');
                 viewBtn.disabled = false;
            }
        } catch (e) {
            console.error('Erro ao contar favoritos:', e);
            countEl.textContent = 'Erro';
        }
    }

    function applyFavoritesFilter() {
        showOnlyFavorites = true;
        document.getElementById('feed-favorites-modal').classList.add('hidden');

        document.getElementById('feed-clear-favorites-btn')?.classList.remove('hidden');
        if (document.getElementById('feed-favorites-btn')) {
            document.getElementById('feed-favorites-btn').classList.add('hidden');
        }

        // Remove filters that might be blocking favorites from other promoters
        const isManager = true; // Always allow viewing favorites regardless of role

        loadFeed(true);
    }

    function clearFavoritesFilter() {
        showOnlyFavorites = false;

        const { isManager } = checkIsManager();

        document.getElementById('feed-clear-favorites-btn')?.classList.add('hidden');
        if (isManager) {
            document.getElementById('feed-favorites-btn')?.classList.remove('hidden');
        }

        loadFeed(true);
    }

    async function toggleFavorite(visitId, btnElement) {
        if (!window.userId) return;

        const isCurrentlyFavorite = btnElement.classList.contains('text-yellow-400');
        const originalHtml = btnElement.innerHTML;
        const originalClasses = btnElement.className;

        // Optimistic UI Update
        if (isCurrentlyFavorite) {
            btnElement.classList.remove('text-yellow-400');
            btnElement.classList.add('text-slate-400', 'hover:text-white');
            btnElement.innerHTML = `<svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z"></path></svg>`;
        } else {
            btnElement.classList.add('text-yellow-400');
            btnElement.classList.remove('text-slate-400', 'hover:text-white');
            btnElement.innerHTML = `<svg class="w-5 h-5" fill="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z"></path></svg>`;
        }

        btnElement.classList.add('scale-125', 'transition-transform');
        setTimeout(() => btnElement.classList.remove('scale-125'), 150);

        try {
            // First, fetch current favorites array
            const { data: currentData, error: fetchErr } = await window.supabaseClient
                .from('visitas')
                .select('favoritado_por')
                .eq('id', visitId)
                .single();

            if (fetchErr) throw fetchErr;

            let favArray = currentData.favoritado_por || [];

            if (isCurrentlyFavorite) {
                // Remove my id
                favArray = favArray.filter(id => id !== window.userId);
            } else {
                // Add my id
                if (!favArray.includes(window.userId)) {
                    favArray.push(window.userId);
                }
            }

            const { error: updateErr } = await window.supabaseClient
                .from('visitas')
                .update({ favoritado_por: favArray })
                .eq('id', visitId);

            if (updateErr) throw updateErr;

            // If we are IN "showOnlyFavorites" mode and we just UN-favorited, we might want to refresh or hide the card.
            // For better UX, we'll let it stay until reload, or we can hide it immediately. Let's keep it simple.

        } catch(e) {
            console.error("Erro ao favoritar/desfavoritar:", e);
            // Revert UI on failure
            btnElement.innerHTML = originalHtml;
            btnElement.className = originalClasses;
            window.showToast('error', 'Falha ao atualizar favorito.');
        }
    }

    function showError(msg) {
        if (errorContainer) {
            errorContainer.textContent = msg; // Use textContent to prevent XSS
            errorContainer.classList.remove('hidden');
        }
    }

    function hideError() {
        if (errorContainer) {
            errorContainer.classList.add('hidden');
            errorContainer.textContent = '';
        }
    }

    function getCurrentMonthBounds() {
        const parts = new Intl.DateTimeFormat('en-CA', {timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit'}).formatToParts(new Date());
        const year = Number(parts.find(p => p.type === 'year').value), month = Number(parts.find(p => p.type === 'month').value) - 1;
        return {start: new Date(Date.UTC(year, month, 1, 3)), end: new Date(Date.UTC(year, month + 1, 1, 3) - 1)};
    }

    function getMonthBounds(date) {
        const start = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1, 0, 0, 0, 0));
        const end = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0, 23, 59, 59, 999));
        return { start, end };
    }


    async function setupFlatpickr() {
        try {
            // Buscando datas extremas do BD
            const [{ data: minData }, { data: maxData }] = await Promise.all([
                window.supabaseClient.from('view_visitas_expanded').select('data_visita').order('data_visita', { ascending: true }).limit(1).maybeSingle(),
                window.supabaseClient.from('view_visitas_expanded').select('data_visita').order('data_visita', { ascending: false }).limit(1).maybeSingle()
            ]);

            let minDate = minData && minData.data_visita ? new Date(minData.data_visita) : new Date();
            let maxDate = maxData && maxData.data_visita ? new Date(maxData.data_visita) : new Date();

            // Instanciando Flatpickr
            const input = document.getElementById('feed-date-filter');
            if (input && window.flatpickr) {
                flatpickrInstance = window.flatpickr(input, {
                    mode: "range",
                    minDate: minDate,
                    maxDate: maxDate,
                    dateFormat: "d/m/Y",
                    locale: "pt",
                    disableMobile: "true",
                    closeOnSelect: false,
                    onReady: function(selectedDates, dateStr, instance) {
                        // Adicionar botão de Filtrar
                        const btnContainer = document.createElement('div');
                        btnContainer.className = "flex justify-end p-2 border-t border-slate-700 bg-slate-800 mt-2";
                        btnContainer.innerHTML = `<button type="button" id="feed-flatpickr-filter-btn" class="bg-[#FF5E00] hover:bg-[#CC4A00] text-white font-bold py-1 px-4 rounded text-sm transition-colors focus-visible:ring-2 focus-visible:ring-[#FF5E00] focus-visible:outline-none focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900">Filtrar</button>`;

                        instance.calendarContainer.appendChild(btnContainer);

                        const btn = document.getElementById('feed-flatpickr-filter-btn');
                        btn.addEventListener('click', () => {
                            if (instance.selectedDates.length === 2) {
                                const start = instance.selectedDates[0];
                                const end = instance.selectedDates[1];

                                // Ajustar as horas para o período do dia todo (em UTC para bater com BD)
                                currentStartBound = new Date(Date.UTC(start.getFullYear(), start.getMonth(), start.getDate(), 3, 0, 0, 0));
                                currentEndBound = new Date(Date.UTC(end.getFullYear(), end.getMonth(), end.getDate() + 1, 3, 0, 0, 0) - 1);

                                instance.close();
                                loadFeed(true);
                            } else {
                                window.showToast('warning', 'Selecione um período completo (Data Inicial e Final).');
                            }
                        });
                    }
                });
            }

            // Setando o período inicial no input (Mês Atual)
            if (flatpickrInstance && currentStartBound && currentEndBound) {
                // Ajusta datas UTC para local de volta pro flatpickr exibir correto
                const localStart = new Date(currentStartBound.getTime() + currentStartBound.getTimezoneOffset() * 60000);
                const localEnd = new Date(currentEndBound.getTime() + currentEndBound.getTimezoneOffset() * 60000);
                flatpickrInstance.setDate([localStart, localEnd], false);
            }

        } catch(e) {
            console.error("Erro ao instanciar Flatpickr:", e);
        }

        // Setup Favorites Modal Listeners
        const favBtn = document.getElementById('feed-favorites-btn');
        const favModal = document.getElementById('feed-favorites-modal');
        const favCloseBtn = document.getElementById('feed-favorites-close-btn');
        const favViewBtn = document.getElementById('feed-favorites-view-btn');
        const clearFavBtn = document.getElementById('feed-clear-favorites-btn');

        if (favBtn) favBtn.addEventListener('click', window.FeedVisitas.openFavoritesModal);
        if (favCloseBtn) favCloseBtn.addEventListener('click', () => favModal.classList.add('hidden'));
        if (favViewBtn) favViewBtn.addEventListener('click', window.FeedVisitas.applyFavoritesFilter);
        if (clearFavBtn) clearFavBtn.addEventListener('click', window.FeedVisitas.clearFavoritesFilter);
    }

    async function loadFeed(skipDateCalc = false) {
        if (isLoading) { reloadPending = true; return; }
        isLoading = true;

        resetFeed();
        hideError();
        if (loadingIndicator) loadingIndicator.classList.remove('hidden');
        if (periodInfo) periodInfo.textContent = 'Carregando...';

        try {
            console.log("FeedVisitas: Buscando dados iniciais...");

            if (!skipDateCalc) {
                const bounds = getCurrentMonthBounds();
                currentStartBound = bounds.start;
                currentEndBound = bounds.end;
            }
            
            // Format for display
            if (periodInfo && currentStartBound && currentEndBound) {
                const fd = (d) => d.toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit' });
                periodInfo.textContent = `Período: ${fd(currentStartBound)} até ${fd(currentEndBound)}`;

                if (showOnlyFavorites) {
                     periodInfo.textContent += ` (Apenas Favoritos)`;
                     periodInfo.classList.replace('text-brand-orange', 'text-yellow-400');
                     periodInfo.classList.replace('bg-brand-orange/10', 'bg-yellow-400/10');
                } else {
                     periodInfo.classList.replace('text-yellow-400', 'text-brand-orange');
                     periodInfo.classList.replace('bg-yellow-400/10', 'bg-brand-orange/10');
                }
            }

            for (const id of ['feed-kpi-visits', 'feed-kpi-photos', 'feed-kpi-duration']) document.getElementById(id).textContent = '…';
            const monthBounds = getCurrentMonthBounds();
            periodPosts = await readVisits(currentStartBound, currentEndBound);
            monthlyPosts = currentStartBound.getTime() === monthBounds.start.getTime() && currentEndBound.getTime() === monthBounds.end.getTime()
                ? periodPosts : await readVisits(monthBounds.start, monthBounds.end);
            await loadClientDetails([...periodPosts, ...monthlyPosts]);
            populateFiltersDropdowns();
            renderMonthlyKpis();
            await fetchFeedData();

            if (cardsContainer && cardsContainer.children.length === 0) {
                cardsContainer.innerHTML = `
                    <div class="glass-panel p-8 text-center rounded-2xl border border-slate-700/50">
                        <div class="flex justify-center mb-4">
                            <div class="w-16 h-16 rounded-full bg-slate-800 flex items-center justify-center">
                                <svg class="w-8 h-8 text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"></path>
                                </svg>
                            </div>
                        </div>
                        <p class="text-slate-300 font-medium">Nenhuma visita encontrada neste período.</p>
                        <p class="text-slate-500 text-sm mt-2">Visitas registradas aparecerão aqui.</p>
                    </div>`;
            }

        } catch (error) {
            console.error('FeedVisitas Erro Fatal:', error);
            for (const id of ['feed-kpi-visits', 'feed-kpi-photos', 'feed-kpi-duration']) document.getElementById(id).textContent = '—';
            showError(`Falha ao carregar visitas: ${error.message || 'Erro desconhecido'}`);
        } finally {
            if (loadingIndicator) loadingIndicator.classList.add('hidden');
            isLoading = false;
            if (reloadPending) { reloadPending = false; loadFeed(true); }
        }
    }

    async function fetchFeedData() {
        if (!currentStartBound || !currentEndBound) return;

        if (!cachedHierarchyMap && window.embeddedData && window.embeddedData.hierarchy) {
            cachedHierarchyMap = new Map();
            window.embeddedData.hierarchy.forEach(h => {
                if (h.cod_promotor) {
                    const hCod = String(h.cod_promotor)
                        .trim()
                        .toUpperCase()
                        .normalize('NFD')
                        .replace(/[\u0300-\u036f]/g, "");
                    cachedHierarchyMap.set(hCod, h);
                }
            });
        }

        const from = currentPage * PAGE_SIZE;
        const to = from + PAGE_SIZE - 1;

        const filtered = periodPosts.filter(visit => matchesFeedFilters(visit, true) && (showWithoutPhotos || photoReferences(visit.respostas).length > 0));
        const data = filtered.slice(from, to + 1);
        hasMore = to + 1 < filtered.length;
        const { role, hierarchyRole, isPromoter, isAdmin, isCoord, isSup, isManager } = checkIsManager();
        const isSeller = window.userIsSeller || hierarchyRole === 'vendedor' || hierarchyRole === 'seller';
        if (!data.length) return;

        // Add to global post cache for autocomplete filters
        feedAllPosts = feedAllPosts.concat(data);

        // Fetch client names from data_clients
        window.FeedVisitas.clientNamesMap = window.FeedVisitas.clientNamesMap || new Map();

        const clientNamesMap = window.FeedVisitas.clientNamesMap;

        const uniqueClientCodesSet = new Set();
        for (let i = 0; i < data.length; i++) {
            const c = data[i].client_code;
            if (c) uniqueClientCodesSet.add(c);
        }
        const uniqueClientCodes = Array.from(uniqueClientCodesSet);

        if (uniqueClientCodes.length > 0) {
            try {
                const { data: clientsData } = await window.supabaseClient
                    .from('data_clients')
                    .select('codigo_cliente, nomecliente, cnpj_cpf, endereco, rca1, cidade')
                    .in('codigo_cliente', uniqueClientCodes);

                if (clientsData) {
                    clientsData.forEach(c => {
                        clientNamesMap.set(String(c.codigo_cliente).trim(), {codigo: c.codigo_cliente, nome: c.nomecliente, cnpj: c.cnpj_cpf, endereco: c.endereco, rca1: c.rca1, cidade: c.cidade });
                    });
                }

                // Fetch registered coordinates for these clients
                const { data: coordsData, error: coordsErr } = await window.supabaseClient
                    .from('data_client_coordinates')
                    .select('client_code, lat, lng')
                    .in('client_code', uniqueClientCodes);

                if (coordsData && !coordsErr) {
                    coordsData.forEach(coord => {
                        const cleanCode = String(coord.client_code).trim();
                        if (clientNamesMap.has(cleanCode)) {
                            const existing = clientNamesMap.get(cleanCode);
                            existing.registeredLat = coord.lat;
                            existing.registeredLng = coord.lng;
                            clientNamesMap.set(cleanCode, existing);
                        }
                    });
                }

            } catch (err) {
                console.error("Exceção ao buscar nomes dos clientes:", err);
            }
        }

        // Optimization: Use a DocumentFragment to minimize DOM reflows and repaints during sequential card insertions
        const fragment = document.createDocumentFragment();

        data.forEach(visit => {
                // Extract answers and photos before building the card to check if it should be displayed
                let fotos = [];
                let observacoesTexto = visit.observacao || '';
                let respostasObj = null;
                let respostasCount = 0;

                if (visit.respostas) {
                    try {
                        respostasObj = typeof visit.respostas === 'string' ? JSON.parse(visit.respostas) : visit.respostas;
                    } catch (e) {}
                    
                    if (respostasObj) {
                        observacoesTexto = respostasObj.questionario_checkout?.descricao || respostasObj.observacoes || visit.observacao || '';
                    }

                    // Handling photo array from answers
                    if (respostasObj && typeof respostasObj === 'object') {
                        // Iterate over all answers to extract photos from 'foto' fields AND count actual answers
                        for (const [key, value] of Object.entries(respostasObj)) {
                            if (key.toLowerCase().includes('foto') && value && !Array.isArray(value)) {
                                let url = '';
                                if (typeof value === 'string' && value.startsWith('http')) {
                                    url = value;
                                } else if (typeof value === 'string') {
                                    const { data: urlData } = window.supabaseClient.storage.from('visitas-images').getPublicUrl(value);
                                    url = urlData.publicUrl;
                                    url += '?width=300&quality=50';
                                }

                                if (url) {
                                    let tipo = '';
                                    if (key.toLowerCase().includes('antes')) tipo = 'antes';
                                    if (key.toLowerCase().includes('depois')) tipo = 'depois';

                                    fotos.push({
                                        url: url,
                                        tipo: tipo
                                    });
                                }
                            } else {
                                const chavesOcultas = ['fotos', 'is_off_route', 'observacoes'];
                                if (!chavesOcultas.includes(key) && !key.toLowerCase().includes('foto') && value !== '' && value !== null && value !== undefined) {
                                    respostasCount++;
                                }
                            }
                        }

                        // Also specifically extract photos from 'fotos' array if it exists
                        if (respostasObj.fotos && Array.isArray(respostasObj.fotos)) {
                            respostasObj.fotos.forEach(foto => {
                                let urlStr = '';
                                if (typeof foto === 'string') foto = { url: foto };
                                if (foto && foto.url && typeof foto.url === 'string') {
                                    if (foto.url.startsWith('http')) {
                                        urlStr = foto.url;
                                    } else {
                                        const { data: urlData } = window.supabaseClient.storage.from('visitas-images').getPublicUrl(foto.url);
                                        urlStr = urlData.publicUrl;
                                        urlStr += '?width=300&quality=50';
                                    }
                                }
                                if (urlStr) {
                                    fotos.push({
                                        url: urlStr,
                                        tipo: foto.tipo || ''
                                    });
                                }
                            });
                        }
                    }
                }

                // Filter 1: Only show visits with photos or valid answers
                // The database query already filters out empty/null respostas,
                // but this check handles edge cases like '{"is_off_route": true}'
                // where the DB sends the object but the UI should ignore it.
                if (!showWithoutPhotos && fotos.length === 0) {
                    return; // Skip this visit
                }

                const card = document.createElement('div');
                card.className = 'glass-card rounded-xl shadow-lg border border-slate-700/50 hover:border-slate-600 transition-colors animate-fade-in-up max-w-xl mx-auto w-full overflow-hidden flex flex-col';

                // Try to resolve client info from fetched data_clients map, fallback to code
                
                // Enriched attributes from view_visitas_expanded
                let clientInfo = null;
                let clientCity = visit.client_cidade || '';
                let clientCnpj = '';
                let clientFilial = visit.client_filial || '';

                if (visit.client_code) {
                    const cleanCode = String(visit.client_code).trim();
                    if (clientNamesMap.has(cleanCode) && clientNamesMap.get(cleanCode)) {
                        const cached = clientNamesMap.get(cleanCode);
                        clientInfo = {
                            ...cached,
                            latitude: visit.latitude,
                            longitude: visit.longitude,
                            registeredLat: cached.registeredLat,
                            registeredLng: cached.registeredLng
                        };
                        clientCnpj = clientInfo.cnpj || '';
                        if (!clientCity) clientCity = clientInfo.cidade || '';
                    }
                }

                let clientName = visit.client_fantasia || visit.client_nome || (clientInfo ? clientInfo.nome : '') || (visit.client_code ? `Cód: ${visit.client_code}` : 'Cliente Desconhecido');
                let promotorName = visit.hierarchy_nome_promotor || visit.profile_promotor_name || visit.promotor_name || (visit.profiles ? visit.profiles.name : 'Promotor');

                // --- FEED FILTERS (In-memory fallback & Client/City text search) ---
                if (feedCurrentClientFilter) {
                    const searchStr = `${clientName} ${visit.client_code || ''} ${clientCnpj}`.toLowerCase();
                    if (!searchStr.includes(feedCurrentClientFilter)) return;
                }

                if (feedCurrentCityFilter) {
                    if (!clientCity.toLowerCase().includes(feedCurrentCityFilter)) return;
                }

                if (feedCurrentPromotorFilter) {
                    const matchPromoter = (
                        (visit.hierarchy_nome_promotor && visit.hierarchy_nome_promotor === feedCurrentPromotorFilter) ||
                        (visit.profile_promotor_name && visit.profile_promotor_name === feedCurrentPromotorFilter) ||
                        (promotorName === feedCurrentPromotorFilter)
                    );
                    if (!matchPromoter) return;
                }

                if (feedCurrentFilialFilter && feedCurrentFilialFilter !== 'all') {
                    if (clientFilial && String(clientFilial).padStart(2, '0') !== String(feedCurrentFilialFilter)) return;
                }

                let avatarUrl = visit.profiles ? visit.profiles.avatar_url : null;
                let avatarHtml = '';

                if (avatarUrl) {
                    avatarHtml = `<img src="${avatarUrl}" class="w-8 h-8 rounded-full object-cover border border-slate-700 mr-2 flex-shrink-0" alt="Avatar">`;
                } else {
                    const initials = promotorName.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase();
                    // Generate a random background color based on name
                    const colors = ['bg-red-500', 'bg-blue-500', 'bg-green-500', 'bg-yellow-500', 'bg-purple-500', 'bg-pink-500', 'bg-indigo-500', 'bg-teal-500'];
                    const colorIndex = promotorName.length % colors.length;
                    const bgColor = colors[colorIndex];

                    avatarHtml = `
                        <div class="w-8 h-8 rounded-full ${bgColor} border border-slate-700 flex items-center justify-center text-white text-xs font-bold mr-2 flex-shrink-0">
                            ${initials}
                        </div>
                    `;
                }

                // --- NOVO: Lógica para buscar Vendedor, Supervisor e Co-coordenador ---
                let nomeVendedor = '-';
                let nomeSupervisor = '-';
                let nomeCoCoordenador = '-';
                
                try {
                    const clientCodeForLookup = visit.client_code ? String(visit.client_code).trim() : '';

                    // 1. Vendedor (Manteve-se a lógica original baseada no RCA1 do cliente)
                    if (clientInfo && clientInfo.rca1) {
                        const rca = String(clientInfo.rca1).trim();
                        if (window.maps && window.maps.vendedores && window.maps.vendedores.has(rca)) {
                            nomeVendedor = window.maps.vendedores.get(rca) || '-';
                        }
                    }
                    
                    if (clientCodeForLookup) {
                        // 2. Supervisor (Baseado na venda mais recente do cliente)
                        let mostRecentSale = null;
                        let maxDateValue = -Infinity;

                        const parseSaleDate = (val) => {
                            if (!val) return -Infinity;
                            if (val instanceof Date) return val.getTime();
                            if (typeof val === 'number') {
                                if (val < 1000000) {
                                    // Excel serial date (e.g. 45300) -> Convert to ms timestamp
                                    const ts = Math.round((val - 25569) * 86400 * 1000);
                                    return ts + new Date(ts).getTimezoneOffset() * 60000;
                                }
                                return val; // Already a timestamp
                            }
                            if (typeof val === 'string') {
                                // Tenta converter datas do tipo DD/MM/YYYY
                                if (val.includes('/')) {
                                    const parts = val.split('/');
                                    if (parts.length === 3) {
                                        // Assume DD/MM/YYYY
                                        const d = new Date(parts[2], parts[1] - 1, parts[0]);
                                        if (!isNaN(d.getTime())) return d.getTime();
                                    }
                                }
                                val = val.replace(' ', 'T').replace('+00', 'Z');
                            }
                            const d = new Date(val);
                            return isNaN(d.getTime()) ? -Infinity : d.getTime();
                        };

                        const checkSales = (salesData) => {
                            if (!salesData) return;

                            // Tratar formato colunar (window.embeddedData.isColumnar === true)
                            if (window.embeddedData && window.embeddedData.isColumnar && Array.isArray(salesData) && salesData.length > 0 && Array.isArray(salesData[0])) {
                                // Encontrar os índices das colunas relevantes
                                const headers = salesData.map(col => String(col[0] || '').toUpperCase());
                                const codCliIdx = headers.findIndex(h => h === 'CODCLI' || h === 'COD_CLI');
                                const codSupIdx = headers.findIndex(h => h === 'CODSUPERVISOR' || h === 'COD_SUPERVISOR');
                                const dtPedIdx = headers.findIndex(h => h === 'DTPED' || h === 'DT_PED');

                                if (codCliIdx !== -1 && codSupIdx !== -1 && dtPedIdx !== -1) {
                                    const codCliArr = salesData[codCliIdx];
                                    const codSupArr = salesData[codSupIdx];
                                    const dtPedArr = salesData[dtPedIdx];

                                    const len = codCliArr.length;
                                    for (let i = 1; i < len; i++) {
                                        const codCli = codCliArr[i];
                                        if (codCli !== undefined && codCli !== null && String(codCli).trim() === clientCodeForLookup) {
                                            const codSup = codSupArr[i];
                                            if (codSup !== undefined && codSup !== null && String(codSup).trim() !== '') {
                                                const dtPed = dtPedArr[i];
                                                const dValue = parseSaleDate(dtPed);
                                                if (dValue > maxDateValue) {
                                                    maxDateValue = dValue;
                                                    mostRecentSale = {
                                                        CODSUPERVISOR: codSup
                                                    };
                                                }
                                            }
                                        }
                                    }
                                }
                            } else if (Array.isArray(salesData)) {
                                // Formato array de objetos padrão
                                for (let i = 0; i < salesData.length; i++) {
                                    const s = salesData[i];
                                    if (!s) continue;

                                    const codCli = s.CODCLI !== undefined ? s.CODCLI : (s.codcli !== undefined ? s.codcli : (s.cod_cli !== undefined ? s.cod_cli : s.COD_CLI));
                                    const codSup = s.CODSUPERVISOR !== undefined ? s.CODSUPERVISOR : (s.codsupervisor !== undefined ? s.codsupervisor : (s.cod_supervisor !== undefined ? s.cod_supervisor : s.COD_SUPERVISOR));
                                    const dtPed = s.DTPED !== undefined ? s.DTPED : (s.dtped !== undefined ? s.dtped : (s.dt_ped !== undefined ? s.dt_ped : s.DT_PED));

                                    if (codCli !== undefined && codCli !== null && String(codCli).trim() === clientCodeForLookup && codSup !== undefined && codSup !== null && String(codSup).trim() !== '') {
                                        const dValue = parseSaleDate(dtPed);
                                        if (dValue > maxDateValue) {
                                            maxDateValue = dValue;
                                            mostRecentSale = {
                                                CODSUPERVISOR: codSup
                                            };
                                        }
                                    }
                                }
                            }
                        };

                        if (window.embeddedData) {
                            checkSales(window.embeddedData.detailed);
                            checkSales(window.embeddedData.history);
                        }

                        if (mostRecentSale && mostRecentSale.CODSUPERVISOR) {
                            const codSup = String(mostRecentSale.CODSUPERVISOR).trim();
                            // 1. Tentar mapeamento do window.maps
                            if (window.maps && window.maps.supervisores && window.maps.supervisores.has(codSup)) {
                                nomeSupervisor = window.maps.supervisores.get(codSup);
                            } 
                            // 2. Tentar raw window.embeddedData.dim_supervisores (onde os dados estão disponíveis desde o init)
                            else if (window.embeddedData && window.embeddedData.dim_supervisores && Array.isArray(window.embeddedData.dim_supervisores)) {
                                const dimSup = window.embeddedData.dim_supervisores.find(s => {
                                    const c = s.codigo !== undefined ? s.codigo : (s.CODIGO !== undefined ? s.CODIGO : (s.codigo_supervisor !== undefined ? s.codigo_supervisor : s.CODIGO_SUPERVISOR));
                                    return c !== undefined && c !== null && String(c).trim() === codSup;
                                });
                                if (dimSup) {
                                    nomeSupervisor = dimSup.nome || dimSup.NOME || dimSup.nome_supervisor || dimSup.NOME_SUPERVISOR || '-';
                                }
                            }
                        }
                        
                        // 3. Co-coordenador (Baseado na tabela data_client_promoters e data_hierarchy)
                        if (window.embeddedData && window.embeddedData.clientPromotersMap && window.embeddedData.hierarchy) {
                            let promoterRow = null;
                            const matches = window.embeddedData.clientPromotersMap.get(normalizeKey(clientCodeForLookup));
                            if (matches && matches.length > 0) promoterRow = matches[0];
                            
                            if (promoterRow && promoterRow.promoter_code) {
                                // Normaliza o promoter_code
                                const normalizedPromoterCode = String(promoterRow.promoter_code)
                                    .trim()
                                    .toUpperCase()
                                    .normalize('NFD')
                                    .replace(/[\u0300-\u036f]/g, "");

                                const hierarquiaRow = cachedHierarchyMap ? cachedHierarchyMap.get(normalizedPromoterCode) : null;

                                if (hierarquiaRow) {
                                    nomeCoCoordenador = hierarquiaRow.nome_cocoord || hierarquiaRow.cod_cocoord || '-';
                                }
                            }
                        }
                    }
                    
                    // Pegar apenas o primeiro nome para não quebrar a linha
                    const pVendedor = nomeVendedor !== '-' ? nomeVendedor.split(' ')[0] : '-';
                    const pSupervisor = nomeSupervisor !== '-' ? nomeSupervisor.split(' ')[0] : '-';
                    const pCoCoordenador = nomeCoCoordenador !== '-' ? nomeCoCoordenador.split(' ')[0] : '-';
                    
                    // Formatar string secundária
                    var secondaryInfoHtml = `
                        <div class="w-full flex items-center text-[10px] text-slate-400 font-medium tracking-wide truncate mt-0.5">
                            Coord.: ${window.escapeHtml(pCoCoordenador)} <span class="mx-1 text-slate-600">•</span> Sup.: ${window.escapeHtml(pSupervisor)} <span class="mx-1 text-slate-600">•</span> Vend.: ${window.escapeHtml(pVendedor)}
                        </div>
                    `;
                } catch (e) {
                    console.error('Erro ao resolver info secundaria do feed', e);
                    var secondaryInfoHtml = '';
                }
                // ----------------------------------------------------------------------


                // Adjust date to BRT timezone manually
                let visitDate = new Date(visit.data_visita || visit.created_at);
                visitDate = new Date(visitDate.getTime() - (3 * 60 * 60 * 1000));

                const formattedDate = visitDate.getUTCDate().toString().padStart(2, '0') + '/' +
                                     (visitDate.getUTCMonth() + 1).toString().padStart(2, '0') + '/' +
                                     visitDate.getUTCFullYear() + ' ' +
                                     visitDate.getUTCHours().toString().padStart(2, '0') + ':' +
                                     visitDate.getUTCMinutes().toString().padStart(2, '0');

                // status badge
                let statusHtml = '';
                if (visit.status === 'APPROVED') {
                    statusHtml = '<svg class="w-4 h-4 text-emerald-500" fill="none" stroke="currentColor" viewBox="0 0 24 24" title="Aprovada"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"></path></svg>';
                } else if (visit.status === 'REJECTED') {
                    statusHtml = '<svg class="w-4 h-4 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24" title="Rejeitada"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"></path></svg>';
                } else {
                    statusHtml = '<svg class="w-4 h-4 text-amber-500" fill="none" stroke="currentColor" viewBox="0 0 24 24" title="Pendente"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"></path></svg>';
                }

                // Answers and photos were already extracted above for filtering.


                // Building the horizontal carousel HTML
                let fotosHtml = '';
                if (fotos.length > 0) {
                    const carouselId = 'carousel-' + visit.id;
                    fotosHtml += `<div class="relative w-full group">`;

                    // The scroll container
                    fotosHtml += `<div id="${carouselId}" class="flex overflow-x-auto snap-x snap-mandatory w-full bg-slate-900 border-y border-slate-800 scroll-smooth" style="scrollbar-width: none;" onscroll="window.FeedVisitas.updateCarouselIndicator('${carouselId}', ${fotos.length})">`;

                    fotos.forEach((foto, index) => {
                        const url = foto.url;
                        if (!url) return;

                        const tipo = (foto.tipo || '').toLowerCase();
                        let badgeHtml = '';
                        if (tipo === 'antes' || tipo === 'depois') {
                            const badgeText = tipo === 'antes' ? 'ANTES' : 'DEPOIS';
                            badgeHtml = `
                                <div class="absolute bottom-2 left-2 z-20 px-2 py-1 rounded text-[10px] font-bold text-white tracking-wider"
                                     style="background-color: rgba(255, 94, 0, 0.7); backdrop-filter: blur(4px);">
                                    ${badgeText}
                                </div>
                            `;
                        }

                        const locationBtnHtml = `
                            <button onclick="window.FeedVisitas.openLocationModal(${visit.id})" class="absolute top-2 right-2 z-20 bg-black/50 hover:bg-[#FF5E00] text-white p-1.5 rounded-full backdrop-blur-sm transition-colors border border-white/20 shadow-lg focus-visible:ring-2 focus-visible:ring-[#FF5E00] focus-visible:outline-none focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900" title="Ver Localização" aria-label="Ver Localização">
                                <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"></path>
                                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"></path>
                                </svg>
                            </button>
                        `;


                        let originalUrl = url;
                        try {
                            const u = new URL(url);
                            u.searchParams.delete('width');
                            u.searchParams.delete('height');
                            u.searchParams.delete('quality');
                            u.searchParams.set('width', '800');
                            u.searchParams.set('quality', '80');
                            originalUrl = u.toString();
                        } catch(e) {
                            originalUrl = url.split('?')[0] + '?width=800&quality=80';
                        }

                        fotosHtml += `
                            <div class="relative flex-none min-w-full aspect-square overflow-hidden snap-center bg-slate-800 flex items-center justify-center text-slate-500 cursor-pointer group/img" onclick="window.FeedVisitas.scrollCarousel('${carouselId}', 1)">
                                <img src="${url}" class="w-full h-full object-cover absolute inset-0 z-10 transition-transform duration-500 group-hover/img:scale-105" loading="lazy" alt="Foto da Visita" onerror="this.onerror=null; this.parentElement.classList.add('image-error'); this.style.display='none'; this.nextElementSibling.classList.remove('hidden'); this.nextElementSibling.classList.add('flex');">
                                <div class="absolute inset-0 z-15 bg-black/0 group-hover/img:bg-black/10 transition-colors pointer-events-none"></div>

                                <button onclick="window.FeedVisitas.openImageModal('${originalUrl}'); event.stopPropagation();" class="absolute bottom-2 right-2 z-20 bg-black/50 hover:bg-[#FF5E00] text-white p-2 rounded-full backdrop-blur-sm transition-all opacity-0 group-hover/img:opacity-100 shadow-lg border border-white/20 focus-visible:ring-2 focus-visible:ring-[#FF5E00] focus-visible:outline-none focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900" title="Ver imagem original" aria-label="Ver imagem original">
                                    <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0zM10 7v3m0 0v3m0-3h3m-3 0H7"></path></svg>
                                </button>

                                <div class="hidden z-0 flex-col items-center justify-center text-xs text-slate-500 gap-2">
                                    <i class="fas fa-image text-2xl mb-1"></i>
                                    <span>Imagem indisponível</span>
                                </div>
                                ${badgeHtml}
                                ${locationBtnHtml}
                            </div>
                        `;
                    });
                    fotosHtml += `</div>`;

                    if (fotos.length > 1) {
                        // Left Arrow
                        fotosHtml += `
                            <button onclick="window.FeedVisitas.scrollCarousel('${carouselId}', -1); event.stopPropagation();" class="absolute left-2 top-1/2 -translate-y-1/2 z-30 bg-black/40 hover:bg-black/70 text-white p-2 rounded-full backdrop-blur-sm transition-colors opacity-0 group-hover:opacity-100 touch-pan-y focus-visible:ring-2 focus-visible:ring-[#FF5E00] focus-visible:outline-none focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900" style="opacity: 0.8;" aria-label="Anterior">
                                <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 19l-7-7 7-7"></path></svg>
                            </button>
                        `;
                        // Right Arrow
                        fotosHtml += `
                            <button onclick="window.FeedVisitas.scrollCarousel('${carouselId}', 1); event.stopPropagation();" class="absolute right-2 top-1/2 -translate-y-1/2 z-30 bg-black/40 hover:bg-black/70 text-white p-2 rounded-full backdrop-blur-sm transition-colors opacity-0 group-hover:opacity-100 touch-pan-y focus-visible:ring-2 focus-visible:ring-[#FF5E00] focus-visible:outline-none focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900" style="opacity: 0.8;" aria-label="Próximo">
                                <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7"></path></svg>
                            </button>
                        `;
                        // Counter Badge
                        fotosHtml += `
                            <div id="${carouselId}-indicator" class="absolute top-2 right-2 z-20 bg-black/60 text-white text-xs font-bold px-2 py-1 rounded-full backdrop-blur-sm tracking-widest shadow-lg opacity-0 transition-opacity duration-300 pointer-events-none">
                                1 / ${fotos.length}
                            </div>
                        `;
                    }

                    fotosHtml += `</div>`;
                }

                // Building answers summary (like Instagram captions)
                let resumoRespostasHtml = '';
                if (respostasObj && typeof respostasObj === 'object') {
                    const chavesOcultas = ['fotos', 'is_off_route', 'observacoes'];
                    let respostasFormatadas = [];
                    const checkoutSummary = window.PrimeCheckoutSurvey?.summary(respostasObj.questionario_checkout) || [];
                    const oldSurveyKeys = ['estado_gondola', 'tipo_rack', 'tem_secao', 'tem_checkout', 'tem_correlatos_bebidas',
                        'tem_correlatos_molho', 'tem_correlatos_biscoito', 'tem_ilha', 'tem_ponto_extra'];
                    for (const [key, value] of Object.entries(respostasObj)) {
                        if (key === 'questionario_checkout' || (checkoutSummary.length && oldSurveyKeys.includes(key))) continue;
                        // Ignorar chaves ocultas e fotos
                        if (chavesOcultas.includes(key) || key.toLowerCase().includes('foto')) continue;
                        
                        // Ignore empty strings
                        if (value === '' || value === null || value === undefined) continue;

                        let label = key.replace(/_/g, ' ').replace(/([A-Z])/g, ' $1').trim();
                        // Capitalize each word for label
                        label = label.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ');
                        
                        let valStr = window.escapeHtml(String(value));
                        if (valStr.toLowerCase() === 'true' || valStr.toLowerCase() === 'sim') {
                            valStr = '<span class="text-green-400">Sim</span>';
                        } else if (valStr.toLowerCase() === 'false' || valStr.toLowerCase() === 'nao' || valStr.toLowerCase() === 'não') {
                            valStr = '<span class="text-red-400">Não</span>';
                        } else {
                            valStr = `<span class="text-slate-200">${valStr}</span>`;
                        }

                        respostasFormatadas.push(`<div class="flex justify-between items-center py-1 border-b border-slate-700/30 last:border-0"><span class="text-slate-400 text-xs font-medium">${window.escapeHtml(label)}:</span> <span class="text-xs font-semibold">${valStr}</span></div>`);
                    }

                    for (const [label, value] of checkoutSummary) {
                        respostasFormatadas.push(`<div class="flex justify-between items-start gap-3 py-1 border-b border-slate-700/30"><span class="text-slate-400 text-xs font-medium">${window.escapeHtml(label)}:</span> <span class="text-right text-slate-200 text-xs font-semibold">${window.escapeHtml(value)}</span></div>`);
                    }
                    if (respostasFormatadas.length > 0) {
                        resumoRespostasHtml = `
                            <div class="mt-2">
                                <button onclick="window.FeedVisitas.toggleResumo(this, '${visit.id}')" class="text-sm text-slate-400 font-medium hover:text-slate-200 transition-colors cursor-pointer inline-flex items-center gap-1 focus-visible:ring-2 focus-visible:ring-[#FF5E00] focus-visible:outline-none focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900">
                                    <span>Mais</span>
                                    <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7"></path></svg>
                                </button>
                                <div id="resumo-visita-${visit.id}" class="hidden mt-2 bg-slate-800/50 rounded-lg p-3 border border-slate-700/50 transition-all duration-300">
                                    ${respostasFormatadas.join('')}
                                </div>
                            </div>
                        `;
                    }
                }

                window.FeedVisitas.clientCache = window.FeedVisitas.clientCache || {};
                window.FeedVisitas.clientCache[visit.id] = {
                    ...(clientInfo || {}), nome: clientName, codigo: visit.client_code || visit.id_cliente,
                    cidade: clientCity, latitude: visit.latitude, longitude: visit.longitude,
                    checkoutLatitude: visit.checkout_latitude, checkoutLongitude: visit.checkout_longitude,
                    checkinAt: visit.data_visita || visit.created_at, checkoutAt: visit.checkout_at,
                    checkinAccuracy: visit.checkin_accuracy, checkoutAccuracy: visit.checkout_accuracy,
                    registeredLat: visit.client_latitude ?? clientInfo?.registeredLat,
                    registeredLng: visit.client_longitude ?? clientInfo?.registeredLng
                };

                let dotsHtml = '';
                if (fotos.length > 1) {
                    const dotsArray = Array.from({ length: fotos.length }).map((_, i) => 
                        `<div class="w-1.5 h-1.5 rounded-full carousel-dot ${i === 0 ? 'bg-blue-500' : 'bg-slate-600'} transition-colors duration-300"></div>`
                    ).join('');
                    dotsHtml = `<div id="carousel-${visit.id}-dots" class="flex justify-center items-center gap-1.5 flex-1">${dotsArray}</div>`;
                }

                card.innerHTML = `
                    <div class="p-3 flex flex-col gap-1 border-b border-slate-700/50">
                        <div class="flex items-center gap-2 min-w-0">
                            ${avatarHtml}
                            <div class="flex flex-col min-w-0 flex-1">
                                <p class="text-sm font-bold text-white truncate w-full" title="${window.escapeHtml(promotorName)}">${window.escapeHtml(promotorName)}</p>
                                <span class="text-xs text-[#FF5E00] font-medium truncate w-full" title="${window.escapeHtml(clientName)}">${window.escapeHtml(clientName)}</span>
                            </div>
                        </div>
                        ${secondaryInfoHtml}
                    </div>
                    ${fotosHtml}
                    <button type="button" onclick="window.FeedVisitas.openLocationModal(${visit.id})" class="mx-4 my-3 px-3 py-2 rounded-lg border border-slate-700 text-sm text-slate-300 hover:text-white hover:border-orange-500 focus-visible:ring-2 focus-visible:ring-orange-500" aria-label="Ver localização da visita">Ver localização no mapa</button>
                    <div class="px-4 pt-3 pb-4 flex flex-col gap-2">
                        <!-- Linha 1: Favorito (Esquerda), Dots (Centro), Status (Direita) -->
                        <div class="flex items-center justify-between w-full h-8">
                            <!-- Esquerda: Favorito -->
                            <div class="flex-1 flex justify-start">
                                ${isManager && window.userId ? `
                                <button onclick="window.FeedVisitas.toggleFavorite('${visit.id}', this)" class="p-1 rounded-full transition-all hover:bg-slate-800/50 ${(visit.favoritado_por || []).includes(window.userId) ? 'text-yellow-400 scale-110' : 'text-slate-400 hover:text-white'} focus-visible:ring-2 focus-visible:ring-[#FF5E00] focus-visible:outline-none focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900" title="Favoritar" aria-label="Favoritar visita">
                                    <svg class="w-6 h-6" ${(visit.favoritado_por || []).includes(window.userId) ? 'fill="currentColor"' : 'fill="none"'} stroke="currentColor" viewBox="0 0 24 24">
                                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z"></path>
                                    </svg>
                                </button>
                                ` : '<div></div>'}
                            </div>

                            <!-- Centro: Dots -->
                            ${dotsHtml}

                            <!-- Direita: Status -->
                            <div class="flex-1 flex justify-end">
                                ${statusHtml}
                            </div>
                        </div>

                        <!-- Linha 2: Data -->
                        <div class="w-full mt-1">
                            <div class="text-[11px] text-slate-400 font-medium">Check-in: ${formattedDate}</div>
                            <div class="text-[11px] text-slate-400 font-medium">Checkout: ${visit.checkout_at && Number.isFinite(Date.parse(visit.checkout_at)) ? new Date(visit.checkout_at).toLocaleString('pt-BR', {timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit'}) : 'Não registrado'}</div>
                            ${visit.checkout_at && visit.respostas?.[window.PrimeVisitTiming?.key] ? `<div class="text-[11px] text-slate-400 font-medium">Tempo ativo: ${window.PrimeVisitTiming?.formatClock(window.PrimeVisitTiming.activeMilliseconds(visit)) || '—'}</div>` : ''}
                        </div>

                        ${observacoesTexto && (isManager || isSeller || String(visit.profiles?.role).toUpperCase() === String(window.userRole || '').toUpperCase()) ? `<div class="text-sm text-slate-300 leading-relaxed mt-2"><span class="font-medium text-white">Obs:</span> ${window.escapeHtml(observacoesTexto)}</div>` : ''}
                        ${(isManager || isSeller || String(visit.profiles?.role).toUpperCase() === String(window.userRole || '').toUpperCase()) ? resumoRespostasHtml : ''}
                    </div>
                `;
                fragment.appendChild(card);
        });

        if (cardsContainer) {
            cardsContainer.appendChild(fragment);
        }

        setupObserver();
    }

    function validCoordinates(lat, lng) {
        return lat !== null && lat !== undefined && lat !== '' && lng !== null && lng !== undefined && lng !== '' && Number.isFinite(Number(lat)) && Number.isFinite(Number(lng)) && Math.abs(Number(lat)) <= 90 && Math.abs(Number(lng)) <= 180;
    }

    function distanceMeters(a, b) {
        const rad = n => n * Math.PI / 180;
        const dLat = rad(b.lat - a.lat), dLng = rad(b.lng - a.lng);
        const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
        return 6371000 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(Math.max(0, 1 - h)));
    }

    async function openLocationModal(visitId) {
        const info = FeedVisitas.clientCache?.[visitId];
        if (!info) return;
        // Read the current checkout when the feed was opened before the visit ended.
        try {
            const {data, error} = await window.supabaseClient.from('view_visitas_expanded')
                .select('checkout_at,checkout_latitude,checkout_longitude,checkout_accuracy').eq('id', visitId).maybeSingle();
            if (error) throw error;
            if (data) Object.assign(info, {checkoutAt:data.checkout_at, checkoutLatitude:data.checkout_latitude, checkoutLongitude:data.checkout_longitude, checkoutAccuracy:data.checkout_accuracy});
        } catch (error) { console.warn('Não foi possível atualizar o checkout da visita:', error); }
        let modal = document.getElementById('feed-location-modal');
        if (!modal) {
            modal = document.createElement('div'); modal.id = 'feed-location-modal';
            modal.className = 'fixed inset-0 z-[100] hidden items-center justify-center p-4 bg-black/60 backdrop-blur-sm';
            modal.addEventListener('click', event => { if (event.target === modal) closeLocationModal(); });
            document.body.appendChild(modal);
        }
        const formatTime = value => value ? new Date(value).toLocaleString('pt-BR', {timeZone: 'America/Sao_Paulo'}) : 'Não registrado';
        const points = [
            {key:'checkin', label:'Check-in', lat:info.latitude, lng:info.longitude, color:'#ff5e00', time:info.checkinAt, accuracy:info.checkinAccuracy},
            {key:'checkout', label:'Checkout', lat:info.checkoutLatitude, lng:info.checkoutLongitude, color:'#22c55e', time:info.checkoutAt, accuracy:info.checkoutAccuracy},
            {key:'client', label:'Local do cliente', lat:info.registeredLat, lng:info.registeredLng, color:'#3b82f6'}
        ].map(point => ({...point, valid:validCoordinates(point.lat,point.lng)}));
        const pairs = [[0,2],[1,2],[0,1]].map(([i,j]) => {
            const a=points[i], b=points[j];
            return {label:`${a.label} ↔ ${b.label}`, distance:a.valid && b.valid ? distanceMeters(a,b) : null};
        });
        const locations = points.filter(p => p.valid);
        const rows = pairs.map(pair => `<div class="flex justify-between gap-3 text-sm ${pair.distance !== null && pair.distance > 150 ? 'text-red-400' : 'text-slate-300'}"><span>${pair.label}</span><strong>${pair.distance === null ? 'Sem coordenadas' : pair.distance.toLocaleString('pt-BR',{maximumFractionDigits:1}) + ' m'}${pair.distance !== null && pair.distance > 150 ? ' • Acima de 150 m' : ''}</strong></div>`).join('');
        modal.innerHTML = `<div class="bg-[#1A1E24] w-full max-w-xl rounded-2xl border border-slate-700 shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
            <header class="p-4 flex justify-between items-center border-b border-slate-700"><h3 class="text-white font-semibold">Localização da visita</h3><button type="button" onclick="window.FeedVisitas.closeLocationModal()" aria-label="Fechar mapa" class="text-slate-300 px-3 py-1 rounded hover:bg-slate-700">Fechar</button></header>
            <div class="p-4 overflow-y-auto"><p class="text-white font-semibold">${window.escapeHtml(String(info.codigo || '') + ' - ' + (info.nome || 'Cliente'))}</p><p class="text-sm text-slate-400 mb-3">${window.escapeHtml(info.endereco || '')} ${window.escapeHtml(info.cidade || '')}</p>
            ${locations.length ? '<div id="feed-mini-map" class="h-64 rounded-lg bg-slate-800"></div>' : '<p class="text-slate-400 p-4">Esta visita não possui coordenadas registradas.</p>'}
            <div class="mt-4 space-y-2">${points.map(point => `<div class="text-sm text-slate-300"><span style="color:${point.color}">●</span> <strong>${point.label}</strong>${point.key !== 'client' ? ' • ' + formatTime(point.time) : ''}${!point.valid ? ' • Localização não registrada' : ''}${point.valid && point.accuracy != null ? ' • Precisão GPS: ' + Math.round(point.accuracy) + ' m' : ''}</div>`).join('')}</div>
            <div class="mt-4 space-y-2 border-t border-slate-700 pt-3">${rows}</div>
            ${!points[1].valid ? '<p class="mt-3 text-xs text-slate-400">Visitas antigas e encerramentos automáticos podem não ter localização de checkout.</p>' : ''}
            </div></div>`;
        modal.classList.remove('hidden'); modal.classList.add('flex');
        if (locations.length && window.L) {
            setTimeout(() => {
                if (!document.getElementById('feed-mini-map')) return;
                if (FeedVisitas.locationMap) FeedVisitas.locationMap.remove();
                const first=locations[0], map=window.L.map('feed-mini-map').setView([Number(first.lat),Number(first.lng)],16);
                FeedVisitas.locationMap=map;
                window.L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors'}).addTo(map);
                const markers=locations.map(point => {
                    const icon=window.L.divIcon({className:'visit-location-pin',html:`<div style="background:${point.color};width:16px;height:16px;border-radius:50%;border:2px solid white"></div>`,iconSize:[20,20],iconAnchor:[10,10]});
                    return window.L.marker([Number(point.lat),Number(point.lng)],{icon}).addTo(map).bindPopup(point.label);
                });
                if (markers.length>1) map.fitBounds(window.L.featureGroup(markers).getBounds(),{padding:[30,30],maxZoom:17});
                map.invalidateSize();
            },100);
        }
    }

    function closeLocationModal() {
        if (FeedVisitas.locationMap) { FeedVisitas.locationMap.remove(); FeedVisitas.locationMap = null; }
        const modal = document.getElementById('feed-location-modal');
        if (modal) {
            modal.classList.add('hidden');
            modal.classList.remove('flex');
            modal.innerHTML = ''; // clear map instance
        }
    }


    function scrollCarousel(carouselId, direction) {
        const container = document.getElementById(carouselId);
        if (container) {
            const width = container.offsetWidth;
            container.scrollBy({ left: width * direction, behavior: 'smooth' });
        }
    }

    function updateCarouselIndicator(carouselId, total) {
        const container = document.getElementById(carouselId);
        const indicator = document.getElementById(carouselId + '-indicator');
        if (container) {
            const width = container.offsetWidth;
            const scrollLeft = container.scrollLeft;
            const currentIndex = Math.round(scrollLeft / width) + 1;
            
            if (indicator) {
                indicator.textContent = currentIndex + ' / ' + total;
                // Show indicator briefly
                indicator.classList.remove('opacity-0');
                indicator.classList.add('opacity-100');
                
                clearTimeout(indicator.hideTimeout);
                indicator.hideTimeout = setTimeout(() => {
                    indicator.classList.remove('opacity-100');
                    indicator.classList.add('opacity-0');
                }, 1500);
            }

            // Update dots
            const dotsContainer = document.getElementById(carouselId + '-dots');
            if (dotsContainer) {
                const dots = dotsContainer.querySelectorAll('.carousel-dot');
                dots.forEach((dot, index) => {
                    if (index === (currentIndex - 1)) {
                        dot.classList.replace('bg-slate-600', 'bg-blue-500'); // Active color like Instagram
                    } else {
                        dot.classList.replace('bg-blue-500', 'bg-slate-600'); // Inactive color
                    }
                });
            }
        }
    }

    function toggleResumo(btnElement, visitId) {

        const container = document.getElementById('resumo-visita-' + visitId);
        const icon = btnElement.querySelector('svg');
        const textSpan = btnElement.querySelector('span');
        if (container) {
            if (container.classList.contains('hidden')) {
                container.classList.remove('hidden');
                if (textSpan) textSpan.textContent = 'Menos';
                if (icon) icon.innerHTML = '<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 15l7-7 7 7"></path>';
            } else {
                container.classList.add('hidden');
                if (textSpan) textSpan.textContent = 'Mais';
                if (icon) icon.innerHTML = '<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7"></path>';
            }
        }
    }


    function openImageModal(originalUrl) {
        let modal = document.getElementById('feed-image-modal');
        if (!modal) {
            modal = document.createElement('div');
            modal.id = 'feed-image-modal';
            modal.className = 'modal-overlay fixed inset-0 z-[150] hidden items-center justify-center bg-black/95 backdrop-blur-sm cursor-zoom-out touch-none';

            modal.addEventListener('click', () => closeImageModal());

            const imgContainer = document.createElement('div');
            imgContainer.className = 'relative w-full h-full max-w-7xl mx-auto p-4 flex items-center justify-center';

            const closeBtn = document.createElement('button');
            closeBtn.id = 'feed-modal-close-btn'; // Required for global ESC handler
            closeBtn.className = 'absolute top-4 right-4 z-[160] text-white/70 hover:text-white bg-black/50 hover:bg-black/80 rounded-full p-2 transition-all cursor-pointer backdrop-blur-md shadow-xl border border-white/10';
            closeBtn.innerHTML = `<svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"></path></svg>`;
            closeBtn.onclick = (e) => {
                e.stopPropagation();
                closeImageModal();
            };
            imgContainer.appendChild(closeBtn);

            const imgEl = document.createElement('img');
            imgEl.id = 'feed-modal-image';
            imgEl.className = 'max-w-full max-h-[90vh] object-contain drop-shadow-2xl rounded pointer-events-auto cursor-default';

            imgContainer.appendChild(imgEl);
            modal.appendChild(imgContainer);

            document.body.appendChild(modal);
        }


        const modalEl = document.getElementById('feed-image-modal');
        const imgEl = document.getElementById('feed-modal-image');

        if (imgEl) {
            imgEl.src = '';
            imgEl.src = originalUrl;
        }

        modalEl.classList.remove('hidden');
        modalEl.classList.add('flex');
        document.body.style.overflow = 'hidden';
    }

    function closeImageModal() {
        const modal = document.getElementById('feed-image-modal');
        if (modal) {
            modal.classList.add('hidden');
            modal.classList.remove('flex');

            const imgEl = document.getElementById('feed-modal-image');
            if (imgEl) {
                imgEl.src = '';
            }
            document.body.style.overflow = '';
        }
    }

    return {
        openFavoritesModal,
        applyFavoritesFilter,
        clearFavoritesFilter,
        toggleFavorite,
        scrollCarousel,
        updateCarouselIndicator,
        toggleResumo,
        init,
        openLocationModal,
        closeLocationModal,
        openImageModal,
        closeImageModal,
        clientCache: {},
        clientNamesMap: window.FeedVisitas ? window.FeedVisitas.clientNamesMap : new Map(),
        setPromotorFilter,
        selectClientSuggestion,
        selectCitySuggestion
    };
})();

window.FeedVisitas = FeedVisitas;
console.log("FeedVisitas Simples (Simplificado) carregado.");


