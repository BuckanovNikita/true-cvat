// The overview's headed sections and the strip under the filter row that leads to them: which sections and
// which strip buttons the page shows for which figures, the people section's hint, the freshness stamp in the
// header, a strip button that brings its section into view and moves focus to it without touching the page
// address, and the shared card header.
const assert = require('node:assert/strict');
const test = require('node:test');
const {
    React, act, dependency, loadPage, mount, suppliedService,
} = require('./helper.cjs');

const { createMemoryHistory } = dependency('history');

const View = loadPage('team-analytics-view.tsx').default;
const { SECTIONS, sectionElementId } = loadPage('section.tsx');
const { CardHeader } = loadPage('card-header.tsx');
const HOUR = 3600000;
const MINUTE = 60000;

const PERIOD = {
    name: 'week', first_day: '2026-11-07', last_day: '2026-11-13', month: null, to_date: false, unit: 'day',
};

function opsRow(operation, objects, timeMs) {
    return {
        operation, objects, timed_objects: objects, time_ms: timeMs,
        average_ms: objects ? timeMs / objects : null, share: 0.2, hotkey_objects: 0, mouse_objects: objects,
    };
}

const OVERVIEW = {
    period: PERIOD,
    by_annotator: {
        rows: [
            { user_id: 11, user_name: 'alice', working_time_ms: 9 * HOUR },
            { user_id: 12, user_name: 'bob', working_time_ms: 8 * HOUR },
        ],
    },
    by_project: { rows: [{ project_id: 1, working_time_ms: 10 * HOUR }, { project_id: 7, working_time_ms: 7 * HOUR }] },
    headline: { annotators: 2, projects: 2 },
    filters: { project: null, annotator: null },
    sessions: { sessions: 42, average_ms: 38 * MINUTE, total_ms: 42 * 38 * MINUTE, by_annotator: [] },
    time_series: {
        unit: 'day',
        buckets: ['07', '08', '09', '10', '11', '12', '13'].map((day, index) => ({
            start: `2026-11-${day}`, working_time_ms: index * HOUR,
        })),
    },
    operations: {
        legacy: false,
        shapes: 'bounding_boxes',
        working_time_ms: 17 * HOUR,
        active_time_ms: 17 * HOUR,
        rows: [opsRow('creation', 100, 400000), opsRow('alignment', 10, 50000), opsRow('class_change', 2, 4000),
            opsRow('deletion', 3, 3000), opsRow('other', 0, 17 * HOUR - 457000)],
    },
    creation_methods: {
        shapes: 'bounding_boxes',
        rows: [
            { method: 'drawn', objects: 90, timed_objects: 90, time_ms: 360000, average_ms: 4000, share: 0.9 },
            { method: 'pasted', objects: 10, timed_objects: 10, time_ms: 40000, average_ms: 4000, share: 0.1 },
            { method: 'propagated', objects: 0, timed_objects: 0, time_ms: 0, average_ms: null, share: 0 },
        ],
        total: {
            objects: 100, timed_objects: 100, time_ms: 400000, average_ms: 4000,
        },
    },
    input: {
        hotkey_actions: 300,
        mouse_actions: 100,
        canvas_clicks: 50,
        hotkey_share: 0.75,
        top_hotkeys: [{ action: 'NEXT_FRAME', actions: 200 }],
        rest: { count: 0, actions: 0 },
    },
    processed: true,
};

const WEEK = {
    period: 'week', month: null, project: null, annotator: null, shapes: 'bounding_boxes',
};

const ALL_TITLES = ['Итоги периода', 'На что уходит время', 'Кто и где работал', 'Клавиатура и мышь', 'Динамика',
    'Подробности'];

function props(overview = OVERVIEW, extra = {}) {
    return {
        organization: 'team-org',
        state: { kind: 'ready', overview },
        address: WEEK,
        onAddressChange() {},
        renderTrends: () => React.createElement('div', { className: 'stand-in-trends' }),
        renderDetails: () => React.createElement('div', { className: 'stand-in-details' }),
        ...extra,
    };
}

// Mounts the view, hands `check` the page's parts, unmounts.
async function shown(viewProps, check) {
    const view = await mount(React.createElement(View, viewProps));
    try {
        const { container } = view;
        const strip = container.querySelector('nav.cvat-team-analytics-section-nav');
        const section = (id) => container.querySelector(`#cvat-team-analytics-section-${id}`);
        await check({
            container,
            strip,
            buttons: strip ? [...strip.querySelectorAll('button')].map((button) => button.textContent) : [],
            section,
            // whether section `id` holds a card with class `card`
            holds: (id, card) => !!section(id)?.querySelector(`.cvat-team-analytics-section-body .cvat-team-analytics-${card}`),
            description: (id) => section(id)?.querySelector('.cvat-team-analytics-section-description')?.textContent,
        });
    } finally {
        await view.unmount();
    }
}

test('a full overview shows its sections with their cards, and the strip names every section on the page', async () => {
    await shown(props(), ({
        strip, buttons, section, holds,
    }) => {
        assert.equal(strip.getAttribute('aria-label'), 'Разделы');
        assert.deepEqual(buttons, ALL_TITLES);

        const titles = ['summary', 'time', 'people'].map((id) => section(id)?.querySelector('h2')?.textContent);
        assert.deepEqual(titles, ['Итоги периода', 'На что уходит время', 'Кто и где работал']);
        // each section is named by its title, so that a screen reader lists it as a region
        for (const id of ['summary', 'time', 'people']) {
            const labelledBy = section(id).getAttribute('aria-labelledby');
            assert.equal(!!labelledBy, true, `${id} is labelled`);
            assert.equal(section(id).querySelector('h2').id, labelledBy, `${id} is labelled by its title`);
        }
        for (const card of ['annotators', 'sessions', 'objects-created', 'average-creation', 'time-chart']) {
            assert.equal(holds('summary', card), true, `${card} is in the summary`);
        }
        for (const card of ['split', 'operations', 'creation-methods']) {
            assert.equal(holds('time', card), true, `${card} is in the time section`);
        }
        for (const card of ['working-time-by-project', 'working-time-by-annotator']) {
            assert.equal(holds('people', card), true, `${card} is in the people section`);
        }
        assert.equal(holds('summary', 'split') || holds('people', 'time-chart'), false, 'no card is in two places');
        assert.equal(section('summary').querySelector('.cvat-team-analytics-section-description').textContent,
            'Сколько людей работало, сколько сделано и как рабочее время легло на дни');
    });
});

test('the sections follow the page order: summary, time, people', async () => {
    await shown(props(), ({ container }) => {
        const order = [...container.querySelectorAll('.cvat-team-analytics-cards > .cvat-team-analytics-section')]
            .map((element) => element.id.replace('cvat-team-analytics-section-', ''))
            .filter((id) => ['summary', 'time', 'people'].includes(id));
        assert.deepEqual(order, ['summary', 'time', 'people']);
    });
});

test('without projects the people section holds the annotators alone', async () => {
    await shown(props({ ...OVERVIEW, by_project: undefined }), ({ buttons, holds }) => {
        assert.deepEqual(buttons, ALL_TITLES);
        assert.equal(holds('people', 'working-time-by-project'), false);
        assert.equal(holds('people', 'working-time-by-annotator'), true);
    });
});

test('without keyboard figures, in a period that is not legacy, there is no keyboard section', async () => {
    await shown(props({ ...OVERVIEW, input: undefined }), ({ container, buttons }) => {
        assert.deepEqual(buttons, ['Итоги периода', 'На что уходит время', 'Кто и где работал', 'Динамика',
            'Подробности']);
        assert.equal(!!container.querySelector('.cvat-team-analytics-keyboard'), false);
    });
    // a legacy period has no keyboard figures but still shows the card, which says so
    const legacy = { ...OVERVIEW, input: undefined, operations: { ...OVERVIEW.operations, legacy: true, shapes: 'all' } };
    await shown(props(legacy), ({ buttons }) => {
        assert.equal(buttons.includes('Клавиатура и мышь'), true);
    });
});

test('without trends and details the strip leaves them out; trends held back still get their section', async () => {
    const bare = { ...props(), renderTrends: undefined, renderDetails: undefined };
    await shown(bare, ({ buttons, section }) => {
        assert.deepEqual(buttons, ['Итоги периода', 'На что уходит время', 'Кто и где работал', 'Клавиатура и мышь']);
        assert.equal(!!section('trends'), false);
    });

    const history = {
        complete: false, percent: 40, periods: { week: true }, trends_ready: false, complete_weeks: 1,
    };
    await shown({ ...bare, status: { history } }, ({ buttons, section }) => {
        assert.deepEqual(buttons, ['Итоги периода', 'На что уходит время', 'Кто и где работал', 'Клавиатура и мышь',
            'Динамика']);
        assert.equal(section('trends')?.querySelector('h2')?.textContent, 'Динамика');
        assert.match(section('trends').textContent, /Динамика появится по мере обработки истории/);
        assert.equal(!!section('trends').querySelector('.cvat-team-analytics-trends-pending'), true);
    });
});

test('figures for the annotators alone give the people section alone', async () => {
    const overview = { by_annotator: OVERVIEW.by_annotator };
    await shown({ ...props(overview), renderTrends: undefined, renderDetails: undefined }, ({ buttons, section }) => {
        assert.deepEqual(buttons, ['Кто и где работал']);
        assert.equal(!!section('summary'), false);
        assert.equal(!!section('time'), false);
        assert.equal(!!section('people'), true);
    });
});

test('the people section asks to pick a row only when a row can be picked', async () => {
    const hint = 'Где сосредоточено рабочее время. Выберите строку, чтобы отфильтровать всю страницу.';
    await shown(props(), ({ description }) => {
        assert.equal(description('people'), hint);
    });
    // without an address to write the filter to, rows are not clickable
    await shown({ ...props(), address: undefined, onAddressChange: undefined }, ({ description }) => {
        assert.equal(description('people'), 'Где сосредоточено рабочее время.');
    });
    // nothing to pick
    const empty = { ...OVERVIEW, by_annotator: { rows: [] }, by_project: { rows: [] } };
    await shown(props(empty), ({ description }) => {
        assert.equal(description('people'), 'Где сосредоточено рабочее время.');
    });
});

test('the strip is only on the ready overview', async () => {
    for (const state of [{ kind: 'loading' }, { kind: 'error' }]) {
        // eslint-disable-next-line no-await-in-loop
        await shown({ ...props(), state }, ({ strip }) => {
            assert.equal(strip === null, true, state.kind);
        });
    }
    await shown({ ...props(), address: { ...WEEK, view: 'time' } }, ({ strip, section }) => {
        assert.equal(strip === null, true, 'a full view');
        assert.equal(!!section('summary'), false);
    });
    await shown(props({ ...OVERVIEW, processed: false }), ({ strip }) => {
        assert.equal(strip === null, true, 'a period not processed');
    });
});

test('the freshness stamp sits in the page header, the Settings button stays its last child', async () => {
    const refresh = {
        last_success_at: '2026-11-13T15:20:00+00:00', now: '2026-11-13T15:30:00+00:00', interval_s: 60,
        stale_after_s: 1800, stale: false,
    };
    await shown({ ...props(), status: { refresh }, timeZone: 'UTC', onOpenSettings() {} }, ({ container }) => {
        const header = container.querySelector('.cvat-team-analytics-header');
        const stamp = container.querySelector('.cvat-team-analytics-freshness');
        assert.equal(!!stamp, true);
        assert.equal(header.contains(stamp), true, 'in the header');
        assert.equal(container.querySelector('.cvat-team-analytics-filters').contains(stamp), false, 'not in the filters');
        assert.equal(stamp.textContent, 'Данные на 15:20 · обновление каждую минуту');
        assert.equal(header.lastElementChild.classList.contains('cvat-team-analytics-settings-button'), true);
        assert.equal(stamp.nextElementSibling === header.lastElementChild, true, 'right before Settings');
    });
});

// --- the strip on the mounted page -------------------------------------------------------------------------------

// The page as CVAT mounts it, with its real cards and its real trends and details sections. `answer` gives the
// service's answer to any other request (trends, details); by default those fail.
async function openPage(overview = OVERVIEW, answer = () => ({ status: 503, body: {} })) {
    const { request, requests } = suppliedService((url) => {
        if (url.includes('/status')) return { body: { refresh: null } };
        if (url.includes('/overview')) return { body: overview };
        return answer(url);
    });
    const history = createMemoryHistory({ initialEntries: ['/team-analytics?period=week'] });
    const Page = loadPage('team-analytics-page.tsx', {
        'react-redux': { useSelector: (select) => select({ organizations: { current: { slug: 'team-org' } } }) },
        'react-router': { useHistory: () => history },
        './service': { ...loadPage('service.ts'), requestService: request },
    }).default;
    const view = await mount(React.createElement(Page));
    await view.settle();
    const stripButton = (name) => [...view.container.querySelectorAll('.cvat-team-analytics-section-nav button')]
        .find((button) => button.textContent === name);
    const click = async (name) => {
        const target = stripButton(name);
        assert.ok(target, `strip button ${name}`);
        await act(async () => { target.dispatchEvent(new window.MouseEvent('click', { bubbles: true })); });
        await view.settle();
    };
    return {
        view, history, requests, click,
    };
}

test('a strip button brings its section into view, moves focus to it and leaves the address as it was', async () => {
    const page = await openPage();
    const scrolled = [];
    const prototype = window.HTMLElement.prototype;
    const had = Object.getOwnPropertyDescriptor(prototype, 'scrollIntoView');
    prototype.scrollIntoView = function scrollIntoView(options) {
        scrolled.push({ id: this.id, options });
    };
    try {
        const entries = page.history.length;
        const location = `${page.history.location.pathname}${page.history.location.search}`;
        const asked = page.requests.length;

        await page.click('Кто и где работал');
        // focus follows, so that the next Tab goes on inside the section
        assert.equal(document.activeElement === page.view.container.querySelector('#cvat-team-analytics-section-people'),
            true, 'the people section has focus');
        await page.click('Итоги периода');
        assert.equal(document.activeElement === page.view.container.querySelector('#cvat-team-analytics-section-summary'),
            true, 'the summary section has focus');

        assert.deepEqual(scrolled, [
            { id: 'cvat-team-analytics-section-people', options: { block: 'start' } },
            { id: 'cvat-team-analytics-section-summary', options: { block: 'start' } },
        ]);
        assert.equal(page.history.length, entries, 'no new history entry');
        assert.equal(`${page.history.location.pathname}${page.history.location.search}`, location);
        assert.equal(page.history.location.hash, '');
        assert.equal(page.requests.length, asked, 'nothing is loaded again');
    } finally {
        if (had) Object.defineProperty(prototype, 'scrollIntoView', had);
        else delete prototype.scrollIntoView;
        await page.view.unmount();
    }
});

test('without scrollIntoView (an old browser, jsdom) a strip button still moves focus and fails nothing', async () => {
    const page = await openPage();
    try {
        assert.equal(typeof window.HTMLElement.prototype.scrollIntoView, 'undefined');
        const location = `${page.history.location.pathname}${page.history.location.search}`;
        await page.click('Кто и где работал');
        assert.equal(`${page.history.location.pathname}${page.history.location.search}`, location);
        const people = page.view.container.querySelector('#cvat-team-analytics-section-people');
        assert.equal(!!people, true);
        assert.equal(document.activeElement === people, true, 'the people section has focus');
    } finally {
        await page.view.unmount();
    }
});

// --- every strip button leads somewhere: the real page, its real cards and sections ---------------------------

const WEEKS = ['2026-08-24', '2026-08-31', '2026-09-07', '2026-09-14', '2026-09-21', '2026-09-28', '2026-10-05',
    '2026-10-12', '2026-10-19', '2026-10-26', '2026-11-02', '2026-11-09'];

function trendsBody(query) {
    const point = (index) => ({
        working_time_ms: (index + 1) * HOUR, legacy: false, boxes: 10, timed_boxes: 10, box_time_ms: 40000,
        average_ms: 4000, hotkey_recorded: true, hotkey_actions: 3, mouse_actions: 1, hotkey_share: 0.75,
    });
    return {
        step: query.get('step') || 'week',
        tz: 'UTC',
        shapes: 'bounding_boxes',
        compare: query.get('compare') || 'annotators',
        buckets: WEEKS.map((start) => ({ start, processed: true })),
        lines: [{ id: null, user_name: null, points: WEEKS.map((_, index) => point(index)) }],
        candidates: [{ id: 11, user_name: 'alice', working_time_ms: 9 * HOUR }],
    };
}

function detailsBody(query) {
    return {
        by: query.get('by') || 'annotators',
        page: 1,
        page_size: 10,
        total: 1,
        legacy: false,
        shapes: 'bounding_boxes',
        processed: true,
        technical_accounts: 0,
        rows: [{
            id: 11, user_name: 'alice', projects: 2, sessions: 3, working_time_ms: 9 * HOUR, drawn: 90, pasted: 10,
            propagated: 0, model: 0, saved_boxes: 0, alignments: 10, class_changes: 2, deletions: 3,
            average_create_ms: 4000, hotkey_share: 0.75,
        }],
    };
}

// trends and details answer with figures; nothing else does
function readyAnswer(url) {
    const query = new URL(url, 'http://localhost').searchParams;
    if (url.includes('/trends?')) return { body: trendsBody(query) };
    if (url.includes('/details?')) return { body: detailsBody(query) };
    return { status: 503, body: {} };
}

// the id of the section each strip button names, and whether an element with that id is on the page
function stripTargets(container) {
    return [...container.querySelectorAll('.cvat-team-analytics-section-nav button')].map((button) => {
        const info = SECTIONS.find((item) => item.title === button.textContent);
        assert.ok(info, `${button.textContent} names a section`);
        const target = container.querySelector(`#${sectionElementId(info.id)}`);
        return { id: info.id, found: !!target && target.tagName === 'SECTION' };
    });
}

test('on the real page every strip button names a section that is there', async () => {
    const legacyOperations = { ...OVERVIEW.operations, legacy: true, shapes: 'all' };
    const cases = [
        ['a full overview', OVERVIEW, ['summary', 'time', 'people', 'keyboard', 'trends', 'details']],
        ['a legacy period without input figures', { ...OVERVIEW, input: undefined, operations: legacyOperations },
            ['summary', 'time', 'people', 'keyboard', 'trends', 'details']],
        ['an overview without input figures', { ...OVERVIEW, input: undefined },
            ['summary', 'time', 'people', 'trends', 'details']],
    ];
    for (const [name, overview, expected] of cases) {
        // eslint-disable-next-line no-await-in-loop
        const page = await openPage(overview, readyAnswer);
        try {
            const { container } = page.view;
            const targets = stripTargets(container);
            assert.deepEqual(targets.map((target) => target.id), expected, name);
            assert.deepEqual(targets.filter((target) => !target.found).map((target) => target.id), [],
                `${name}: a strip button without its section`);
            // the trends and details sections hold their figures, not a loading or failed state
            assert.equal(!!container.querySelector('#cvat-team-analytics-section-trends .cvat-team-analytics-trend-charts'),
                true, `${name}: trends are shown`);
            assert.equal(!!container.querySelector('#cvat-team-analytics-section-details .cvat-team-analytics-details-table'),
                true, `${name}: details are shown`);
        } finally {
            // eslint-disable-next-line no-await-in-loop
            await page.view.unmount();
        }
    }
});

test('the strip leads to the trends and details sections while their figures failed to load too', async () => {
    const page = await openPage();
    try {
        const targets = stripTargets(page.view.container);
        assert.deepEqual(targets.map((target) => target.id), ['summary', 'time', 'people', 'keyboard', 'trends',
            'details']);
        assert.deepEqual(targets.filter((target) => !target.found).map((target) => target.id), []);
    } finally {
        await page.view.unmount();
    }
});

// --- the shared card header -----------------------------------------------------------------------------------

test('a card header without a subtitle renders no subtitle element', async () => {
    for (const subtitle of [null, '', false, undefined]) {
        // eslint-disable-next-line no-await-in-loop
        const view = await mount(React.createElement(CardHeader, { title: 'Заголовок', subtitle }));
        try {
            const header = view.container.querySelector('.cvat-team-analytics-card-header');
            assert.equal(header.querySelector('.cvat-team-analytics-card-title').textContent, 'Заголовок');
            assert.equal(header.querySelector('.cvat-team-analytics-card-subtitle') === null, true, String(subtitle));
        } finally {
            // eslint-disable-next-line no-await-in-loop
            await view.unmount();
        }
    }
    const view = await mount(React.createElement(CardHeader, {
        title: 'Заголовок', subtitle: 'Подзаголовок', subtitleClassName: 'extra',
    }));
    try {
        const subtitle = view.container.querySelector('.cvat-team-analytics-card-subtitle');
        assert.equal(subtitle.textContent, 'Подзаголовок');
        assert.equal(subtitle.classList.contains('extra'), true);
    } finally {
        await view.unmount();
    }
});
