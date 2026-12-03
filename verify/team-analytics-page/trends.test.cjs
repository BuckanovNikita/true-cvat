// Trends and comparison: four charts over the last twelve weeks or months, one line for the scope or one
// per compared annotator or project, from the `trends` response the service sends.
const assert = require('node:assert/strict');
const test = require('node:test');
const {
    React, act, dependency, loadPage, mount, render, suppliedService, text,
} = require('./helper.cjs');

const HOUR = 3600000;
const WEEKS = ['2026-08-24', '2026-08-31', '2026-09-07', '2026-09-14', '2026-09-21', '2026-09-28', '2026-10-05',
    '2026-10-12', '2026-10-19', '2026-10-26', '2026-11-02', '2026-11-09'];
// the slate of the scope line, then four hues apart from the operation colours
const COLORS = ['#2b3645', '#be296a', '#62359c', '#7d3f17', '#af75a9'];

function point(index, overrides = {}) {
    return {
        working_time_ms: (index + 1) * HOUR,
        legacy: false,
        boxes: 10 * (index + 1),
        timed_boxes: 10 * (index + 1),
        box_time_ms: 10 * (index + 1) * 4000,
        average_ms: 4000,
        hotkey_recorded: true,
        hotkey_actions: 3,
        mouse_actions: 1,
        hotkey_share: 0.75,
        ...overrides,
    };
}

function line(id, userName, change = () => ({})) {
    return { id, user_name: userName, points: WEEKS.map((_, index) => point(index, change(index))) };
}

function trends(overrides = {}) {
    return {
        step: 'week',
        tz: 'UTC',
        shapes: 'bounding_boxes',
        compare: 'annotators',
        buckets: WEEKS.map((start) => ({ start, processed: true })),
        lines: [line(null, null)],
        candidates: [
            { id: 11, user_name: 'alice', working_time_ms: 9 * HOUR },
            { id: 12, user_name: 'bob', working_time_ms: 8 * HOUR },
            { id: 13, user_name: 'carol', working_time_ms: 7 * HOUR },
            { id: 14, user_name: 'dave', working_time_ms: 6 * HOUR },
            { id: 15, user_name: 'erin', working_time_ms: 5 * HOUR },
            { id: 16, user_name: 'frank', working_time_ms: 4 * HOUR },
            { id: 17, user_name: 'grace', working_time_ms: 3 * HOUR },
        ],
        ...overrides,
    };
}

const Card = loadPage('cards/trends-card.tsx').default;

function card(props = {}) {
    return render(Card, {
        trends: trends(),
        step: 'week',
        kind: 'annotators',
        compared: [],
        query: '',
        scopeLabel: 'Все аннотаторы · Все проекты',
        ...props,
    });
}

function charts(html) {
    return [...html.matchAll(/<figure[^>]*cvat-team-analytics-trend-chart[^>]*>(.*?)<\/figure>/g)].map((m) => m[1]);
}

function legend(chart) {
    return [...chart.matchAll(/<li[^>]*cvat-team-analytics-trend-legend-item[^>]*>(.*?)<\/li>/g)].map((m) => text(m[1]));
}

function valueRows(chart) {
    return [...chart.matchAll(/<tr>(.*?)<\/tr>/g)].map((m) => [...m[1].matchAll(/<t[hd][^>]*>(.*?)<\/t[hd]>/g)]
        .map((cell) => text(cell[1])));
}

test('four charts: working time, boxes created, average time per box and hotkey share', () => {
    const html = card();
    const shown = text(html);
    assert.match(shown, /Динамика Последние 12 недель, независимо от выбранного выше периода/);
    const titles = charts(html).map((chart) => text(chart.match(/cvat-team-analytics-trend-title[^>]*>(.*?)</)[1]));
    assert.deepEqual(titles, ['Рабочее время', 'Создано боксов', 'Среднее время на бокс', 'Доля горячих клавиш']);
});

test('with nothing compared each chart has one line for the scope, named in its legend', () => {
    for (const chart of charts(card())) {
        assert.equal([...chart.matchAll(/cvat-team-analytics-trend-line/g)].length, 1);
        assert.match(legend(chart)[0], /^Все аннотаторы · Все проекты /);
    }
    const [work, boxes, average, share] = charts(card()).map((chart) => legend(chart)[0]);
    // the legend gives the latest value, so no colour is needed to read it
    assert.match(work, /12,0 ч$/);
    assert.match(boxes, /120$/);
    assert.match(average, /4,0 с$/);
    assert.match(share, /75%$/);
});

test('every value can be read as text: a table per chart and a title on every point', () => {
    const [work] = charts(card());
    const rows = valueRows(work);
    assert.deepEqual(rows[0], ['Неделя', 'Все аннотаторы · Все проекты']);
    assert.deepEqual(rows[1], ['Неделя с 24 авг.', '1,0 ч']);
    assert.deepEqual(rows[12], ['Неделя с 9 нояб.', '12,0 ч']);
    assert.match(work.replace(/\u00a0/g, ' '), /title="Все аннотаторы · Все проекты · неделя с 9 нояб\.: 12,0 ч"/);
});

test('each chart has one vertical scale of its own measure', () => {
    for (const chart of charts(card())) {
        assert.equal([...chart.matchAll(/cvat-team-analytics-trend-scale"/g)].length, 1);
    }
    const scales = charts(card()).map((chart) => text(chart.match(/cvat-team-analytics-trend-scale"[^>]*>(.*?)<\/div>/)[1]));
    assert.deepEqual(scales, ['20 ч 10 ч 0 ч', '200 100 0', '5 с 2,5 с 0 с', '100% 50% 0%']);
});

test('all shapes name objects instead of boxes', () => {
    const titles = charts(card({ trends: trends({ shapes: 'all' }) }))
        .map((chart) => text(chart.match(/cvat-team-analytics-trend-title[^>]*>(.*?)</)[1]));
    assert.deepEqual(titles.slice(1, 3), ['Создано объектов', 'Среднее время на объект']);
});

test('months are labelled by month', () => {
    const months = ['2025-12-01', '2026-01-01', '2026-02-01', '2026-03-01', '2026-04-01', '2026-05-01', '2026-06-01',
        '2026-07-01', '2026-08-01', '2026-09-01', '2026-10-01', '2026-11-01'];
    const html = card({ step: 'month', trends: trends({ step: 'month', buckets: months.map((start) => ({ start, processed: true })) }) });
    assert.match(text(html), /Последние 12 месяцев/);
    const rows = valueRows(charts(html)[0]);
    assert.deepEqual(rows[0][0], 'Месяц');
    assert.deepEqual(rows[1][0], 'Декабрь 2025');
    assert.deepEqual(rows[12][0], 'Ноябрь 2026');
});

test('weeks before the new logging show hotkey share as not recorded', () => {
    const old = (index) => (index < 4 ? {
        legacy: true, hotkey_recorded: false, hotkey_share: null, boxes: null, timed_boxes: null, box_time_ms: null,
        average_ms: null,
    } : {});
    const html = card({ trends: trends({ lines: [line(null, null, old)] }) });
    const [work, boxes, , share] = charts(html);
    assert.deepEqual(valueRows(share)[1], ['Неделя с 24 авг.', 'Не записано']);
    assert.deepEqual(valueRows(share)[5], ['Неделя с 21 сент.', '75%']);
    assert.match(text(share), /До нового учёта действий не записывалось/);
    assert.match(text(share), /До нового учёта действий не записывалось: 4 из 12 недель/);
    // boxes of old weeks cannot be told apart either; working time is complete
    assert.deepEqual(valueRows(boxes)[1], ['Неделя с 24 авг.', 'Не записано']);
    assert.deepEqual(valueRows(work)[1], ['Неделя с 24 авг.', '1,0 ч']);
    // the line is broken where nothing was recorded, never drawn at zero
    assert.doesNotMatch(share, /title="[^"]*неделя с 24 авг\./);
});

test('a chart with nothing recorded at all says so instead of drawing', () => {
    const none = () => ({ legacy: true, hotkey_recorded: false, hotkey_share: null });
    const [, , , share] = charts(card({ trends: trends({ lines: [line(null, null, none)] }) }));
    assert.doesNotMatch(share, /cvat-team-analytics-trend-line/);
    assert.match(text(share), /До нового учёта действий не записывалось/);
});

// A point of a week not wholly processed, as the service sends it: the flags, and every value null.
const NO_FIGURES = {
    working_time_ms: null, boxes: null, timed_boxes: null, box_time_ms: null, average_ms: null,
    hotkey_actions: null, mouse_actions: null, hotkey_share: null,
};

test('weeks not processed yet are withheld', () => {
    const buckets = WEEKS.map((start, index) => ({ start, processed: index >= 9 }));
    const lines = [line(null, null, (index) => (index >= 9 ? {} : NO_FIGURES))];
    const html = card({ trends: trends({ buckets, lines }) });
    const [work, boxes, average, share] = charts(html);
    for (const chart of [boxes, average, share]) {
        assert.deepEqual(valueRows(chart)[1][1], 'Ещё не обработано');
    }
    assert.doesNotMatch(html, /NaN/);
    assert.match(text(share), /Ещё не обработано: 9 из 12 недель/);
    assert.deepEqual(valueRows(work)[1], ['Неделя с 24 авг.', 'Ещё не обработано']);
    assert.deepEqual(valueRows(work)[10], ['Неделя с 26 окт.', '10,0 ч']);
    assert.doesNotMatch(work, /неделя с 24 авг\.:/);
});

test('compared annotators are one line each, named in the legend, coloured by their slot', () => {
    const html = card({
        trends: trends({ lines: [line(12, 'bob'), line(11, 'alice')] }),
        compared: [{ id: 12, slot: 3 }, { id: 11, slot: 0 }],
    });
    assert.match(text(html), /Сравнение/);
    for (const chart of charts(html)) {
        assert.equal([...chart.matchAll(/cvat-team-analytics-trend-line/g)].length, 2);
        assert.deepEqual(legend(chart).map((item) => item.split(' ')[0]), ['bob', 'alice']);
        assert.match(chart, new RegExp(`stroke="${COLORS[3]}"`));
        assert.match(chart, new RegExp(`stroke="${COLORS[0]}"`));
    }
    const chips = [...html.matchAll(/<button[^>]*title="Убрать из сравнения: ([^"]*)"/g)].map((m) => m[1]);
    assert.deepEqual(chips, ['bob', 'alice']);
});

test('a line stands for a person or a project, so no line takes an operation colour', () => {
    const { LINE_COLORS, MAX_COMPARED } = loadPage('trends.ts');
    const { OPERATION_LOOKS } = loadPage('operations.ts');
    assert.equal(LINE_COLORS.length, MAX_COMPARED, 'a colour for every compared slot');
    assert.equal(new Set(LINE_COLORS.map((color) => color.toLowerCase())).size, LINE_COLORS.length);
    const operations = Object.values(OPERATION_LOOKS).map((look) => look.color.toLowerCase());
    assert.deepEqual(LINE_COLORS.filter((color) => operations.includes(color.toLowerCase())), []);
});

// WCAG 2 relative luminance and contrast ratio
function luminance(hex) {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
        .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(one, two) {
    const [light, dark] = [luminance(one), luminance(two)].sort((a, b) => b - a);
    return (light + 0.05) / (dark + 0.05);
}

test('every line colour has at least 3:1 contrast on the white card', () => {
    const { LINE_COLORS } = loadPage('trends.ts');
    assert.equal(Math.round(contrast('#ffffff', '#000000')), 21, 'the formula');
    for (const color of LINE_COLORS) {
        assert.ok(contrast(color, '#ffffff') >= 3, `${color}: ${contrast(color, '#ffffff').toFixed(2)}:1`);
    }
});

function sectionOf(html) {
    const root = document.createElement('div');
    root.innerHTML = html;
    return root.querySelector('section');
}

test('the section says which twelve steps it shows: weeks, or months for the month step', () => {
    const weeks = sectionOf(card());
    assert.equal(weeks.id, 'cvat-team-analytics-section-trends');
    assert.equal(weeks.querySelector('.cvat-team-analytics-section-description').textContent,
        'Последние 12 недель, независимо от выбранного выше периода');
    const months = sectionOf(card({ step: 'month', trends: trends({ step: 'month' }) }));
    assert.equal(months.querySelector('.cvat-team-analytics-section-description').textContent,
        'Последние 12 месяцев, независимо от выбранного выше периода');
});

test('while new trends load the section is dimmed and busy', () => {
    const idle = sectionOf(card());
    assert.equal(idle.classList.contains('cvat-team-analytics-pending'), false);
    assert.equal(idle.getAttribute('aria-busy'), 'false');
    const busy = sectionOf(card({ pending: true }));
    assert.equal(busy.classList.contains('cvat-team-analytics-trends'), true);
    assert.equal(busy.classList.contains('cvat-team-analytics-pending'), true);
    assert.equal(busy.getAttribute('aria-busy'), 'true');
});

test('compared projects are named as CVAT names them', () => {
    const html = card({
        kind: 'projects',
        trends: trends({ compare: 'projects', lines: [line(5, null), line(0, null)], candidates: [] }),
        compared: [{ id: 5, slot: 0 }, { id: 0, slot: 1 }],
        projectNames: { 5: 'Street scenes' },
    });
    assert.deepEqual(legend(charts(html)[0]).map((item) => item.replace(/ [\d,]+ ч$/, '')), ['Street scenes', 'Без проекта']);
});

test('people to compare are offered by typing, four at a time', () => {
    const offered = (html) => [...html.matchAll(/<button[^>]*cvat-team-analytics-compare-offer[^>]*>(.*?)<\/button>/g)]
        .map((m) => text(m[1]));
    let html = card();
    assert.match(html, /<input[^>]*type="search"[^>]*aria-label="Найти аннотатора"/);
    assert.deepEqual(offered(html), ['+ alice', '+ bob', '+ carol', '+ dave']);
    assert.match(text(html), /Ещё совпадений: 3\. Введите текст, чтобы сузить список\./);
    html = card({ query: 'RA' });
    assert.deepEqual(offered(html), ['+ frank', '+ grace']);
    html = card({ query: 'zed' });
    assert.match(text(html), /Ничего не найдено/);
    assert.match(card({ kind: 'projects' }), /aria-label="Найти проект"/);
});

test('at five compared, further choices are disabled with a hint', () => {
    const compared = [11, 12, 13, 14, 15].map((id, slot) => ({ id, slot }));
    const html = card({
        compared,
        trends: trends({ lines: compared.map(({ id }) => line(id, `user${id}`)) }),
    });
    assert.match(html, /<input[^>]*type="search"[^>]*disabled=""/);
    const offers = [...html.matchAll(/<button([^>]*cvat-team-analytics-compare-offer[^>]*)>/g)].map((m) => m[1]);
    assert.ok(offers.length > 0);
    for (const attributes of offers) {
        assert.match(attributes, /disabled=""/);
        assert.match(attributes, /title="Чтобы добавить аннотатора, уберите одного из выбранных"/);
    }
    assert.match(text(html), /Одновременно — не более 5\. Чтобы добавить аннотатора, уберите одного из выбранных\./);
});

test('a trends response that cannot be read says so', () => {
    assert.match(text(card({ trends: null, failed: true })), /Не удалось загрузить динамику/);
    // a failed update keeps the previous charts, dimmed, and says so
    const html = card({ failed: true, pending: true });
    assert.match(text(html), /Не удалось обновить динамику; на графиках данные для прежнего выбора\./);
    assert.match(html, /cvat-team-analytics-trends cvat-team-analytics-pending/);
});

// --- the section: loading, comparing and the page around it -----------------------------------------------

function trendsAnswer(url) {
    const query = new URL(url, 'http://localhost').searchParams;
    const ids = (query.get('ids') || '').split(',').filter(Boolean).map(Number);
    const step = query.get('step') || 'week';
    const lines = ids.length ? ids.map((id) => line(id, `user${id}`)) : [line(null, null)];
    return { body: trends({ step, compare: query.get('compare'), lines }) };
}

function section(request, props = {}) {
    const Section = loadPage('trends-section.tsx', {
        './service': { ...loadPage('service.ts'), requestService: request },
        './project-names': { lookupProjectNames: async () => ({}) },
    }).default;
    return React.createElement(Section, {
        organization: 'team-org', timeZone: 'UTC', project: null, annotator: null, shapes: 'bounding_boxes',
        scopeLabel: 'Все аннотаторы · Все проекты', ...props,
    });
}

async function click(element) {
    await act(async () => { element.click(); });
}

function swatches(container) {
    return Object.fromEntries([...container.querySelectorAll('button[title^="Убрать из сравнения: "]')].map((button) => [
        button.title.slice('Убрать из сравнения: '.length),
        button.querySelector('.cvat-team-analytics-compare-swatch').style.background,
    ]));
}

function offer(container, name) {
    return [...container.querySelectorAll('.cvat-team-analytics-compare-offer')].find((b) => b.textContent === `+ ${name}`);
}

const rgb = (hex) => `rgb(${[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(', ')})`;

test('a compared line keeps its colour while others are added and removed', async () => {
    const { request, requests } = suppliedService(trendsAnswer);
    const page = await mount(section(request));
    try {
        await page.settle();
        for (const name of ['alice', 'bob', 'carol']) {
            // eslint-disable-next-line no-await-in-loop
            await click(offer(page.container, name));
            // eslint-disable-next-line no-await-in-loop
            await page.settle();
        }
        assert.deepEqual(swatches(page.container), { alice: rgb(COLORS[0]), bob: rgb(COLORS[1]), carol: rgb(COLORS[2]) });
        await click(page.container.querySelector('button[title="Убрать из сравнения: alice"]'));
        await page.settle();
        await click(offer(page.container, 'dave'));
        await page.settle();
        // bob and carol keep theirs; dave takes the colour alice left
        assert.deepEqual(swatches(page.container), { bob: rgb(COLORS[1]), carol: rgb(COLORS[2]), dave: rgb(COLORS[0]) });
        const last = new URL(requests[requests.length - 1].url, 'http://localhost').searchParams;
        assert.equal(last.get('compare'), 'annotators');
        assert.equal(last.get('ids'), '12,13,14');
        // the chart lines carry the same colours
        const strokes = [...page.container.querySelector('.cvat-team-analytics-trend-chart').querySelectorAll('.cvat-team-analytics-trend-line')]
            .map((line) => line.getAttribute('stroke'));
        assert.deepEqual(strokes, [COLORS[1], COLORS[2], COLORS[0]]);
    } finally {
        await page.unmount();
    }
});

test('typing narrows the offer; switching to projects or months asks the service again', async () => {
    const { request, requests } = suppliedService(trendsAnswer);
    const page = await mount(section(request));
    try {
        await page.settle();
        const input = page.container.querySelector('input[type="search"]');
        await act(async () => {
            const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
            setter.call(input, 'gra');
            input.dispatchEvent(new window.Event('input', { bubbles: true }));
        });
        assert.deepEqual([...page.container.querySelectorAll('.cvat-team-analytics-compare-offer')].map((b) => b.textContent),
            ['+ grace']);
        await click([...page.container.querySelectorAll('[aria-label="Шаг динамики"] button')]
            .find((b) => b.textContent === 'Месяцы'));
        await page.settle();
        let last = new URL(requests[requests.length - 1].url, 'http://localhost').searchParams;
        assert.equal(last.get('step'), 'month');
        await click([...page.container.querySelectorAll('[aria-label="Сравнение"] button')]
            .find((b) => b.textContent === 'Проекты'));
        await page.settle();
        last = new URL(requests[requests.length - 1].url, 'http://localhost').searchParams;
        assert.equal(last.get('compare'), 'projects');
        assert.equal(page.container.querySelector('input[type="search"]').getAttribute('aria-label'), 'Найти проект');
    } finally {
        await page.unmount();
    }
});

test('trends follow the filters and the shape switch but not the period', async () => {
    const { createMemoryHistory } = dependency('history');
    const history = createMemoryHistory({ initialEntries: ['/team-analytics'] });
    const { request, requests } = suppliedService((url) => {
        if (url.includes('/trends?')) return trendsAnswer(url);
        if (url.includes('/status?')) return { body: {} };
        return { body: { by_annotator: { rows: [] } } };
    });
    const Page = loadPage('team-analytics-page.tsx', {
        'react-redux': { useSelector: (select) => select({ organizations: { current: { slug: 'team-org' } }, shortcuts: { keyMap: {}, normalizedKeyMap: {} } }) },
        'react-router': { useHistory: () => history },
        './service': { ...loadPage('service.ts'), requestService: request },
        './project-names': { lookupProjectNames: async () => ({}) },
    }).default;
    const trendRequests = () => requests.filter((r) => r.url.includes('/trends?'))
        .map((r) => new URL(r.url, 'http://localhost').searchParams);
    const page = await mount(React.createElement(Page));
    try {
        await page.settle();
        assert.equal(trendRequests().length, 1);
        assert.equal(trendRequests()[0].get('period'), null);
        await act(async () => { history.push('/team-analytics?period=year'); });
        await page.settle();
        assert.equal(trendRequests().length, 1, 'a period change does not ask for trends again');
        assert.ok(page.container.querySelector('.cvat-team-analytics-trends'));
        await act(async () => { history.push('/team-analytics?period=year&project=3&annotator=11&org=team-org&shapes=all'); });
        await page.settle();
        const last = trendRequests()[trendRequests().length - 1];
        assert.equal(last.get('project'), '3');
        assert.equal(last.get('annotator'), '11');
        assert.equal(last.get('shapes'), 'all');
        assert.equal(last.get('org'), null, 'cvat-core attaches the organization');
        // weeks follow the viewer's time zone
        assert.equal(last.get('tz'), Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC');
    } finally {
        await page.unmount();
    }
});

test('trends are asked for again as history is processed', async () => {
    const { request, requests } = suppliedService(trendsAnswer);
    let advance;
    const { type: Section, props } = section(request);
    function Holder() {
        const [progress, setProgress] = React.useState('false|2026-11-09T00:00:00+00:00');
        advance = setProgress;
        return React.createElement(Section, { ...props, historyProgress: progress });
    }
    const page = await mount(React.createElement(Holder));
    try {
        await page.settle();
        assert.equal(requests.length, 1);
        await act(async () => { advance('false|2026-11-02T00:00:00+00:00'); });
        await page.settle();
        assert.equal(requests.length, 2);
    } finally {
        await page.unmount();
    }
});
