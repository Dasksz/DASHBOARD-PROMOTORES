import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const src = readFileSync(new URL('../js/app/app.js', import.meta.url), 'utf8');
const start = src.indexOf('        function getGoalRateioProductDescription(');
const end = src.indexOf('        function cacheGoalsWorkbookFormulas(', start);
const normalize = (value) => String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toUpperCase();

const salty = ['707', '708', '752'];
const toddynho = '1119_TODDYNHO';
const toddy = '1119_TODDY';
const quaker = '1119_QUAKER_KEROCOCO';
const virtual = [toddynho, toddy, quaker];

function setup(rows, products, clientIds = ['10', '20', '30']) {
    const clients = clientIds.map(codigo_cliente => ({ codigo_cliente }));
    const clientGoals = new Map();
    const byClient = new Map(clientIds.map(id => [id, []]));
    rows.forEach((r, i) => byClient.get(r.CODCLI).push(i));
    const ctx = {
        maps: { produtos: new Map(products.map(([k, descricao]) => [k, { descricao }])) },
        normalize,
        normalizeKey: String,
        window: {
            normalizeKey: String,
            SUPPLIER_CODES: {
                ELMA: salty, FOODS: ['1119'], VIRTUAL_LIST: virtual,
                VIRTUAL: { TODDYNHO: toddynho, TODDY: toddy, QUAKER_KEROCOCO: quaker },
            },
        },
        optimizedData: {
            rcaCodeByName: new Map([['Vendedor', '9']]),
            clientsByRca: new Map([['9', clients]]),
            indices: { history: { byClient } },
            historyById: new Map(rows.map((r, i) => [i, r])),
        },
        allClientsData: clients,
        globalClientGoals: clientGoals,
        console: { log() {}, warn() {} },
    };
    assert.ok(start >= 0 && end > start, 'rateio source must exist');
    const run = runInNewContext(src.slice(start, end) + '\ndistributeSellerGoal;', ctx);
    return { run, get: (id, key, field) => clientGoals.get(id)?.get(key)?.[field] };
}

const row = (client, supplier, product, revenue, weight, legacyDesc) => ({
    CODCLI: client, CODFOR: supplier, PRODUTO: product, VLVENDA: revenue, TOTPESOLIQ: weight,
    ...(legacyDesc ? { DESCRICAO: legacyDesc } : {}),
});

test('importing Foods goals classifies historical rows by SKU and preserves the seller totals', () => {
    const { run, get } = setup([
        row('10', '1119', '101', 90, 12), row('20', '1119', '101', 30, 4),
        row('10', '1119', '102', 30, 6), row('20', '1119', '103', 20, 8),
        row('10', '1119', '103', -500, -500),
        row('30', '1119', '104', 1000, 1000),
        row('10', '707', '105', 60, 60), row('20', '707', '105', 20, 20),
    ], [['101','Toddynho'],['102','Toddy'],['103','KeroCoco'],['104','Não classificado']]);
    run('Vendedor', toddynho, 400, 'fat');
    run('Vendedor', toddy, 70, 'fat');
    run('Vendedor', quaker, 50, 'fat');
    run('Vendedor', 'tonelada_foods', 60, 'vol');
    run('Vendedor', '707', 200, 'fat');
    assert.deepEqual(['10','20','30'].map(id => get(id, toddynho, 'fat')), [300,100,0]);
    assert.deepEqual(['10','20','30'].map(id => get(id, toddy, 'fat')), [70,0,0]);
    assert.deepEqual(['10','20','30'].map(id => get(id, quaker, 'fat')), [0,50,0]);
    assert.deepEqual([get('10',toddynho,'vol'),get('20',toddynho,'vol'),get('10',toddy,'vol'),get('20',quaker,'vol')], [24,8,12,16]);
    assert.deepEqual(['10','20','30'].map(id => get(id, '707', 'fat')), [150,50,0]);
});

test('only a vendor without positive history uses equal distribution, and old inline descriptions remain supported', () => {
    const { run, get } = setup([row('20', '1119', 'unknown', 10, 1, 'Quaker aveia')], []);
    run('Vendedor', quaker, 90, 'fat');
    run('Vendedor', toddy, 90, 'fat');
    assert.deepEqual(['10','20','30'].map(id => get(id, quaker, 'fat')), [0,90,0]);
    assert.deepEqual(['10','20','30'].map(id => get(id, toddy, 'fat')), [30,30,30]);
});

test('manual rateio and its history use the same catalog lookup', () => {
    for (const [startName,endName] of [
        ['calculateDistributedGoals', 'isItaoGoalReplica'],
        ['distributeGoals', 'exportGoalsGvPDF'],
        ['updateGoalsView', 'getGoalsSvFilteredData'],
    ]) {
        const part = src.slice(src.indexOf('function ' + startName + '('), src.indexOf('function ' + endName + '('));
        assert.match(part,/getGoalRateioProductDescription\(sale\)/);
    }
});
