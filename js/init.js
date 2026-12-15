    const SUPABASE_URL = 'https://dldsocponbjthqxhmttj.supabase.co';
    const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRsZHNvY3BvbmJqdGhxeGhtdHRqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njk0MzgzMzgsImV4cCI6MjA4NTAxNDMzOH0.IGxUEd977uIdhWvMzjDM8ygfISB_Frcf_2air8e3aOs';

    // --- TOAST NOTIFICATION SYSTEM ---
    window.showToast = function(type, message, title = '') {
        const container = document.getElementById('toast-container');
        if (!container) {
            console.error('Toast container not found!');
            // Fallback to console if container is missing during critical error
            console.log(`[${type}] ${message}`);
            return;
        }

        // Colors and Icons
        const variants = {
            success: {
                class: 'toast-success',
                icon: `<svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>`,
                defaultTitle: 'Sucesso'
            },
            error: {
                class: 'toast-error',
                icon: `<svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>`,
                defaultTitle: 'Erro'
            },
            info: {
                class: 'toast-info',
                icon: `<svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>`,
                defaultTitle: 'Informação'
            },
            warning: {
                class: 'toast-warning',
                icon: `<svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"></path></svg>`,
                defaultTitle: 'Atenção'
            }
        };

        const variant = variants[type] || variants.info;
        const finalTitle = title || variant.defaultTitle;

        const toast = document.createElement('div');
        toast.className = `toast ${variant.class}`;
        toast.innerHTML = `
            <div class="toast-icon">${variant.icon}</div>
            <div class="flex-1 min-w-0">
                <h4 class="toast-title"></h4>
                <p class="toast-message"></p>
            </div>
            <button class="toast-close-btn" onclick="this.parentElement.remove()" aria-label="Fechar notificação">
                <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"></path></svg>
            </button>
            ${type !== 'error' ? '<div class="toast-progress"></div>' : ''}
        `;
        toast.querySelector('.toast-title').textContent = finalTitle;
        toast.querySelector('.toast-message').textContent = message;

        container.appendChild(toast);

        // Auto dismiss for non-error
        if (type !== 'error') {
            const timeout = 5000; // 5 seconds
            const progress = toast.querySelector('.toast-progress');
            if(progress) progress.style.animationDuration = `${timeout}ms`;

            setTimeout(() => {
                if (toast.parentElement) {
                    toast.classList.add('hiding');
                    toast.addEventListener('animationend', () => toast.remove());
                }
            }, timeout);
        }
    };

    window.handleSupabaseError = function(error) {
        console.error('Supabase Error:', error);
        let msg = error.message || "Ocorreu um erro desconhecido.";

        // Translations
        if (msg.includes("email rate limit exceeded")) {
            msg = "Muitas tentativas de login. Por favor, aguarde alguns instantes antes de tentar novamente.";
        } else if (msg.includes("Invalid login credentials")) {
            msg = "Email ou senha incorretos.";
        } else if (msg.includes("User already registered")) {
            msg = "Este email já está cadastrado.";
        }

        window.showToast('error', msg);
    };

    // Helper to UPPERCASE keys
    function mapKeysToUpper(data, type) {
        if (!data || data.length === 0) return [];
        return data.map(item => {
            const newItem = {};
            for (const key in item) {
                // Mapeamentos específicos se necessário, ou apenas Upper
                let newKey = key.toUpperCase();
                // Ajustes finos para corresponder exatamente ao que o script espera
                if (type === 'clients') {
                    if (newKey === 'CODIGO_CLIENTE') newKey = 'Código'; // Special case for Clients
                    if (newKey === 'RCA1') newKey = 'RCA 1';
                    if (newKey === 'RCA2') newKey = 'RCA 2';
                    if (newKey === 'NOMECLIENTE') newKey = 'Cliente';
                    if (newKey === 'RAZAOSOCIAL') newKey = 'razaoSocial'; // Fix: Separate key
                    if (newKey === 'FANTASIA') newKey = 'fantasia';
                    if (newKey === 'ULTIMACOMPRA') newKey = 'Data da Última Compra';
                    if (newKey === 'DATACADASTRO') newKey = 'Data e Hora de Cadastro';
                    if (newKey === 'INSCRICAOESTADUAL') newKey = 'Insc. Est. / Produtor';
                    if (newKey === 'CNPJ_CPF') newKey = 'CNPJ/CPF';
                    if (newKey === 'ENDERECO') newKey = 'Endereço Comercial';
                    if (newKey === 'TELEFONE') newKey = 'Telefone Comercial';
                    if (newKey === 'DESCRICAO') newKey = 'Descricao'; // For Client
                }

                // For Sales/History (Already match mostly, just need verify)
                if (newKey === 'CLIENTE_NOME') newKey = 'CLIENTE_NOME'; // Keep as is if script uses it

                // Validação de tipos
                if (item[key] !== null) {
                    if (newKey === 'DTPED' || newKey === 'DTSAIDA' || newKey === 'Data da Última Compra' || newKey === 'Data e Hora de Cadastro') {
                         // Ensure it's a valid date string or timestamp
                         newItem[newKey] = item[key];
                    } else if (newKey === 'QTVENDA' || newKey === 'VLVENDA' || newKey === 'VLBONIFIC' || newKey === 'TOTPESOLIQ' || newKey === 'ESTOQUECX' || newKey === 'ESTOQUEUNIT') {
                         // Force numeric conversion for sales metrics
                         const val = Number(item[key]);
                         newItem[newKey] = isNaN(val) ? 0 : val;
                    } else if (newKey === 'FILIAL') {
                         newItem[newKey] = String(item[key]);
                    } else {
                         newItem[newKey] = item[key];
                    }
                } else {
                     newItem[newKey] = item[key];
                }
            }
            return newItem;
        });
    }

    async function carregarDadosDoSupabase(supabaseClient) {
        if (window.isDataLoaded || window.primeDashboardLoading) return;
        window.primeDashboardLoading = true;
        const loader = document.getElementById('loader');
        const loaderText = document.getElementById('loader-text');
        const dashboardView = document.getElementById('main-dashboard');

        // --- Loading Messages Logic ---
        const activeLoadingLabels = new Set();
        let loadingInterval = null;

        const updateLoadingText = () => {
            if (!loaderText) return;
            if (activeLoadingLabels.size === 0) {
                loaderText.textContent = 'Processando...';
            } else {
                // Pick the last added message or cycle?
                // Simple stack approach: show the most recently added message (last in iteration)
                const messages = Array.from(activeLoadingLabels);
                const currentMsg = messages[messages.length - 1]; // Show latest
                loaderText.textContent = currentMsg;
            }
        };

        const startLoadingRotator = () => {
            if (loadingInterval) clearInterval(loadingInterval);
            updateLoadingText(); // Initial set

            // Optional: Rotate messages if multiple are active, but stack (LIFO) is usually better UX for nested calls.
            // For now, let's just ensure UI updates when Set changes.
            // We'll call updateLoadingText() manually on add/remove.
        };



        function showUpdateToast() {
            // Check if toast already exists
            if (document.getElementById('update-toast')) return;

            const toastHTML = `
                <div id="update-toast" class="fixed bottom-4 right-4 bg-blue-600 text-white px-6 py-3 rounded shadow-lg flex items-center gap-4 z-[9999] cursor-pointer hover:bg-blue-700 transition-colors duration-200">
                    <span>Novos dados disponíveis. Clique para atualizar.</span>
                    <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"></path></svg>
                </div>
            `;
            document.body.insertAdjacentHTML('beforeend', toastHTML);
            
            document.getElementById('update-toast').addEventListener('click', () => {
                location.reload();
            });
        }

        const addLoadingLabel = (label) => {
            if (!label) return;
            activeLoadingLabels.add(label);
            updateLoadingText();
        };

        const removeLoadingLabel = (label) => {
            if (!label) return;
            activeLoadingLabels.delete(label);
            updateLoadingText();
        };

        try {
            loader.classList.remove('hidden');
            addLoadingLabel('Verificando dados...');

            // --- IndexedDB Cache Logic ---
            const DB_NAME = window.PrimePromoterTest?.isTestMode() ? 'PrimeDashboardDB_PromoterTest_V2' : 'PrimeDashboardDB_V2';
            const STORE_NAME = 'data_store';
            const DB_VERSION = 1;

            const initDB = () => {
                return idb.openDB(DB_NAME, DB_VERSION, {
                    upgrade(db) {
                        if (!db.objectStoreNames.contains(STORE_NAME)) {
                            db.createObjectStore(STORE_NAME);
                        }
                    },
                });
            };

            const getFromCache = async (key) => {
                try {
                    const db = await initDB();
                    return await db.get(STORE_NAME, key);
                } catch (e) {
                    console.warn('Erro ao ler cache:', e);
                    return null;
                }
            };

            const saveToCache = async (key, value) => {
                try {
                    const db = await initDB();
                    await db.put(STORE_NAME, value, key);
                } catch (e) {
                    console.warn('Erro ao salvar cache:', e);
                }
            };

            // 1. Fetch Metadata from Supabase first (lightweight)
            let metadataRemote = null;
            let metadataRemoteRaw = null;
            try {
                addLoadingLabel('Verificando versão...');
                const { data, error } = await supabaseClient.from('data_metadata').select('*');
                if (!error && data && data.length > 0) {
                    metadataRemoteRaw = data;
                    metadataRemote = {};
                    data.forEach(item => metadataRemote[item.key] = item.value);
                }
            } catch (e) {
                console.warn('Erro ao buscar metadados:', e);
            } finally {
                removeLoadingLabel('Verificando versão...');
            }

            // 2. Determine Role and Cache Strategy
            let cachedData = await getFromCache('dashboardData');
            const cacheRevision = '20261103-columnar-cache-validation';
            if (cachedData?.cacheRevision !== cacheRevision) cachedData = null;
            // Reject incomplete IndexedDB datasets instead of crashing when a column is indexed.
            const validColumnar = (table, required) => table && Array.isArray(table.columns) && table.values &&
                Number.isInteger(table.length) && table.length >= 0 &&
                table.columns.every(col => Array.isArray(table.values[col]) && table.values[col].length === table.length) &&
                required.every(col => Array.isArray(table.values[col]));
            if (cachedData && (!validColumnar(cachedData.detailed, ['CODCLI', 'VLVENDA']) ||
                !validColumnar(cachedData.history, ['CODCLI', 'VLVENDA']) ||
                !validColumnar(cachedData.clients, []) ||
                !validColumnar(cachedData.stock, ['PRODUCT_CODE', 'FILIAL', 'STOCK_QTY']))) {
                console.warn('[Init] Invalid columnar cache detected; fetching fresh data.');
                cachedData = null;
            }
            let useCache = false;
            let hierarchy = null;
            let isPromoter = false;

            // Fetch Hierarchy First to determine if user is a promoter
            const fetchHierarchy = async () => {
                // Current hierarchy determines scope; a cached hierarchy can omit new promoters.
                addLoadingLabel('Carregando estrutura...');
                try {
                    const { data, error } = await supabaseClient.from('data_hierarchy')
                        .select('id,cod_coord,nome_coord,cod_cocoord,nome_cocoord,cod_promotor,nome_promotor');
                    if (error) throw error;
                    return data;
                } finally {
                    removeLoadingLabel('Carregando estrutura...');
                }
            }

            try {
                hierarchy = await fetchHierarchy();

                // Check Role against Hierarchy
                const role = window.userRole;
                if (role && role !== 'adm' && hierarchy) {
                    const normalizedRole = role.trim().toLowerCase();
                    // Check if this role appears as a 'cod_promotor' in the hierarchy
                    const hierarchyEntry = hierarchy.find(h => (h.cod_promotor || '').trim().toLowerCase() === normalizedRole);
                    // Also check if they are NOT a coordinator or co-coordinator
                    const isCoord = hierarchy.some(h => (h.cod_coord || '').trim().toLowerCase() === normalizedRole);
                    const isCocoord = hierarchy.some(h => (h.cod_cocoord || '').trim().toLowerCase() === normalizedRole);

                    if (hierarchyEntry && !isCoord && !isCocoord) {
                        isPromoter = true;
                        window.userIsPromoter = true;
                        console.log(`[Init] User detected as Promoter: ${role}. Enabling targeted data fetching.`);
                    }
                }
            } catch (e) {
                console.warn("Failed to fetch hierarchy for role check:", e);
            }

            // if (isPromoter) {
//     // Removed forced bypass of cache. Promoters will use cache based on metadata hash like everyone else.
//     // console.log("[Init] Promoter role detected. Bypassing global cache.");
//     // useCache = false;
// }

            // Identify and store Co-Coordinator Code for this user
            if (hierarchy && window.userRole) {
                const normRole = window.userRole.trim().toUpperCase();
                // Find my entry in hierarchy
                const myEntry = hierarchy.find(h => (h.cod_promotor || '').trim().toUpperCase() === normRole);
                if (myEntry && myEntry.cod_cocoord) {
                    window.userCoCoordCode = myEntry.cod_cocoord.trim();
                    console.log(`[Init] Co-Coordinator Code identified: ${window.userCoCoordCode}`);
                    
                    // Fetch Email Immediately (Frontend-First Strategy)
                    const fetchEmail = async () => {
                        try {
                            const { data, error } = await supabaseClient
                                .from('profiles')
                                .select('email')
                                .ilike('role', window.userCoCoordCode)
                                .limit(1)
                                .maybeSingle();
                                
                            if (data && data.email) {
                                window.userCoCoordEmail = data.email;
                                console.log(`[Init] Co-Coordinator Email resolved: ${window.userCoCoordEmail}`);
                            } else {
                                console.warn(`[Init] Email not found for Co-Coord Code: ${window.userCoCoordCode}`);
                            }
                        } catch(e) {
                            console.error("[Init] Error fetching Co-Coord Email:", e);
                        }
                    };
                    fetchEmail();

                } else {
                    console.log("[Init] No Co-Coordinator found for this user in hierarchy.");
                    window.userCoCoordCode = null;
                    
                    // Fallback: Fetch General Coord or Admin Email
                    const fetchFallbackEmail = async () => {
                        try {
                            // Try Coord
                            let { data } = await supabaseClient.from('profiles').select('email').eq('role', 'coord').limit(1).maybeSingle();
                            if (!data) {
                                // Try Admin
                                ({ data } = await supabaseClient.from('profiles').select('email').eq('role', 'adm').limit(1).maybeSingle());
                            }
                            
                            if (data && data.email) {
                                window.userCoCoordEmail = data.email;
                                console.log(`[Init] Fallback Email resolved: ${window.userCoCoordEmail}`);
                            }
                        } catch(e) { console.error("[Init] Fallback email fetch failed", e); }
                    };
                    fetchFallbackEmail();
                }
            }

            // 3. Granular Cache Check Logic
            const tablesToFetch = new Set();
            let staleWhileRevalidate = false;
            
            if (!isPromoter && cachedData && metadataRemote) {
                // Determine which specific tables need to be updated based on hash comparison
                const checkTable = (tableName, hashKey, dataKeyInCache) => {
                    const remoteHash = metadataRemote[hashKey];
                    const localHash = cachedData.metadata ? cachedData.metadata.find(m => m.key === hashKey)?.value : null;

                    // If no remote hash (legacy data), or hash mismatch, or data missing in cache -> Fetch
                    const isWalletTable = ['data_clients', 'data_hierarchy', 'data_client_promoters'].includes(tableName);
                    if (isWalletTable || !cachedData[dataKeyInCache] || !remoteHash || remoteHash !== localHash) {
                        console.log(`[Cache] ${tableName} needs update (Remote: ${remoteHash}, Local: ${localHash})`);
                        tablesToFetch.add(tableName);
                    } else {
                        // console.log(`[Cache] ${tableName} is up-to-date.`);
                    }
                };

                checkTable('data_detailed', 'hash_detailed', 'detailed');
                checkTable('data_history', 'hash_history', 'history');
                checkTable('data_clients', 'hash_clients', 'clients');
                checkTable('data_orders', 'hash_orders', 'orders'); // Mapped to 'orders' in cache
                checkTable('data_stock', 'hash_stock', 'stock');
                checkTable('data_active_products', 'hash_active_products', 'activeProds');
                checkTable('data_product_details', 'hash_product_details', 'products');
                checkTable('data_hierarchy', 'hash_hierarchy', 'hierarchy');
                checkTable('data_client_promoters', 'hash_client_promoters', 'clientPromoters');
                // Títulos, Nota Perfeita and Inovations will be lazy loaded later. We'll leave them here for now and fix in step 3.
                checkTable('data_nota_perfeita', 'hash_nota_perfeita', 'nota_perfeita');
                checkTable('data_metas_pesquisas', 'hash_metas_pesquisas', 'metas_pesquisas');
                checkTable('data_metas_loja_perfeita', 'hash_metas_loja_perfeita', 'metas_lojaperfeita');
                checkTable('relacao_rota_involves', 'hash_relacao_rota_involves', 'relacao_rota_involves');
                checkTable('dim_vendedores', 'hash_dim_vendedores', 'dim_vendedores');
                checkTable('dim_supervisores', 'hash_dim_supervisores', 'dim_supervisores');
                checkTable('dim_fornecedores', 'hash_dim_fornecedores', 'dim_fornecedores');
                checkTable('dim_produtos', 'hash_dim_produtos', 'dim_produtos');
                checkTable('config_city_branches', 'hash_config_city_branches', 'config_city_branches');

                // If nothing to fetch, use cache completely
                if (tablesToFetch.size === 0) {
                     console.log("Usando cache do IndexedDB (Versão 100% atualizada)");
                     useCache = true;
                } else {
                    console.log(`Cache parcial. Baixando ${tablesToFetch.size} tabelas atualizadas...`);
                    // We don't set useCache=true here because we need to enter the "fetch" block,
                    // but we will intelligently merge cached data inside that block.
                    // Wallet membership must be current before filters and totals are displayed.
                    staleWhileRevalidate = !['data_clients', 'data_hierarchy', 'data_client_promoters'].some(table => tablesToFetch.has(table));
                }
            } else if (!cachedData || !metadataRemote) {
                // Full Fetch required
                console.log("Cache vazio. Baixando tudo...");
                ['data_detailed', 'data_history', 'data_clients', 'data_orders', 'data_stock', 'data_active_products', 'data_product_details', 'data_hierarchy', 'data_client_promoters', 'data_nota_perfeita', 'data_metas_pesquisas', 'data_metas_loja_perfeita', 'relacao_rota_involves', 'dim_vendedores', 'dim_supervisores', 'dim_fornecedores', 'dim_produtos', 'config_city_branches'].forEach(t => tablesToFetch.add(t));
            }

            if (useCache) {
                 // addLoadingLabel('Carregando cache local...');
            } else if (staleWhileRevalidate) {
                 // Do not show full blocking loader if we have cache, we will render dashboard and sync in background
                 console.log("[SWR] Inicialização assíncrona iniciada.");
            } else {
                 addLoadingLabel('Iniciando sincronização...');
            }

            // Shared client map for both parsers
            const clientMap = {
                'CODIGO_CLIENTE': 'Código',
                'RCA1': 'RCA 1',
                'RCA2': 'RCA 2',
                'NOMECLIENTE': 'Cliente',
                'RAZAOSOCIAL': 'razaoSocial',
                'ULTIMACOMPRA': 'Data da Última Compra',
                'DATACADASTRO': 'Data e Hora de Cadastro',
                'INSCRICAOESTADUAL': 'Insc. Est. / Produtor',
                'CNPJ_CPF': 'CNPJ/CPF',
                'ENDERECO': 'Endereço Comercial',
                'TELEFONE': 'Telefone Comercial',
                'RCAS': 'rcas',
                'PROMOTOR': 'PROMOTOR'
            };

            const parseCSVToObjects = (text, type) => {
                const result = [];
                let headers = null;
                let currentVal = '';
                let currentLine = [];
                let inQuote = false;

                const pushLine = (lineValues) => {
                    if (!headers) {
                        headers = lineValues;
                        return;
                    }
                    if (lineValues.length !== headers.length) return;

                    const obj = {};
                    for (let j = 0; j < headers.length; j++) {
                        let header = headers[j].trim().toUpperCase();
                        let val = lineValues[j];

                        if (type === 'clients' && clientMap[header]) header = clientMap[header];
                        if (type === 'orders' && ['VLVENDA', 'TOTPESOLIQ', 'VLBONIFIC', 'QTVENDA'].includes(header)) val = val === '' ? 0 : Number(val);

                        // Normalize Client IDs
                        if (header === 'CODCLI' || header === 'CODIGO_CLIENTE' || header === 'Código') {
                             val = normalizeKey(val);
                        }

                        if (val && typeof val === 'string' && val.startsWith('{') && val.endsWith('}')) {
                            val = val.slice(1, -1).split(',').map(s => s.replace(/^"|"$/g, ''));
                        }

                        obj[header] = val;
                    }
                    result.push(obj);
                };

                for (let i = 0; i < text.length; i++) {
                    const char = text[i];
                    if (inQuote) {
                        if (char === '"') {
                            if (i + 1 < text.length && text[i + 1] === '"') { currentVal += '"'; i++; }
                            else { inQuote = false; }
                        } else { currentVal += char; }
                    } else {
                        if (char === '"') { inQuote = true; }
                        else if (char === ',') { currentLine.push(currentVal); currentVal = ''; }
                        else if (char === '\n' || char === '\r') {
                            if (char === '\r' && i + 1 < text.length && text[i+1] === '\n') i++;
                            currentLine.push(currentVal); currentVal = '';
                            pushLine(currentLine); currentLine = [];
                        } else { currentVal += char; }
                    }
                }
                if (currentLine.length > 0 || currentVal !== '') { currentLine.push(currentVal); pushLine(currentLine); }
                return result;
            };

            const parseCSVToColumnar = (text, type, existingColumnar = null) => {
                const columnar = existingColumnar || { columns: [], values: {}, length: 0 };
                const hasExistingColumns = columnar.columns.length > 0;
                let headers = hasExistingColumns ? columnar.columns : null;

                let currentVal = '';
                let currentLine = [];
                let inQuote = false;

                // If we already have columns, the first line of this chunk is a repeated header, so we skip it.
                // If we don't, the first line IS the header.
                let skipFirstLine = hasExistingColumns;
                let isFirstLine = true;

                const pushLine = (lineValues) => {
                    if (lineValues.length === 0 || (lineValues.length === 1 && lineValues[0] === '')) return;

                    if (isFirstLine) {
                        isFirstLine = false;
                        if (skipFirstLine) return; // Skip repeated header

                        headers = lineValues.map(h => {
                            let header = h.trim().toUpperCase();
                            if (type === 'clients' && clientMap[header]) header = clientMap[header];
                            return header;
                        });
                        columnar.columns = headers;
                        headers.forEach(h => { if (!columnar.values[h]) columnar.values[h] = []; });
                        return;
                    }

                    if (headers && lineValues.length === headers.length) {
                        for (let j = 0; j < headers.length; j++) {
                            const header = headers[j];
                            let val = lineValues[j];

                            if (type === 'sales' || type === 'history') {
                                if (['QTVENDA', 'VLVENDA', 'VLBONIFIC', 'TOTPESOLIQ', 'ESTOQUECX', 'ESTOQUEUNIT', 'QTVENDA_EMBALAGEM_MASTER'].includes(header)) {
                                    val = val === '' ? 0 : Number(val);
                                }
                            }
                            if (type === 'titulos') {
                                if (['VL_RECEBER', 'VL_TITULOS'].includes(header)) {
                                    val = val === '' ? 0 : Number(val);
                                }
                            }
                            // Normalize Client IDs
                            if (header === 'CODCLI' || header === 'CODIGO_CLIENTE' || header === 'Código' || header === 'COD_CLIENTE' || header === 'CODCLI') {
                                 val = normalizeKey(val);
                            }

                            if (type === 'stock' && header === 'STOCK_QTY') val = val === '' ? 0 : Number(val);
                            if (type === 'clients' && header === 'rcas') {
                                if (typeof val === 'string') {
                                    val = val.trim();
                                    if (val.startsWith('{')) {
                                        val = val.slice(1, -1).split(',').map(s => s.replace(/^"|"$/g, ''));
                                    } else if (val.startsWith('[')) {
                                        try { val = JSON.parse(val); } catch(e) { val = [val]; }
                                    } else if (val === '') {
                                        val = [];
                                    } else {
                                        val = [val];
                                    }
                                } else if (!val) {
                                    val = [];
                                } else if (!Array.isArray(val)) {
                                    val = [val];
                                }
                            }

                            columnar.values[header].push(val);
                        }
                        columnar.length++;
                    }
                };

                for (let i = 0; i < text.length; i++) {
                    const char = text[i];
                    if (inQuote) {
                        if (char === '"') {
                            if (i + 1 < text.length && text[i + 1] === '"') { currentVal += '"'; i++; }
                            else { inQuote = false; }
                        } else { currentVal += char; }
                    } else {
                        if (char === '"') { inQuote = true; }
                        else if (char === ',') { currentLine.push(currentVal); currentVal = ''; }
                        else if (char === '\n' || char === '\r') {
                            if (char === '\r' && i + 1 < text.length && text[i+1] === '\n') i++;
                            currentLine.push(currentVal); currentVal = '';
                            pushLine(currentLine); currentLine = [];
                        } else { currentVal += char; }
                    }
                }
                if (currentLine.length > 0 || currentVal !== '') { currentLine.push(currentVal); pushLine(currentLine); }
                return columnar;
            };

            // Bound concurrent API calls to avoid overloading Supabase during a cold-cache sync.
            const MAX_PARALLEL_READS = 5;
            let activeReads = 0;
            const pendingReads = [];
            const withReadSlot = async (task) => {
                if (activeReads >= MAX_PARALLEL_READS) await new Promise(resolve => pendingReads.push(resolve));
                activeReads++;
                try { return await task(); }
                finally {
                    activeReads--;
                    const next = pendingReads.shift();
                    if (next) next();
                }
            };

            const fetchAll = async (table, columns = null, type = null, format = 'object', pkCol = 'id', filterFunc = null) => {
                // Config
                // Keyset Pagination for reliability
                // Stay within the standard API row cap; verify the complete row count.
                // Smaller batches for the large sales tables; other lookups keep the API page cap.
                const pageSize = ['data_history', 'data_detailed'].includes(table) ? 500 : 1000;
                let expectedCount = null;

                let result = format === 'columnar' ? { columns: [], values: {}, length: 0 } : [];
                let hasMore = true;
                let lastId = null;
                let pageIndex = 0;

                // Track progress for UI
                const reportProgress = () => {
                    const fetched = format === 'columnar' ? result.length : result.length;
                    console.log(`[${table}] Fetched rows: ${fetched}`);
                };

                return new Promise((resolve, reject) => {
                    const processNextPage = async () => {
                        const fetchWithRetry = async (attempt = 1) => {
                            try {
                                return await withReadSlot(async () => {
                                    const controller = new AbortController();
                                    const timeoutMs = ['data_history', 'data_detailed'].includes(table) ? 60000 : 45000;
                                    const timeout = setTimeout(() => controller.abort(), timeoutMs);
                                    try {
                                        // An exact count on every page re-scans the whole table and causes timeouts.
                                        // Count only on the first page, retaining the final completeness check.
                                        const countOptions = pageIndex === 0 ? { count: 'exact' } : {};
                                        let query = supabaseClient.from(table)
                                            .select(table === 'data_hierarchy' ? 'id,cod_coord,nome_coord,cod_cocoord,nome_cocoord,cod_promotor,nome_promotor' : columns || '*', countOptions)
                                            .order(pkCol, { ascending: true })
                                            .limit(pageSize)
                                            .abortSignal(controller.signal);
                                        if (lastId !== null) query = query.gt(pkCol, lastId);
                                        if (filterFunc) query = filterFunc(query);
                                        const response = await (columns ? query.csv() : query);
                                        if (controller.signal.aborted) throw new Error(`Request timed out: ${table}, page ${pageIndex + 1} (${timeoutMs / 1000}s)`);
                                        if (response.error) throw response.error;
                                        return { data: response.data, count: response.count };
                                    } catch (error) {
                                        if (controller.signal.aborted) throw new Error(`Request timed out: ${table}, page ${pageIndex + 1} (${timeoutMs / 1000}s)`);
                                        throw error;
                                    } finally {
                                        clearTimeout(timeout);
                                    }
                                });
                            } catch (err) {
                                if (attempt < 4) { // Retry up to 3 times (1+3=4 total attempts)
                                    const delay = 1000 * Math.pow(2, attempt - 1); // 1s, 2s, 4s
                                    console.warn(`Retrying page ${pageIndex + 1} of ${table} (Attempt ${attempt})... Error: ${err.message}`);
                                    await new Promise(r => setTimeout(r, delay));
                                    return fetchWithRetry(attempt + 1);
                                }
                                throw err;
                            }
                        };

                        try {
                            const page = await fetchWithRetry();
                            const data = page.data;
                            if (pageIndex === 0 && Number.isFinite(page.count)) expectedCount = page.count;
                            let chunkLength = 0;
                            let newObjects = [];
                            let newColumnar = null;

                            if (columns) {
                                if (!data || data.length < 5) {
                                    hasMore = false; // CSV string empty or just header
                                } else {
                                    if (format === 'columnar') {
                                        const preLen = result.length;
                                        result = parseCSVToColumnar(data, type, result);
                                        chunkLength = result.length - preLen;
                                        if (chunkLength === 0) hasMore = false;
                                    } else {
                                        newObjects = parseCSVToObjects(data, type);
                                        chunkLength = newObjects.length;
                                        result = result.concat(newObjects);
                                        if (chunkLength === 0) hasMore = false;
                                    }
                                }
                            } else {
                                if (!data || data.length === 0) {
                                    hasMore = false;
                                } else {
                                    chunkLength = data.length;
                                    result = result.concat(data);
                                }
                            }

                            if (chunkLength < pageSize) {
                                hasMore = false;
                            }

                            // Extract lastId for next cursor
                            if (hasMore) {
                                if (columns) {
                                    // Need to find the ID in the processed result
                                    // Note: parseCSVToColumnar/Objects uppercases keys.
                                    // We need to look for 'ID' or 'CODE' or whatever pkCol corresponds to
                                    // But pkCol is raw DB column name (lowercase).
                                    // CSV header is uppercase.
                                    // Mapped keys might be different (e.g. clients).
                                    // Best bet: use the raw PK column name uppercase, unless mapped.

                                    let lookupKey = pkCol.toUpperCase();
                                    // Handle Client Map special cases if ID was mapped? No, ID is usually ID.
                                    // Check init.js clientMap: no ID mapping there.

                                    if (format === 'columnar') {
                                        const colData = result.values[lookupKey];
                                        if (colData && colData.length > 0) {
                                            lastId = colData[colData.length - 1];
                                        } else {
                                            // Fallback: maybe it wasn't uppercased?
                                            // Or maybe it's missing. If missing, we can't continue safely.
                                            console.warn(`Could not find PK column ${lookupKey} in columnar data. Stopping.`);
                                            hasMore = false;
                                        }
                                    } else {
                                        // Object format
                                        const lastItem = result[result.length - 1];
                                        if (lastItem && lastItem[lookupKey] !== undefined) {
                                            lastId = lastItem[lookupKey];
                                        } else {
                                            // Try lowercase
                                            if (lastItem && lastItem[pkCol] !== undefined) {
                                                 lastId = lastItem[pkCol];
                                            } else {
                                                console.warn(`Could not find PK column ${lookupKey} in object data. Stopping.`);
                                                hasMore = false;
                                            }
                                        }
                                    }
                                } else {
                                    // JSON response
                                    const lastItem = result[result.length - 1];
                                    lastId = lastItem[pkCol];
                                }
                            }

                            pageIndex++;
                            reportProgress();

                            if (hasMore) {
                                processNextPage();
                            } else {
                                if (expectedCount !== null && result.length !== expectedCount) throw new Error(`Carga incompleta de ${table}: ${result.length} de ${expectedCount}.`);
                                resolve(result);
                            }

                        } catch (err) {
                            console.error(`Failed to fetch page ${pageIndex} of ${table}:`, err);
                            reject(new Error(`Falha ao carregar ${table} (página ${pageIndex + 1}): ${err.message}`)); // Never publish a partial page sequence as current data.
                        }
                    };

                    processNextPage();
                });
            };

            let detailed, history, clients, products, activeProds, stock, innovations, metadata, orders, clientPromoters, titulos, nota_perfeita, metas_pesquisas, metas_lojaperfeita, relacao_rota_involves;
            let dim_vendedores, dim_supervisores, dim_fornecedores, dim_produtos, config_city_branches;
            let clientCoordinates;

            // Updated colsDetailed to exclude text columns (nome, superv, descricao, fornecedor, observacaofor)
            const colsDetailed = 'id,pedido,codcli,codsupervisor,produto,codfor,codusur,qtvenda,vlvenda,vlbonific,totpesoliq,dtped,dtsaida,posicao,estoqueunit,tipovenda,filial,qtvenda_embalagem_master';
            const colsClients = 'id,codigo_cliente,rca1,rca2,rcas,cidade,nomecliente,bairro,razaosocial,fantasia,cnpj_cpf,endereco,numero,cep,telefone,email,ramo,ultimacompra,datacadastro,bloqueio,inscricaoestadual,filial,supervisor,cod_supervisor';
            const colsStock = 'id,product_code,filial,stock_qty';
            const colsOrders = 'id,pedido,codcli,cliente_nome,cidade,nome,superv,fornecedores_str,dtped,dtsaida,posicao,vlvenda,totpesoliq,filial,tipovenda,fornecedores_list,codfors_list';

            if (useCache) {
                // LOAD FROM CACHE (Full)
                detailed = cachedData.detailed;
                history = cachedData.history;
                clients = cachedData.clients;
                products = cachedData.products;
                activeProds = cachedData.activeProds;
                stock = cachedData.stock;
                innovations = cachedData.innovations;
                metadata = metadataRemoteRaw || cachedData.metadata;
                orders = cachedData.orders;
                hierarchy = cachedData.hierarchy;
                clientPromoters = cachedData.clientPromoters || [];
                clientCoordinates = cachedData.clientCoordinates || [];
                titulos = cachedData.titulos;
                nota_perfeita = cachedData.nota_perfeita;
                metas_pesquisas = cachedData.metas_pesquisas;
                metas_lojaperfeita = cachedData.metas_lojaperfeita;
                relacao_rota_involves = cachedData.relacao_rota_involves;
                dim_vendedores = cachedData.dim_vendedores;
                dim_supervisores = cachedData.dim_supervisores;
                dim_fornecedores = cachedData.dim_fornecedores;
                dim_produtos = cachedData.dim_produtos;
                config_city_branches = cachedData.config_city_branches;

                // Background updates for coordinates/promoters can happen here if needed,
                // but usually conditional logic handles it if metadata hashes change.
                // However, Coordinates/Promoters are dynamic and might not have hashes in worker logic?
                // The worker DOES compute hashes for these if they are part of upload.
                // But clientCoordinates table is updated by app usage (check-in/geo), so its hash might drift.
                // For simplicity, we can fetch fresh small tables if critical.

            } else {
                 // PARTIAL OR FULL FETCH

                // --- PRE-FETCH DIMENSIONS & HIERARCHY FOR ROLE RESOLUTION ---
                const role = (window.userRole || "").trim();
                const normRole = role.toLowerCase();
                const isAdm = normRole === "adm";

                let scopedClientCodes = null; // Set of normalized client codes or null (if ADM)
                let scopedSellerCodes = null; // Set of seller/RCA codes or null
                const scopedOrderSellerNames = new Set();

                if (!isAdm) {
                    console.log("[Init] Resolving scoped portfolio for role '" + role + "' before heavy fetches...");

                    // Pre-fetch hierarchy & dimension tables concurrently
                    const [preHierarchy, preClientPromoters, preDimVend, preDimSup] = await Promise.all([
                        fetchAll('data_hierarchy', null, null, 'object', 'id', null),
                        fetchAll('data_client_promoters', null, null, 'object', 'client_code', null),
                        fetchAll('dim_vendedores', null, null, 'object', 'codigo', null),
                        fetchAll('dim_supervisores', null, null, 'object', 'codigo', null)
                    ]);

                    const allowedPromoters = new Set();
                    const supervisedSellers = new Set();
                    let isSupervisorRole = false;
                    let isSellerRole = false;

                    // 1. Check Supervisor in dim_supervisores or dim_vendedores
                    if (preDimVend && preDimVend.length > 0) {
                        preDimVend.forEach(v => {
                            const supCode = String(v.codsupervisor || v.supervisor || '').trim().toLowerCase();
                            const vendCode = String(v.codigo || v.codusur || '').trim().toLowerCase();
                            if (supCode === normRole) {
                                isSupervisorRole = true;
                                if (vendCode) supervisedSellers.add(vendCode);
                            }
                        });
                    }
                    if (preDimSup && preDimSup.length > 0) {
                        preDimSup.forEach(s => {
                            const supCode = String(s.codigo || s.codsupervisor || '').trim().toLowerCase();
                            if (supCode === normRole) isSupervisorRole = true;
                        });
                    }

                    // 2. Check Trade Hierarchy (Coordinator, Co-Coordinator, Promoter)
                    if (preHierarchy && preHierarchy.length > 0) {
                        preHierarchy.forEach(h => {
                            const coord = String(h.cod_coord || '').trim().toLowerCase();
                            const cocoord = String(h.cod_cocoord || '').trim().toLowerCase();
                            const promotor = String(h.cod_promotor || '').trim().toLowerCase();

                            if (coord === normRole || cocoord === normRole || promotor === normRole) {
                                if (promotor) allowedPromoters.add(promotor);
                            }
                        });
                    }

                    // 3. Check Seller Role directly
                    if (!isSupervisorRole && allowedPromoters.size === 0) {
                        if (preDimVend && preDimVend.length > 0) {
                            const matchSeller = preDimVend.find(v => String(v.codigo || v.codusur || '').trim().toLowerCase() === normRole);
                            if (matchSeller) isSellerRole = true;
                        }
                    }

                    const walletClients = new Set();

                    // Map Promoters -> Clients via data_client_promoters
                    if (allowedPromoters.size > 0 && preClientPromoters && preClientPromoters.length > 0) {
                        preClientPromoters.forEach(cp => {
                            const pCode = String(cp.promoter_code || '').trim().toLowerCase();
                            if (allowedPromoters.has(pCode) && cp.client_code) {
                                walletClients.add(normalizeKey(cp.client_code));
                            }
                        });
                    }

                    if (allowedPromoters.size > 0) {
                        console.log("[Init] Role '" + role + "' resolved as Trade (Promoters: " + allowedPromoters.size + "). Wallet clients: " + walletClients.size);
                        scopedClientCodes = walletClients;
                    } else if (isSupervisorRole) {
                        console.log("[Init] Role '" + role + "' resolved as Supervisor. Subordinate Sellers: " + supervisedSellers.size);
                        scopedSellerCodes = supervisedSellers;
                    } else if (isSellerRole) {
                        console.log("[Init] Role '" + role + "' resolved as Seller / RCA.");
                        scopedSellerCodes = new Set([normRole]);
                    } else {
                        // Fallback: Check if user is mapped directly in client_promoters
                        if (preClientPromoters && preClientPromoters.length > 0) {
                            preClientPromoters.forEach(cp => {
                                if (String(cp.promoter_code || '').trim().toLowerCase() === normRole && cp.client_code) {
                                    walletClients.add(normalizeKey(cp.client_code));
                                }
                            });
                        }
                        if (walletClients.size > 0) {
                            console.log("[Init] Role '" + role + "' matched " + walletClients.size + " direct clients in client_promoters.");
                            scopedClientCodes = walletClients;
                        } else {
                            console.warn("[Init] Role '" + role + "' did not match the hierarchy or seller dimensions.");
                            scopedClientCodes = walletClients;
                        }
                    }

                    if (scopedSellerCodes?.size) {
                        // Orders store the seller name. Only use names that identify a single seller code.
                        const sellersByName = new Map();
                        for (const seller of preDimVend) {
                            const name = String(seller.nome || '').trim();
                            const code = String(seller.codigo || seller.codusur || '').trim().toLowerCase();
                            if (!name || !code) continue;

                            const key = name.toLowerCase();
                            if (!sellersByName.has(key)) sellersByName.set(key, new Set());
                            sellersByName.get(key).add(code);
                        }

                        for (const seller of preDimVend) {
                            const name = String(seller.nome || '').trim();
                            const code = String(seller.codigo || seller.codusur || '').trim().toLowerCase();
                            if (scopedSellerCodes.has(code) && sellersByName.get(name.toLowerCase())?.size === 1) {
                                scopedOrderSellerNames.add(name);
                            }
                        }
                    }
                }

                const noRows = q => q.eq('id', '00000000-0000-0000-0000-000000000000');

                // Filter Functions for Supabase Queries
                const applyClientFilter = (q) => {
                    if (isAdm) return q;
                    if (scopedClientCodes !== null) {
                        if (scopedClientCodes.size === 0) return noRows(q);
                        const codesArray = Array.from(scopedClientCodes);
                        // Sales source for the existing three-way Itao allocation only.
                        // This does not add 3297 to the user's client portfolio.
                        if (['541', '544', '546'].some(code => scopedClientCodes.has(code)) && !scopedClientCodes.has('3297')) {
                            codesArray.push('3297');
                        }
                        return q.in('codcli', codesArray);
                    }
                    const sellersArray = Array.from(scopedSellerCodes || []);
                    if (sellersArray.length === 0) return noRows(q);
                    if (sellersArray.length === 1) return q.eq('codusur', sellersArray[0]);
                    return q.in('codusur', sellersArray);
                };

                const applyOrderFilter = (q) => {
                    if (isAdm || scopedClientCodes !== null) return applyClientFilter(q);
                    const names = Array.from(scopedOrderSellerNames);
                    if (names.length === 0) return noRows(q);
                    if (names.length === 1) return q.eq('nome', names[0]);
                    return q.in('nome', names);
                };

                const applyClientTableFilter = (q) => {
                    if (isAdm) return q;
                    if (scopedClientCodes !== null) {
                        if (scopedClientCodes.size === 0) return noRows(q);
                        const codesArray = Array.from(scopedClientCodes);
                        return q.in('codigo_cliente', codesArray);
                    }
                    const sellersArray = Array.from(scopedSellerCodes || []);
                    if (sellersArray.length === 0) return noRows(q);
                    if (sellersArray.length === 1) return q.eq('rca1', sellersArray[0]);
                    return q.in('rca1', sellersArray);
                };

                // Helper to decide source (Cache vs Fetch)
                const getOrFetch = (tableName, cols, type, format, pk, filter, cacheKey, loadingLabel) => {
                    if (tablesToFetch.has(tableName)) { 
                        if (loadingLabel && !staleWhileRevalidate) addLoadingLabel(loadingLabel);
                        return fetchAll(tableName, cols, type, format, pk, filter).then(res => {
                            if (loadingLabel && !staleWhileRevalidate) removeLoadingLabel(loadingLabel);
                            return res;
                        }).catch(err => {
                            if (loadingLabel && !staleWhileRevalidate) removeLoadingLabel(loadingLabel);
                            throw err;
                        });
                    } else {
                        return Promise.resolve(cachedData[cacheKey]);
                    }
                };

                // Wrapper for direct fetchAll to handle labels
                const fetchWithLabel = (table, cols, type, fmt, pk, filter, label) => {
                    if (label && !staleWhileRevalidate) addLoadingLabel(label);
                    return fetchAll(table, cols, type, fmt, pk, filter).then(res => {
                        if (label && !staleWhileRevalidate) removeLoadingLabel(label);
                        return res;
                    }).catch(err => {
                        if (label && !staleWhileRevalidate) removeLoadingLabel(label);
                        throw err;
                    });
                };

                if (staleWhileRevalidate) {
                    console.log("[SWR] Iniciando painel com cache local enquanto carrega...");
                    detailed = cachedData.detailed;
                    history = cachedData.history;
                    clients = cachedData.clients;
                    products = cachedData.products;
                    activeProds = cachedData.activeProds;
                    stock = cachedData.stock;
                    innovations = cachedData.innovations;
                    metadata = cachedData.metadata;
                    orders = cachedData.orders;
                    hierarchy = cachedData.hierarchy;
                    clientPromoters = cachedData.clientPromoters || [];
                    clientCoordinates = cachedData.clientCoordinates || [];
                    titulos = cachedData.titulos;
                    nota_perfeita = cachedData.nota_perfeita;
                    metas_pesquisas = cachedData.metas_pesquisas;
                    metas_lojaperfeita = cachedData.metas_lojaperfeita;
                    relacao_rota_involves = cachedData.relacao_rota_involves;
                    dim_vendedores = cachedData.dim_vendedores;
                    dim_supervisores = cachedData.dim_supervisores;
                    dim_fornecedores = cachedData.dim_fornecedores;
                    dim_produtos = cachedData.dim_produtos;
                    config_city_branches = cachedData.config_city_branches;
                    
                    window.dashboardData = { detailed, history, clients, products, activeProds, stock, innovations, metadata, orders, clientCoordinates, hierarchy, clientPromoters, titulos, nota_perfeita, metas_pesquisas, metas_lojaperfeita, relacao_rota_involves, dim_vendedores, dim_supervisores, dim_fornecedores, dim_produtos, config_city_branches };
                    window.dashboardDataLoaded = true;

                    // Trigger immediate render
                    const event = new CustomEvent('dashboardDataReady', { detail: { useCache: true, staleWhileRevalidate: true } });
                    document.dispatchEvent(event);

                    if (loader) loader.classList.add('hidden');
                    if (dashboardView) dashboardView.classList.remove('hidden');
                }

                const [detailedUpper, historyUpper, clientsUpper, productsFetched, activeProdsFetched, stockFetched, metadataFetched, ordersUpper, clientCoordinatesFetched, hierarchyFetched, clientPromotersFetched, notaPerfeitaFetched, metasPesquisasFetched, metasLojaPerfeitaFetched, relacaoRotaInvolvesFetched, dimVendedoresFetched, dimSupervisoresFetched, dimFornecedoresFetched, dimProdutosFetched, configCityBranchesFetched] = await Promise.all([
                    getOrFetch('data_detailed', colsDetailed, 'sales', 'columnar', 'id', applyClientFilter, 'detailed', 'Sincronizando vendas...'),
                    getOrFetch('data_history', colsDetailed, 'history', 'columnar', 'id', applyClientFilter, 'history', 'Carregando histórico...'),
                    getOrFetch('data_clients', colsClients, 'clients', 'columnar', 'id', applyClientTableFilter, 'clients', 'Baixando base de clientes...'),
                    getOrFetch('data_product_details', null, null, 'object', 'code', null, 'products', 'Atualizando catálogo...'),
                    getOrFetch('data_active_products', null, null, 'object', 'code', null, 'activeProds', 'Verificando mix ativo...'),
                    getOrFetch('data_stock', colsStock, 'stock', 'columnar', 'id', null, 'stock', 'Sincronizando estoque...'),
                    fetchWithLabel('data_metadata', null, null, 'object', 'key', null, 'Verificando metadados...'), // Always fetch metadata fresh
                    getOrFetch('data_orders', colsOrders, 'orders', 'object', 'id', applyOrderFilter, 'orders', 'Verificando pedidos...'),
                    fetchWithLabel('data_client_coordinates', null, null, 'object', 'client_code', null, 'Atualizando geolocalização...'),
                    getOrFetch('data_hierarchy', null, null, 'object', 'id', null, 'hierarchy', 'Carregando hierarquia...'),
                    getOrFetch('data_client_promoters', null, null, 'object', 'client_code', null, 'clientPromoters', 'Sincronizando roteiros...'),
                    getOrFetch('data_nota_perfeita', null, null, 'object', 'id', null, 'nota_perfeita', 'Atualizando nota perfeita...'),
                    getOrFetch('data_metas_pesquisas', null, null, 'object', 'id', null, 'metas_pesquisas', 'Baixando metas de pesquisas...'),
                    getOrFetch('data_metas_loja_perfeita', null, null, 'object', 'id', null, 'metas_lojaperfeita', 'Baixando metas de loja perfeita...'),
                    getOrFetch('relacao_rota_involves', null, null, 'object', 'id', null, 'relacao_rota_involves', 'Carregando rotas...'),
                    getOrFetch('dim_vendedores', null, null, 'object', 'codigo', null, 'dim_vendedores', 'Baixando vendedores...'),
                    getOrFetch('dim_supervisores', null, null, 'object', 'codigo', null, 'dim_supervisores', 'Baixando supervisores...'),
                    getOrFetch('dim_fornecedores', null, null, 'object', 'codigo', null, 'dim_fornecedores', 'Baixando fornecedores...'),
                    getOrFetch('dim_produtos', null, null, 'object', 'codigo', null, 'dim_produtos', 'Baixando produtos...'),
                    getOrFetch('config_city_branches', null, null, 'object', 'id', null, 'config_city_branches', 'Baixando filiais...')
                ]);

                detailed = detailedUpper;
                history = historyUpper;
                clients = clientsUpper;
                products = productsFetched;
                activeProds = activeProdsFetched;
                stock = stockFetched;
                metadata = metadataFetched;
                orders = ordersUpper;
                clientCoordinates = clientCoordinatesFetched;
                hierarchy = hierarchyFetched;
                clientPromoters = clientPromotersFetched;
                nota_perfeita = notaPerfeitaFetched;
                metas_pesquisas = metasPesquisasFetched;
                metas_lojaperfeita = metasLojaPerfeitaFetched;
                relacao_rota_involves = relacaoRotaInvolvesFetched;
                dim_vendedores = dimVendedoresFetched;
                dim_supervisores = dimSupervisoresFetched;
                dim_fornecedores = dimFornecedoresFetched;
                dim_produtos = dimProdutosFetched;
                if (configCityBranchesFetched && configCityBranchesFetched.length > 0) {
                    configCityBranchesFetched.forEach(r => {
                        if (r.cidade) {
                            r.cidade = r.cidade.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase();
                        }
                    });
                }
                config_city_branches = configCityBranchesFetched;

                // Update Cache with Merged Data
                const dataToCache = { cacheRevision,
                        detailed, history, clients, products, activeProds, stock, innovations, metadata, orders, clientCoordinates, hierarchy, clientPromoters, titulos, nota_perfeita, metas_pesquisas, metas_lojaperfeita, relacao_rota_involves, dim_vendedores, dim_supervisores, dim_fornecedores, dim_produtos, config_city_branches
                    };
                    saveToCache('dashboardData', dataToCache).then(() => {
                        console.log('Dados atualizados salvos no cache.');
                        if (staleWhileRevalidate) {
                            showUpdateToast();
                        }
                    });
            }

            // Clear loading states (optional, but good practice)
            activeLoadingLabels.clear();
            updateLoadingText(); // Reset to "Processando..." or similar if logic dictates, but we are moving to next step
            loaderText.textContent = 'Finalizando processamento...';

            // Normalize Client Promoters Keys (Ensure consistency with Clients)
            if (clientPromoters && clientPromoters.length > 0) {
                 clientPromoters.forEach(p => {
                     if (p.client_code) p.client_code = normalizeKey(p.client_code);
                 });
            }

            // --- MERGE PROMOTERS INTO CLIENTS ---
            // Build Map of Promoter Codes and Itinerary Data
            const promoterMap = new Map();
            const clientPromotersMap = new Map();

            if (clientPromoters && clientPromoters.length > 0) {
                clientPromoters.forEach(p => {
                    if (p.client_code && p.promoter_code) {
                        const normKey = normalizeKey(p.client_code);
                        // promoterMap used for merging into clients (last one wins if dirty)
                        promoterMap.set(normKey, {
                            code: String(p.promoter_code).trim(),
                            frequency: p.itinerary_frequency || '',
                            nextDate: p.itinerary_ref_date || '',
                            days: p.itinerary_days || ''
                        });

                        // clientPromotersMap used for fast lookup of ALL entries (for deletes/updates)
                        if (!clientPromotersMap.has(normKey)) {
                            clientPromotersMap.set(normKey, []);
                        }
                        clientPromotersMap.get(normKey).push(p);
                    }
                });
            }

            // Inject into Clients Columnar Data
            if (clients && clients.values) {
                // Ensure columns exist
                if (!clients.columns.includes('PROMOTOR')) {
                    clients.columns.push('PROMOTOR');
                    clients.values['PROMOTOR'] = new Array(clients.length).fill('');
                }
                if (!clients.columns.includes('ITINERARY_FREQUENCY')) {
                    clients.columns.push('ITINERARY_FREQUENCY');
                    clients.values['ITINERARY_FREQUENCY'] = new Array(clients.length).fill('');
                }
                if (!clients.columns.includes('ITINERARY_NEXT_DATE')) {
                    clients.columns.push('ITINERARY_NEXT_DATE');
                    clients.values['ITINERARY_NEXT_DATE'] = new Array(clients.length).fill('');
                }
                if (!clients.columns.includes('ITINERARY_DAYS')) {
                    clients.columns.push('ITINERARY_DAYS');
                    clients.values['ITINERARY_DAYS'] = new Array(clients.length).fill('');
                }

                const clientCodes = clients.values['CODIGO_CLIENTE'] || clients.values['Código'];
                const promoterValues = clients.values['PROMOTOR'];
                const freqValues = clients.values['ITINERARY_FREQUENCY'];
                const nextDateValues = clients.values['ITINERARY_NEXT_DATE'];
                const daysValues = clients.values['ITINERARY_DAYS'];
                
                // Fallback: Use RCA 1 if Promotor is missing (Legacy Support)
                const rcaValues = clients.values['RCA 1'] || clients.values['RCA1'];

                console.log(`[Init] Merging Promoters. Map Size: ${promoterMap.size}. Clients: ${clients.length}`);

                if (clientCodes) {
                    let updatedCount = 0;
                    let fallbackCount = 0;
                    for (let i = 0; i < clients.length; i++) {
                        const code = normalizeKey(clientCodes[i]);
                        const promoterData = promoterMap.get(code);
                        
                        if (promoterData) {
                            promoterValues[i] = promoterData.code;
                            freqValues[i] = promoterData.frequency;
                            nextDateValues[i] = promoterData.nextDate;
                            daysValues[i] = promoterData.days;
                            updatedCount++;
                        } else if ((!promoterValues[i] || promoterValues[i] === '') && rcaValues && rcaValues[i]) {
                             // Fallback to RCA 1 if explicit Promotor is empty
                             promoterValues[i] = String(rcaValues[i]).trim();
                             fallbackCount++;
                        }
                    }
                    console.log(`[Init] Merge Complete. Updated from New Table: ${updatedCount}. Fallback to RCA1: ${fallbackCount}.`);
                }
            }
            // ------------------------------------

            // Reconstruct Helper Maps
            const productDetailsMap = {};
            if (products && products.length) {
                products.forEach(p => {
                    productDetailsMap[p.code] = {
                        descricao: p.descricao,
                        fornecedor: p.fornecedor,
                        codfor: p.codfor,
                        dtCadastro: p.dtcadastro ? new Date(p.dtcadastro).getTime() : null,
                        qtde_master: p.qtde_master || 1,
                        ...p
                    };
                });
            }

            const activeProductCodes = activeProds.map(p => p.code);

            const stockMap05 = {};
            const stockMap08 = {};
            if (stock && stock.values) {
                const pCodes = stock.values['PRODUCT_CODE'];
                const filials = stock.values['FILIAL'];
                const qtys = stock.values['STOCK_QTY'];
                if (Array.isArray(pCodes) && Array.isArray(filials) && Array.isArray(qtys)) {
                    const len = Math.min(stock.length, pCodes.length, filials.length, qtys.length);
                    for (let i = 0; i < len; i++) {
                        const code = pCodes[i];
                        const fil = filials[i];
                        const qty = qtys[i];
                        if (fil === '05') stockMap05[code] = qty;
                        if (fil === '08') stockMap08[code] = qty;
                    }
                } else {
                    console.error('[Init] Invalid stock columnar data; omitting stock indicators, not sales.', {columns: stock.columns});
                }
            }

            // Calculate Last Sale Date (Columnar optimized)
            let lastSale = 0;
            if (detailed.values && detailed.values['DTPED']) {
                const dtpeds = detailed.values['DTPED'];
                const len = dtpeds.length;
                for(let i=0; i<len; i++) {
                    if (dtpeds[i] > lastSale) lastSale = dtpeds[i];
                }
            } else if (Array.isArray(detailed) && detailed.length > 0) {
                 lastSale = detailed.reduce((max, p) => p.DTPED > max ? p.DTPED : max, 0);
            }
            if (lastSale === 0) lastSale = Date.now();

            detailed = window.allocateItaoDataset(detailed, clients);
            const originalHistory = history;
            history = window.allocateItaoDataset(history, clients);
            // Orders use the same attribution as item sales (including pending orders).
            const orderColumns = Array.from(new Set((orders || []).flatMap(row => Object.keys(row))));
            if (orderColumns.length) {
                const orderData = {columns: orderColumns, values: Object.fromEntries(orderColumns.map(col => [col, orders.map(row => row[col])])), length: orders.length};
                const allocatedOrders = window.allocateItaoDataset(orderData, clients);
                orders = Array.from({length: allocatedOrders.length}, (_, i) => Object.fromEntries(orderColumns.map(col => [col, allocatedOrders.values[col][i]])));
            }

            // --- FILTERING LOGIC ---
            // If user is not 'adm', filter data based on hierarchy
            const role = window.userRole;
            let filteredDetailed = detailed;
            let filteredHistory = history;
            let filteredClients = clients;
            let filteredOrders = orders;

            if (role && role !== 'adm') {
                if (!hierarchy || hierarchy.length === 0) {
                     console.warn(`[Access Control] Role '${role}' is not admin, but Hierarchy Data is missing. Enforcing empty view for security.`);
                     // Return empty data if hierarchy not loaded to prevent data leakage
                     filteredClients = { columns: clients.columns, values: {}, length: 0 };
                     clients.columns.forEach(c => filteredClients.values[c] = []);

                     filteredDetailed = { columns: detailed.columns, values: {}, length: 0 };
                     detailed.columns.forEach(c => filteredDetailed.values[c] = []);

                     filteredHistory = { columns: history.columns, values: {}, length: 0 };
                     history.columns.forEach(c => filteredHistory.values[c] = []);

                     filteredOrders = [];
                } else {
                    // Resolve allowed promoters (Trade Hierarchy)
                    const allowedPromoters = new Set();
                    const normalizedRole = role.trim().toLowerCase();

                    // Check if Role matches any Supervisor Code in Sales Data
                    let isSupervisor = false;
                    const supervisedSellers = new Set();

                    const checkSupervisorData = (dataset) => {
                        if (dataset && dataset.values && dataset.values['CODSUPERVISOR']) {
                            const supCol = dataset.values['CODSUPERVISOR'];
                            const sellerCol = dataset.values['CODUSUR'];

                            // Check if ANY row has this supervisor code (case insensitive)
                            for(let i=0; i<dataset.length; i++) {
                                const rowSup = String(supCol[i] || '').trim().toLowerCase();
                                if (rowSup === normalizedRole) {
                                    isSupervisor = true;
                                    if (sellerCol[i]) supervisedSellers.add(String(sellerCol[i]).trim());
                                }
                            }
                        }
                    };

                    checkSupervisorData(detailed);
                    checkSupervisorData(history);

                    // Check if Role matches any Seller Code (RCA) in Sales Data or Clients
                    let isSeller = false;
                    if (!isSupervisor) { // Optimization: Can't be both effectively in this logic context usually
                        if (detailed.values && detailed.values['CODUSUR']) {
                            const sellerCol = detailed.values['CODUSUR'];
                            for(let i=0; i<detailed.length; i++) {
                                if (String(sellerCol[i] || '').trim().toLowerCase() === normalizedRole) {
                                    isSeller = true;
                                    break;
                                }
                            }
                        }
                        if (!isSeller && clients.values && (clients.values['RCA 1'] || clients.values['RCA1'])) {
                             const rcaCol = clients.values['RCA 1'] || clients.values['RCA1'];
                             for(let i=0; i<clients.length; i++) {
                                 if (String(rcaCol[i] || '').trim().toLowerCase() === normalizedRole) {
                                     isSeller = true;
                                     break;
                                 }
                             }
                        }
                    }

                    // Hierarchy Logic (Trade)
                    hierarchy.forEach(h => {
                        const coord = (h.cod_coord || '').trim().toLowerCase();
                        const cocoord = (h.cod_cocoord || '').trim().toLowerCase();
                        const promotor = (h.cod_promotor || '').trim().toLowerCase();

                        // If user is coordinator, allow all promoters under them
                        if (coord === normalizedRole) allowedPromoters.add(promotor);
                        // If user is co-coordinator
                        else if (cocoord === normalizedRole) allowedPromoters.add(promotor);
                        // If user is promoter
                        else if (promotor === normalizedRole) allowedPromoters.add(promotor);
                    });

                    // APPLY FILTERS (Source of Truth: Wallet/Carteira)

                    // Unified Client Allowlist (The "Wallet")
                    const walletClientCodes = new Set();

                    // --- 1. DEFINE WALLET (FROM DATA_CLIENTS) ---
                    if (allowedPromoters.size > 0) {
                        // PROMOTER / COORDINATOR LOGIC
                        console.log(`[Access Control] Filtering for Trade Role '${role}'. Allowed Promoters: ${allowedPromoters.size}`);
                        
                        const promotorCol = clients.values['PROMOTOR'] || [];
                        const clientCodesCol = clients.values['CODIGO_CLIENTE'] || clients.values['Código'] || [];

                        for(let i=0; i<clients.length; i++) {
                            const p = String(promotorCol[i] || '').trim().toLowerCase();
                            if (allowedPromoters.has(p)) {
                                walletClientCodes.add(normalizeKey(clientCodesCol[i]));
                            }
                        }

                    } else if (isSupervisor) {
                        // SUPERVISOR LOGIC
                        console.log(`[Access Control] Filtering for Supervisor Role '${role}'. Subordinate Sellers: ${supervisedSellers.size}`);
                        window.userIsSupervisor = true;
                        window.userSupervisorCode = normalizedRole;

                        // Wallet source: Clients where RCA 1 matches any of the Supervisor's Sellers
                        const rcaCol = clients.values['RCA 1'] || clients.values['RCA1'] || [];
                        const clientCodesCol = clients.values['CODIGO_CLIENTE'] || clients.values['Código'] || [];

                        for(let i=0; i<clients.length; i++) {
                            const rca = String(rcaCol[i] || '').trim();
                            if (supervisedSellers.has(rca)) {
                                walletClientCodes.add(normalizeKey(clientCodesCol[i]));
                            }
                        }

                    } else if (isSeller) {
                        // SELLER LOGIC
                        console.log(`[Access Control] Filtering for Seller Role '${role}'`);
                        window.userIsSeller = true;
                        window.userSellerCode = normalizedRole;

                        // Wallet source: Clients where RCA 1 matches the User Code
                        const rcaCol = clients.values['RCA 1'] || clients.values['RCA1'] || [];
                        const clientCodesCol = clients.values['CODIGO_CLIENTE'] || clients.values['Código'] || [];

                        for(let i=0; i<clients.length; i++) {
                            const rca = String(rcaCol[i] || '').trim().toLowerCase();
                            if (rca === normalizedRole) {
                                walletClientCodes.add(normalizeKey(clientCodesCol[i]));
                            }
                        }
                    }

                    // --- 1.5 FIND GHOST CLIENTS (IN CURRENT SALES BUT NOT IN WALLET) ---
                    // Rule: If a client has sales THIS MONTH for this Supervisor/Seller, include them in current view,
                    // even if they are missing from data_clients. History remains strictly filtered by Wallet.
                    const salesBasedClientCodes = new Set();
                    
                    if (detailed.length > 0 && (isSupervisor || isSeller)) {
                        const supCol = detailed.values['CODSUPERVISOR'] || [];
                        const sellerCol = detailed.values['CODUSUR'] || []; // RCA Code
                        const cliCol = detailed.values['CODCLI'] || [];
                        const len = detailed.length;

                        for(let i=0; i<len; i++) {
                            const rowSup = String(supCol[i] || '').trim().toLowerCase();
                            const rowSeller = String(sellerCol[i] || '').trim();
                            const codCli = normalizeKey(cliCol[i]);

                            let isMine = false;
                            if (isSupervisor) {
                                if (rowSup === normalizedRole) isMine = true;
                                else if (supervisedSellers.has(rowSeller)) isMine = true;
                            } else if (isSeller) {
                                // Match RCA Code
                                if (rowSeller.toLowerCase() === normalizedRole) isMine = true;
                            }

                            if (isMine) {
                                salesBasedClientCodes.add(codCli);
                            }
                        }
                        console.log(`[Access Control] Found ${salesBasedClientCodes.size} clients in current sales.`);
                    }

                    // --- 2. APPLY FILTER TO ALL DATASETS ---
                    // Scope for Current Data (Detailed, Orders): Wallet OR Sales
                    const allowedCurrentCodes = new Set([...walletClientCodes, ...salesBasedClientCodes]);
                    // Scope for History: Wallet ONLY
                    const allowedHistoryCodes = walletClientCodes;

                    if (allowedCurrentCodes.size > 0) {
                        console.log(`[Access Control] Wallet Size: ${walletClientCodes.size}. Current View Scope: ${allowedCurrentCodes.size}.`);

                        // A. Filter Clients (Strictly Wallet - Ghost clients don't exist in data_clients table anyway)
                        const newClientsValues = {};
                        clients.columns.forEach(c => newClientsValues[c] = []);
                        let newClientsLen = 0;
                        const clientCodesCol = clients.values['CODIGO_CLIENTE'] || clients.values['Código'] || [];

                        for(let i=0; i<clients.length; i++) {
                            if (walletClientCodes.has(normalizeKey(clientCodesCol[i]))) {
                                clients.columns.forEach(c => newClientsValues[c].push(clients.values[c][i]));
                                newClientsLen++;
                            }
                        }
                        filteredClients = { columns: clients.columns, values: newClientsValues, length: newClientsLen };

                        // B. Filter Detailed (Sales) - Union Scope (Wallet + Ghost)
                        const detCodCliCol = detailed.values['CODCLI'] || [];
                        const newDetailedValues = {};
                        detailed.columns.forEach(c => newDetailedValues[c] = []);
                        let newDetailedLen = 0;

                        for(let i=0; i<detailed.length; i++) {
                            if (allowedCurrentCodes.has(normalizeKey(detCodCliCol[i]))) {
                                detailed.columns.forEach(c => newDetailedValues[c].push(detailed.values[c][i]));
                                newDetailedLen++;
                            }
                        }
                        filteredDetailed = { columns: detailed.columns, values: newDetailedValues, length: newDetailedLen };

                        // C. Filter History - Strict Wallet Filter
                        const histCodCliCol = history.values['CODCLI'] || [];
                        const newHistoryValues = {};
                        history.columns.forEach(c => newHistoryValues[c] = []);
                        let newHistoryLen = 0;

                        for(let i=0; i<history.length; i++) {
                            if (allowedHistoryCodes.has(normalizeKey(histCodCliCol[i]))) {
                                history.columns.forEach(c => newHistoryValues[c].push(history.values[c][i]));
                                newHistoryLen++;
                            }
                        }
                        filteredHistory = { columns: history.columns, values: newHistoryValues, length: newHistoryLen };

                        // D. Filter Orders - Union Scope
                        filteredOrders = orders.filter(o => allowedCurrentCodes.has(normalizeKey(o.CODCLI || o.codcli)));

                    } else {
                        console.warn(`[Access Control] Role '${role}' not found in hierarchy, supervisor list, or seller list. Showing empty view.`);
                        // Return empty data if role not found anywhere
                        filteredClients = { columns: clients.columns, values: {}, length: 0 };
                        clients.columns.forEach(c => filteredClients.values[c] = []);

                        filteredDetailed = { columns: detailed.columns, values: {}, length: 0 };
                        detailed.columns.forEach(c => filteredDetailed.values[c] = []);

                        filteredHistory = { columns: history.columns, values: {}, length: 0 };
                        history.columns.forEach(c => filteredHistory.values[c] = []);

                        filteredOrders = [];
                    }
                }
            }

            // Keep an exact 3297 reference for the Metas table only, and only
            // when the original client belongs to this user's filtered wallet.
            const itaoGoalsReferenceHistory = [];
            const visibleClientCodes = filteredClients.values['CODIGO_CLIENTE'] || filteredClients.values['Código'] || [];
            if (history !== originalHistory && visibleClientCodes.some(code => normalizeKey(code) === '3297')) {
                const raw = originalHistory.values;
                const originalCodes = raw.CODCLI || raw.codcli || [];
                const fields = ['CODFOR', 'PRODUTO', 'TIPOVENDA', 'DTPED', 'VLVENDA', 'TOTPESOLIQ'];
                for (let i = 0; i < originalCodes.length; i++) {
                    if (normalizeKey(originalCodes[i]) !== '3297') continue;
                    itaoGoalsReferenceHistory.push(Object.fromEntries(fields.map(key => [key, (raw[key] || raw[key.toLowerCase()])?.[i]])));
                }
            }

            const embeddedData = {
                itaoGoalsReferenceHistory,
                detailed: filteredDetailed,
                history: filteredHistory,
                clients: filteredClients,
                byOrder: filteredOrders,
                products: products,
                stockMap05: stockMap05,
                stockMap08: stockMap08,
                innovationsMonth: innovations,
                activeProductCodes: activeProductCodes,
                productDetails: productDetailsMap,
                metadata: metadata,
                hierarchy: hierarchy,
                clientPromoters: clientPromoters,
                clientPromotersMap: clientPromotersMap,
                clientCoordinates: clientCoordinates,
                titulos: titulos,
                nota_perfeita: nota_perfeita,
                metas_pesquisas: metas_pesquisas,
                metas_lojaperfeita: metas_lojaperfeita,
                relacao_rota_involves: relacao_rota_involves,
                dim_vendedores: dim_vendedores,
                dim_supervisores: dim_supervisores,
                dim_fornecedores: dim_fornecedores,
                dim_produtos: dim_produtos,
                config_city_branches: config_city_branches,
                passedWorkingDaysCurrentMonth: 1,
                isColumnar: true
            };

            // Update Generation Date UI
            const lastUpdateText = document.getElementById('last-update-text');
            if (lastUpdateText) {
                let displayDate = lastSale;

                // Try to get from metadata first (Actual Upload Time)
                if (embeddedData.metadata && Array.isArray(embeddedData.metadata)) {
                    const metaUpdate = embeddedData.metadata.find(m => m.key === 'last_update');
                    if (metaUpdate && metaUpdate.value) {
                        displayDate = metaUpdate.value;
                    }
                }

                const dateObj = new Date(displayDate);
                if (!isNaN(dateObj.getTime())) {
                    const formattedDate = dateObj.toLocaleString('pt-BR');
                    lastUpdateText.textContent = `Sistema Ativo • ${formattedDate}`;
                }
            }

            if (embeddedData.config_city_branches && embeddedData.config_city_branches.length > 0) {
                embeddedData.config_city_branches.forEach(r => {
                    if (r.cidade) {
                        r.cidade = r.cidade.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase();
                    }
                });
            }
            window.PrimeCatalogVisibility.apply(embeddedData);
            window.embeddedData = embeddedData;
            window.isDataLoaded = true;

            // Inject Logic
            const scriptEl = document.createElement('script');
            scriptEl.src = 'js/app/app.js?v=' + Date.now();
            scriptEl.onload = () => {
                loader.classList.add('hidden');
                document.getElementById('content-wrapper').classList.remove('hidden');
                const topNav = document.getElementById('top-navbar');
                if (topNav) topNav.classList.remove('hidden');
            };
            document.body.appendChild(scriptEl);

        } catch (e) {
            console.error(e);
            loaderText.textContent = 'Erro: ' + e.message;
        } finally {
            window.primeDashboardLoading = false;
        }
    }
    document.addEventListener('DOMContentLoaded', () => {
        const { createClient } = supabase;
        const buildSupabaseClient = (auth) => createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
            ...(auth ? { auth } : {}),
            global: { fetch: window.createDashboardReadFetch(window.fetch.bind(window), () => window.supabaseClient, SUPABASE_URL) }
        });
        const mainClient = buildSupabaseClient();
        const supabaseClient = window.supabaseClient = window.PrimePromoterTest?.use(mainClient, buildSupabaseClient) || mainClient;
        window.PrimePromoterTest?.bind(supabaseClient);

        // --- REMEMBER ME LOGIC (Pre-fill) ---
        const emailInput = document.getElementById('email');
        const rememberCheckbox = document.getElementById('remember-me');
        if (emailInput && rememberCheckbox) {
            const savedEmail = localStorage.getItem('prime_saved_email');
            const savedUA = localStorage.getItem('prime_saved_ua');

            // Check if saved data exists and matches current browser profile (User Agent)
            if (savedEmail && savedUA === navigator.userAgent) {
                emailInput.value = savedEmail;
                rememberCheckbox.checked = true;
            }
        }

        // Gatekeeper Logic
        const loginButton = document.getElementById('login-google-btn');
        const telaLogin = document.getElementById('tela-login');
        const telaLoading = document.getElementById('tela-loading');
        const telaPendente = document.getElementById('tela-pendente');

        // New Login Elements (Updated IDs)
        const formSignin = document.getElementById('loginForm');
        const formSignup = document.getElementById('signupForm');
        const formForgot = document.getElementById('forgotForm');
        
        // Links / Buttons
        const linkSignup = document.getElementById('link-signup'); 
        const linkLoginFromSignup = document.getElementById('link-login-from-signup');
        const linkForgot = document.getElementById('link-forgot');
        const linkLoginFromForgot = document.getElementById('link-login-from-forgot');
        
        // Views
        const viewLogin = document.getElementById('view-login');
        const viewSignup = document.getElementById('view-signup');
        const viewForgot = document.getElementById('view-forgot');
        
        // Password Toggles
        const btnTogglePasswordSignin = document.getElementById('togglePassword');
        const inputPasswordSignin = document.getElementById('password');
        const btnTogglePasswordReset = document.getElementById('togglePasswordReset');
        const inputPasswordReset = document.getElementById('reset-password');
        // Signup toggle removed in new design
        const btnTogglePasswordSignup = null; 
        const inputPasswordSignup = document.getElementById('signup-password');

        // Toggle Logic
        if (linkSignup && viewLogin && viewSignup) {
            linkSignup.addEventListener('click', (e) => {
                e.preventDefault();
                viewLogin.classList.add('hidden');
                viewSignup.classList.remove('hidden');
                if (viewForgot) viewForgot.classList.add('hidden');
            });
        }

        if (linkLoginFromSignup && viewLogin && viewSignup) {
            linkLoginFromSignup.addEventListener('click', (e) => {
                e.preventDefault();
                viewSignup.classList.add('hidden');
                viewLogin.classList.remove('hidden');
            });
        }

        if (linkForgot && viewLogin && viewForgot) {
            linkForgot.addEventListener('click', (e) => {
                e.preventDefault();
                viewLogin.classList.add('hidden');
                viewSignup.classList.add('hidden');
                viewForgot.classList.remove('hidden');
            });
        }

        if (linkLoginFromForgot && viewLogin && viewForgot) {
            linkLoginFromForgot.addEventListener('click', (e) => {
                e.preventDefault();
                viewForgot.classList.add('hidden');
                viewLogin.classList.remove('hidden');
            });
        }

        // Reset Password Form Logic
        let isRecoveringPassword = false;
        const formReset = document.getElementById('resetForm');
        if (formReset) {
            formReset.addEventListener('submit', async (e) => {
                e.preventDefault();
                const pwd = document.getElementById('reset-password').value;
                const pwdConfirm = document.getElementById('reset-password-confirm').value;

                if (pwd !== pwdConfirm) {
                    window.showToast('error', 'As senhas não coincidem.');
                    return;
                }

                if (pwd.length < 6) {
                    window.showToast('error', 'A senha deve ter pelo menos 6 caracteres.');
                    return;
                }

                const btn = formReset.querySelector('button[type="submit"]');
                const oldText = btn.textContent;
                btn.disabled = true; btn.textContent = 'Salvando...';

                try {
                    const { data, error } = await supabaseClient.auth.updateUser({
                        password: pwd
                    });

                    if (error) {
                        window.handleSupabaseError(error);
                    } else {
                        isRecoveringPassword = false;
                        formReset.reset();
                        window.showToast('success', 'Senha atualizada com sucesso!');
                        // Trigger standard flow since they're implicitly logged in after update
                        const { data: { session } } = await supabaseClient.auth.getSession();
                        if (session) {
                            verifyUserProfile(session);
                        } else {
                            window.location.reload();
                        }
                    }
                } catch (err) {
                    console.error('Erro ao atualizar senha:', err);
                    window.showToast('error', 'Ocorreu um erro ao atualizar a senha.');
                } finally {
                    btn.disabled = false; btn.textContent = oldText;
                }
            });
        }

        // Forgot Password Submit Logic
        if (formForgot) {
            formForgot.addEventListener('submit', async (e) => {
                e.preventDefault();
                const email = document.getElementById('forgot-email').value.trim();
                
                const btn = formForgot.querySelector('button[type="submit"]');
                const oldText = btn.textContent;
                btn.disabled = true; btn.textContent = 'Enviando...';

                // Recovery must work while signed out. Supabase handles account lookup
                // without exposing profiles or revealing whether an email is registered.
                try {
                    const { data, error } = await supabaseClient.auth.resetPasswordForEmail(email, {
                        redirectTo: window.location.origin + window.location.pathname,
                    });

                    if (error) {
                        window.handleSupabaseError(error);
                    } else {
                        window.showToast('success', 'Se este e-mail estiver cadastrado, você receberá um link para redefinir sua senha.');
                        // Switch back to login view
                        if (viewForgot) viewForgot.classList.add('hidden');
                        if (viewLogin) viewLogin.classList.remove('hidden');
                    }

                } catch (err) {
                    console.error('Erro inesperado:', err);
                    window.showToast('error', 'Ocorreu um erro ao processar sua solicitação.');
                } finally {
                    btn.disabled = false; btn.textContent = oldText;
                }
            });
        }

        if (btnTogglePasswordReset && inputPasswordReset) {
            btnTogglePasswordReset.addEventListener('click', () => {
                const type = inputPasswordReset.getAttribute('type') === 'password' ? 'text' : 'password';
                inputPasswordReset.setAttribute('type', type);

                // Toggle Icon
                if (type === 'text') {
                    // Eye Off Icon
                    btnTogglePasswordReset.innerHTML = '<svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21"></path></svg>';
                } else {
                    // Eye Icon
                    btnTogglePasswordReset.innerHTML = '<svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"></path><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"></path></svg>';
                }
            });
        }

        if (btnTogglePasswordSignin && inputPasswordSignin) {
            btnTogglePasswordSignin.addEventListener('click', () => {
                const type = inputPasswordSignin.getAttribute('type') === 'password' ? 'text' : 'password';
                inputPasswordSignin.setAttribute('type', type);
                
                // Toggle Icon
                if (type === 'text') {
                    // Eye Off Icon
                    btnTogglePasswordSignin.innerHTML = '<svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21"></path></svg>';
                } else {
                    // Eye Icon
                    btnTogglePasswordSignin.innerHTML = '<svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"></path><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"></path></svg>';
                }
            });
        }


        // Password Toggle Logic
        if (btnTogglePasswordSignup && inputPasswordSignup) {
            btnTogglePasswordSignup.addEventListener('click', () => {
                const type = inputPasswordSignup.getAttribute('type') === 'password' ? 'text' : 'password';
                inputPasswordSignup.setAttribute('type', type);
                
                // Toggle Icon
                if (type === 'text') {
                    // Eye Off Icon
                    btnTogglePasswordSignup.innerHTML = '<svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21"></path></svg>';
                } else {
                    // Eye Icon
                    btnTogglePasswordSignup.innerHTML = '<svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"></path><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"></path></svg>';
                }
            });
        }

        // Logout Button Logic for Pending Screen
        const logoutButtonPendente = document.getElementById('logout-button-pendente');
        if (logoutButtonPendente) {
            logoutButtonPendente.addEventListener('click', async () => {
                const { error } = await supabaseClient.auth.signOut();
                if (error) console.error('Erro ao sair:', error);
                window.location.reload();
            });
        }

        // Google Login
        if (loginButton) {
            loginButton.addEventListener('click', async () => {
                await supabaseClient.auth.signInWithOAuth({
                    provider: 'google',
                    options: { redirectTo: window.location.origin + window.location.pathname }
                });
            });
        }

        // Email/Password Login
        if (formSignin) {
            formSignin.addEventListener('submit', async (e) => {
                e.preventDefault();
                const email = document.getElementById('email').value;
                const password = document.getElementById('password').value;
                const rememberMe = document.getElementById('remember-me');

                // Handle Remember Me Storage
                if (rememberMe && rememberMe.checked) {
                    localStorage.setItem('prime_saved_email', email);
                    localStorage.setItem('prime_saved_ua', navigator.userAgent);
                } else {
                    localStorage.removeItem('prime_saved_email');
                    localStorage.removeItem('prime_saved_ua');
                }
                
                const btn = formSignin.querySelector('button[type="submit"]');
                const oldText = btn.textContent;
                btn.disabled = true; btn.textContent = 'Entrando...';

                const { data, error } = await supabaseClient.auth.signInWithPassword({
                    email,
                    password
                });

                if (error) {
                    window.handleSupabaseError(error);
                    btn.disabled = false; btn.textContent = oldText;
                } else {
                    // Auth state change will handle the rest
                }
            });
        }

        // Sign Up Logic
        if (formSignup) {
            formSignup.addEventListener('submit', async (e) => {
                e.preventDefault();
                const name = document.getElementById('signup-name').value;
                const email = document.getElementById('signup-email').value;
                const phone = ''; 
                const password = document.getElementById('signup-password').value;

                // Validate Password
                // Min 8 chars, 1 upper, 1 lower, 1 special
                if (password.length < 8) {
                    window.showToast('warning', 'A senha deve ter no mínimo 8 caracteres.');
                    return;
                }
                if (!/[A-Z]/.test(password)) {
                    window.showToast('warning', 'A senha deve conter pelo menos uma letra maiúscula.');
                    return;
                }
                if (!/[a-z]/.test(password)) {
                    window.showToast('warning', 'A senha deve conter pelo menos uma letra minúscula.');
                    return;
                }
                if (!/[!@#$%^&*(),.?":{}|<>]/.test(password)) {
                    window.showToast('warning', 'A senha deve conter pelo menos um caractere especial.');
                    return;
                }

                const btn = formSignup.querySelector('button[type="submit"]');
                const oldText = btn.textContent;
                btn.disabled = true; btn.textContent = 'Cadastrando...';

                // Sign Up
                // Updated: Sending all metadata in signUp options so the database trigger can handle it atomically.
                const { data, error } = await supabaseClient.auth.signUp({
                    email,
                    password,
                    options: {
                        data: {
                            full_name: name,
                            phone: phone
                        }
                    }
                });

                if (error) {
                    window.handleSupabaseError(error);
                    btn.disabled = false; btn.textContent = oldText;
                    return;
                }

                if (data && data.user) {
                    window.showToast('success', 'Cadastro realizado! Sua conta aguarda aprovação manual.');
                    // Reload to show pending screen
                    setTimeout(() => window.location.reload(), 2000);
                }
            });
        }

        let isCheckingProfile = false;
        let isAppReady = false;

        async function verifyUserProfile(session) {
            if (isRecoveringPassword) return;
            if (window.isDataLoaded) {
                const telaLoading = document.getElementById('tela-loading');
                const telaLogin = document.getElementById('tela-login');
                if (telaLoading) telaLoading.classList.add('hidden');
                if (telaLogin) telaLogin.classList.add('hidden');
                return;
            }

            if (isCheckingProfile || !session || window.PrimePromoterTest?.matchesTestSession(session) === false) return;
            isCheckingProfile = true;

            // Only Reset UI to Loading State if App is NOT Ready (Initial Load)
            if (!isAppReady) {
                telaLogin.classList.add('hidden');
                telaPendente.classList.add('hidden');
                const card = document.getElementById('loading-card-content');
                if (card) {
                    card.innerHTML = `
                        <h2 style="margin-top: 0; font-size: 1.5rem; font-weight: 600;">Carregando...</h2>
                        <p style="color: #a0aec0;">Verificando credenciais.</p>
                        <p style="color: #4a5568; font-size: 0.75rem; margin-top: 1rem;">v5.2.1</p>
                    `;
                }
                telaLoading.classList.remove('hidden');
            }

            try {
                // Check Profile with Timeout - 15s
                const timeout = new Promise((_, reject) => setTimeout(() => reject(new Error('Tempo limite de conexão excedido. Verifique sua internet.')), 15000));
                const profilePromise = supabaseClient.from('profiles').select('*').eq('id', session.user.id).single();

                const { data: profile, error } = await Promise.race([profilePromise, timeout]);

                if (error) {
                    if (error.code !== 'PGRST116') {
                        throw error;
                    }
                }

                if (profile && profile.status === 'aprovado') {
                    // Store user role globally
                    window.userRole = profile.role;
                    window.userId = profile.id;

                    const fullName = profile.name || session.user.user_metadata.full_name || session.user.user_metadata.name || session.user.email;
                    window.userFullName = fullName;

                    // Update Welcome Message
                    const welcomeEl = document.getElementById('welcome-header');
                    if (welcomeEl) {
                        const firstName = (fullName || '').split(' ')[0];
                        welcomeEl.textContent = `Olá, ${firstName}!`;
                    }

                    if (!isAppReady) {
                        telaLoading.classList.add('hidden');
                        await carregarDadosDoSupabase(supabaseClient);
                        isAppReady = window.isDataLoaded === true;
                    }
                    // If App is Ready, we do nothing - keep dashboard active.
                } else {
                    // Profile not approved - Enforce Block
                    telaLoading.classList.add('hidden');
                    telaPendente.classList.remove('hidden');

                    // Update Pending Message based on specific status
                    const statusMsg = document.getElementById('pendente-status-msg');
                    if (statusMsg) {
                        if (profile && profile.status === 'bloqueado') {
                            statusMsg.textContent = "Acesso Bloqueado pelo Administrador";
                            statusMsg.style.color = "#e53e3e"; // Red
                        } else {
                            statusMsg.textContent = "Aguardando Liberação";
                            statusMsg.style.color = "#FF9933"; // Orange
                        }
                    }

                    // Hide dashboard content just in case
                    const contentWrapper = document.getElementById('content-wrapper');
                    if(contentWrapper) contentWrapper.classList.add('hidden');
                }
            } catch (err) {
                console.error("Error checking profile:", err);

                // If App is Ready (Silent Check), suppress error screen.
                if (isAppReady) {
                    console.warn("Background profile check failed. Keeping session active.");
                    // Optionally show a toast here in future.
                } else {
                    // Initial Load Failed - Show Error Screen
                    const card = document.getElementById('loading-card-content');
                    if (card) {
                        // Prevent XSS from unescaped error messages
                        const safeErrorMessage = (err.message || 'Não foi possível verificar suas credenciais.').replace(/</g, '&lt;').replace(/>/g, '&gt;');
                        card.innerHTML = `
                            <h2 style="margin-top: 0; font-size: 1.5rem; font-weight: 600; color: #fc8181;">Erro de Conexão</h2>
                            <p style="color: #a0aec0; margin-bottom: 1.5rem;">${safeErrorMessage}</p>
                            <button id="retry-connection-btn" class="gatekeeper-btn" style="background-color: #2d3748; border-color: #4a5568;">
                                Tentar Novamente
                            </button>
                            <p style="color: #4a5568; font-size: 0.75rem; margin-top: 1rem;">v5.2.1</p>
                        `;
                        // Re-bind retry button
                        const retryBtn = document.getElementById('retry-connection-btn');
                        if(retryBtn) {
                            retryBtn.addEventListener('click', () => {
                                isCheckingProfile = false; // Reset flag to allow retry
                                verifyUserProfile(session);
                            });
                        }
                    } else {
                        window.showToast('error', "Erro de conexão: " + err.message);
                        telaLoading.classList.add('hidden');
                        telaPendente.classList.remove('hidden');
                    }
                }
            } finally {
                isCheckingProfile = false;
            }
        }

        // Visibility Change Listener for Reconnection
        document.addEventListener('visibilitychange', async () => {
            if (document.visibilityState === 'visible') {
                const errorCard = document.getElementById('loading-card-content');
                // Check if we are showing the connection error screen
                if (errorCard && errorCard.innerHTML.includes('Erro de Conexão')) {
                    console.log('Tab became visible and error screen detected. Attempting seamless reconnection...');

                    const { data } = await supabaseClient.auth.getSession();
                    if (data && data.session) {
                        // Force retry without reload
                        isCheckingProfile = false; // Reset flag to allow auto-retry
                        verifyUserProfile(data.session);
                    } else {
                        // No session? Reload to login
                        window.location.reload();
                    }
                }
            }
        });

        // Auth State Listener
        supabaseClient.auth.onAuthStateChange((event, session) => {
            if (event === 'PASSWORD_RECOVERY') {
                isRecoveringPassword = true;
                const contentWrapper = document.getElementById('content-wrapper');
                const topNavbar = document.getElementById('top-navbar');

                if (contentWrapper) contentWrapper.classList.add('hidden');
                if (topNavbar) topNavbar.classList.add('hidden');
                if (telaLoading) telaLoading.classList.add('hidden');
                if (telaPendente) telaPendente.classList.add('hidden');
                if (telaLogin) telaLogin.classList.remove('hidden');

                const viewLogin = document.getElementById('view-login');
                const viewSignup = document.getElementById('view-signup');
                const viewForgot = document.getElementById('view-forgot');
                const viewReset = document.getElementById('view-reset');

                if (viewLogin) viewLogin.classList.add('hidden');
                if (viewSignup) viewSignup.classList.add('hidden');
                if (viewForgot) viewForgot.classList.add('hidden');
                if (viewReset) viewReset.classList.remove('hidden');

                return; // Stop further processing to avoid redirecting
            }

            if (session) {
                setTimeout(() => { void verifyUserProfile(session); }, 0);
            } else {
                const contentWrapper = document.getElementById('content-wrapper');
                const topNavbar = document.getElementById('top-navbar');
                
                if (contentWrapper) contentWrapper.classList.add('hidden');
                if (topNavbar) topNavbar.classList.add('hidden');
                if (telaLogin) telaLogin.classList.remove('hidden');
            }
        });




        // Admin Modal Logic (Moved to app.js to handle access control)
        const adminBtn = document.getElementById('open-admin-btn');
        if (adminBtn) {
            // Logic moved to app.js
        }

        // Save Goals Logic
        const saveBtn = document.getElementById('save-goals-btn');
        const clearBtn = document.getElementById('clear-goals-btn');

        if (saveBtn) {
            saveBtn.addEventListener('click', async () => {
                if (window.userRole !== 'adm') {
                    window.showToast('warning', 'Apenas usuários com permissão "adm" podem salvar metas.');
                    return;
                }

                const statusText = document.getElementById('save-goals-btn');
                const originalText = statusText.innerHTML;
                statusText.disabled = true;
                statusText.innerHTML = 'Salvando...';

                try {
                    const { data: { session } } = await supabaseClient.auth.getSession();
                    if (!session) {
                        throw new Error('Usuário não autenticado.');
                    }
                    await saveGoalsToSupabase(session.access_token);
                } catch (error) {
                    console.error(error);
                    window.showToast('error', 'Erro ao salvar metas: ' + error.message);
                } finally {
                    statusText.disabled = false;
                    statusText.innerHTML = originalText;
                }
            });
        }

        if (clearBtn) {
            clearBtn.addEventListener('click', async () => {
                if (window.userRole !== 'adm') {
                    window.showToast('warning', 'Apenas usuários com permissão "adm" podem apagar metas.');
                    return;
                }

                try {
                    const { data: { session } } = await supabaseClient.auth.getSession();
                    if (!session) {
                        throw new Error('Usuário não autenticado.');
                    }
                    await clearGoalsFromSupabase(session.access_token);
                } catch (error) {
                    console.error(error);
                    window.showToast('error', 'Erro ao limpar metas: ' + error.message);
                }
            });
        }

        async function saveGoalsToSupabase(authToken) {
            // Collect Goals Data from Global Window Scope (Populated by app.js)
            const globalClientGoals = window.globalClientGoals;
            const goalsTargets = window.goalsTargets;

            if (typeof globalClientGoals === 'undefined' || !globalClientGoals) {
                throw new Error('Dados de metas não disponíveis (globalClientGoals undefined).');
            }

            const monthKey = new Date().toISOString().slice(0, 7); // YYYY-MM

            // Convert Map to JSON-friendly format
            const goalsObj = {};
            globalClientGoals.forEach((val, key) => {
                goalsObj[key] = Object.fromEntries(val);
            });

            // Convert goalsSellerTargets to Object
            let sellerTargetsObj = {};
            // Try accessing directly or via window
            const targetsMap = (typeof goalsSellerTargets !== 'undefined') ? goalsSellerTargets : (window.goalsSellerTargets || new Map());

            targetsMap.forEach((val, key) => {
                sellerTargetsObj[key] = val;
            });

            const payload = {
                month_key: monthKey,
                supplier: 'ALL', // Global snapshot
                brand: 'GENERAL', // Fix for Unique Constraint
                goals_data: {
                    clients: goalsObj,
                    targets: goalsTargets,
                    seller_targets: sellerTargetsObj
                },
                updated_at: new Date().toISOString()
            };

            // Use FETCH directly to allow service_role key without "Forbidden" error in browser
            const response = await fetch(`${SUPABASE_URL}/rest/v1/goals_distribution?on_conflict=month_key,supplier,brand`, {
                method: 'POST',
                headers: {
                    'apikey': SUPABASE_ANON_KEY,
                    'Authorization': `Bearer ${authToken}`,
                    'Content-Type': 'application/json',
                    'Prefer': 'resolution=merge-duplicates' // upsert behavior
                },
                body: JSON.stringify(payload)
            });

            if (!response.ok) {
                const errorText = await response.text();
                throw new Error(`Erro Supabase (${response.status}): ${errorText}`);
            }

            window.showToast('success', 'Metas salvas com sucesso!');
        }

        async function clearGoalsFromSupabase(authToken) {
            const btn = document.getElementById('clear-goals-btn');
            const originalText = btn.innerHTML;
            btn.innerHTML = 'Limpando...';
            btn.disabled = true;

            const monthKey = new Date().toISOString().slice(0, 7);

            try {
                // DELETE via REST
                const response = await fetch(`${SUPABASE_URL}/rest/v1/goals_distribution?month_key=eq.${monthKey}&supplier=eq.ALL&brand=eq.GENERAL`, {
                    method: 'DELETE',
                    headers: {
                        'apikey': SUPABASE_ANON_KEY,
                        'Authorization': `Bearer ${authToken}`,
                        'Content-Type': 'application/json'
                    }
                });

                if (!response.ok) {
                    const errorText = await response.text();
                    throw new Error(`Erro ao limpar metas (${response.status}): ${errorText}`);
                }

                // Limpar estado local
                if(typeof globalClientGoals !== 'undefined') globalClientGoals.clear();
                if(typeof goalsTargets !== 'undefined') {
                    for(let k in goalsTargets) goalsTargets[k] = { fat: 0, vol: 0 };
                }

                // Atualizar UI Input fields
                const elFat = document.getElementById('goal-global-fat');
                const elVol = document.getElementById('goal-global-vol');
                const elMix = document.getElementById('goal-global-mix');
                const elMixSalty = document.getElementById('goal-global-mix-salty');
                const elMixFoods = document.getElementById('goal-global-mix-foods');

                if(elFat) elFat.value = '0,00';
                if(elVol) elVol.value = '0,000';
                if(elMix) elMix.value = '0';
                if(elMixSalty) elMixSalty.value = '0';
                if(elMixFoods) elMixFoods.value = '0';

                // Re-calcular métricas e atualizar tabela (que usará os defaults ou zero)
                // Precisamos chamar updateGoals(), mas ele está dentro do scopo do module script principal
                // ou acessível via window se exposto.
                // VERIFICAÇÃO: updateGoals está definido dentro do scopo 'DOMContentLoaded'.
                // Precisamos expor ou disparar um evento.
                // Vou disparar um evento customizado 'goalsCleared' e ouvir no scopo principal.
                document.dispatchEvent(new CustomEvent('goalsCleared'));

                window.showToast('success', 'Metas limpas com sucesso!');
            } catch (err) {
                console.error('Erro ao limpar metas:', err);
                window.showToast('error', 'Erro ao limpar metas: ' + err.message);
            } finally {
                btn.innerHTML = originalText;
                btn.disabled = false;
            }
        }

        // Attach listener for Clear Button - This needs to be inside the DOMContentLoaded where authentication happens or keys are available
        // But `clearGoalsFromSupabase` needs access to URL/KEY.
        // Wait, `saveGoalsToSupabase` uses `SUPABASE_URL` which is defined in the script scope above.
        // I will hook the button click in the authentication handler block (where save-goals-btn is handled).
    });
