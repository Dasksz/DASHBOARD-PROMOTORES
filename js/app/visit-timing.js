// Shared elapsed-time rules for the promoter controls and the visit feed.
(function (root) {
    'use strict';
    const key = 'pausa_atendimento_v1';
    const time = value => typeof value === 'number' || value instanceof Date ? Number(value) : Date.parse(value ?? '');
    const pause = visit => visit?.respostas?.[key] || null;
    const phase = visit => !visit || visit.checkout_at ? 'closed'
        : pause(visit)?.retomado_em ? 'resumed'
        : pause(visit)?.pausado_em ? 'paused' : 'active';
    function activeMilliseconds(visit, now = Date.now()) {
        const start = time(visit?.data_visita || visit?.created_at);
        const end = time(visit?.checkout_at || now);
        if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) return null;
        const from = time(pause(visit)?.pausado_em);
        const until = time(pause(visit)?.retomado_em || end);
        const pauseMs = Number.isFinite(from) && Number.isFinite(until)
            ? Math.max(0, Math.min(end, until) - Math.max(start, from)) : 0;
        return end - start - pauseMs;
    }
    function formatClock(milliseconds) {
        if (milliseconds === null) return '—';
        const total = Math.floor(milliseconds / 1000);
        return [Math.floor(total / 3600), Math.floor(total / 60) % 60, total % 60]
            .map(part => String(part).padStart(2, '0')).join(':');
    }
    const api = Object.freeze({ key, phase, activeMilliseconds, formatClock });
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
    if (root) root.PrimeVisitTiming = api;
})(typeof window === 'undefined' ? null : window);
