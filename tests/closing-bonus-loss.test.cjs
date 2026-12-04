const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs');
const vm = require('node:vm');

test('consolidated workbook separates types 5 and 11 and preserves sales totals', async () => {
    const js = fs.readFileSync('js/app/app.js', 'utf8');
    const start = js.indexOf('function isSaltyLoss(sale)');
    const finish = js.indexOf('// Invalidate export snapshots', start);
    const mk = (type, amount, revenue = 0, supplier = '707') => ({
        TIPOVENDA: type, VLBONIFIC: amount, VLVENDA: revenue,
        CODFOR: supplier, CODCLI: '3297', FILIAL: '05',
        DTPED: '2026-11-10', TOTPESOLIQ: type === '1' ? 12 : 99,
    });
    let book;
    const env = {
        window: {userRole: 'ADM', prompt: () => '2026-11',
            showToast: (_, message) => assert.fail(message),
            SUPPLIER_CODES: {ALL_GOALS: ['707'], ELMA:['707'], FOODS:['1119'], VIRTUAL_LIST:['1119']}},
        loadMetaRealizadoMonthGoals: async () => {}, loadMetaRealizadoSalesMonths: async () => new Set(['2026-11']),
        lastSaleDate: new Date('2026-12-01'), metaRealizadoGoalCache: new Map(),
        metaRealizadoCurrentMonths: new Set(), allSalesData: [],
        allHistoryData: [mk('1', 0, 120), mk('5', 12), mk('11', 21), mk('5', 300, 0, '1119'), mk('11', 30, 0, '1119')],
        normalizeKey: String, normalizeCity: String,
        getMetaRealizadoSupplierColumns: () => [],
        allClientsData: ['541','544','546'].map(code => ({codigo_cliente: code, rca1:'53', filial:'05'})),
        optimizedData: {clientHierarchyMap: new Map(['541','544','546'].map(code =>
            [code, {promotor: {code,name:code}, cocoord:{code:'C',name:'C'}}]))},
        getMetaRealizadoSaleSupplierKey: row => row.CODFOR, metaRealizadoMonthKey: () => '2026-11',
        embeddedData: {}, exportToExcel: x => { book = x; }, console,
    };
    const execute = vm.runInNewContext(js.slice(start, finish) + '\nexportDashboardConsolidated', env);
    await execute({});
    for (const [sheet,count] of [['Por filial',1],['Por co-coordenador',1],['Por promotor',3],['Detalhe por PDV',3]]) {
        const rows = book[sheet].filter(x => x.Segmento === 'Geral PepsiCo');
        assert.equal(rows.length,count);
        for (const r of rows) {
            assert.equal(r['Faturamento realizado (R$)'],120/count);
            assert.equal(r['Peso vendido (kg)'],12/count);
            assert.equal(r['Bonificação (R$)'],51/count);
            assert.equal(r['Perda (R$)'],12/count);
        }
    }
});
