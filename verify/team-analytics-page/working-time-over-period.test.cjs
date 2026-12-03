// The time chart: working time per day of the period, or per week for Year.
const assert = require('node:assert/strict');
const test = require('node:test');
const { loadPage, render, text } = require('./helper.cjs');

const View = loadPage('team-analytics-view.tsx').default;
const Card = loadPage('cards/working-time-over-period-card.tsx').default;
const HOUR = 3600000;

function days(first, count, hours = () => 1) {
    const [year, month, day] = first.split('-').map(Number);
    return Array.from({ length: count }, (_, i) => {
        const date = new Date(Date.UTC(year, month - 1, day + i));
        return { start: date.toISOString().slice(0, 10), working_time_ms: hours(i) * HOUR };
    });
}

function chart(series) {
    const html = render(View, {
        organization: 'team-org',
        state: { kind: 'ready', overview: { by_annotator: { rows: [] }, time_series: series } },
    });
    const card = html.match(/<section class="cvat-team-analytics-card cvat-team-analytics-time-chart">.*?<\/section>/s);
    assert.ok(card, 'the time chart is shown');
    const bars = [...card[0].matchAll(/<div class="cvat-team-analytics-time-bar"[^>]*title="([^"]*)"[^>]*>(.*?)<\/div><\/div>/gs)]
        .map((match) => ({ title: match[1], caption: text(match[2]) }));
    const labels = [...card[0].matchAll(/<span class="cvat-team-analytics-time-label">([^<]*)<\/span>/g)].map((m) => m[1]);
    return { html: card[0], text: text(card[0]), bars, labels };
}

test('a week shows one bar per day with every value and every day readable without hovering', () => {
    const { text: shown, bars, labels } = chart({ unit: 'day', buckets: days('2026-11-07', 7, (i) => [0, 0, 2.5, 8, 7.25, 6, 1][i]) });
    assert.match(shown, /Рабочее время по дням/);
    // a day without working time has no caption (and no bar); its hover text still says so
    assert.deepEqual(bars.map((bar) => bar.caption), ['', '', '2,5', '8,0', '7,3', '6,0', '1,0']);
    assert.equal(bars[0].title, '7 нояб.: 0,00 ч');
    assert.deepEqual(labels, ['7\u00a0нояб.', '8\u00a0нояб.', '9\u00a0нояб.', '10\u00a0нояб.', '11\u00a0нояб.', '12\u00a0нояб.', '13\u00a0нояб.']);
    assert.equal(bars[3].title, '10\u00a0нояб.: 8,00\u00a0ч');
});

test('a day whose value shows as zero has no caption; its hover text still gives it', () => {
    // one minute of work: 0,0 h at one decimal
    const { bars } = chart({ unit: 'day', buckets: days('2026-11-07', 7, (i) => [0, 1 / 60, 2.5, 8, 7.25, 6, 1][i]) });
    assert.deepEqual(bars.map((bar) => bar.caption), ['', '', '2,5', '8,0', '7,3', '6,0', '1,0']);
    assert.equal(bars[1].title, '8\u00a0нояб.: 0,02\u00a0ч');
    // three minutes round up to 0,1 h: a caption
    const { bars: some } = chart({ unit: 'day', buckets: days('2026-11-07', 7, (i) => [0, 0.05, 1, 1, 1, 1, 1][i]) });
    assert.equal(some[1].caption, '0,1');
});

test('a period without any working time shows the empty state in place of the plot', () => {
    const series = { unit: 'day', buckets: days('2026-11-07', 7, () => 0) };
    const { html, text: shown, bars } = chart(series);
    assert.match(shown, /Рабочее время по дням/, 'the card keeps its header');
    assert.match(shown, /В этом периоде нет работы в заданиях/);
    assert.equal(bars.length, 0);
    assert.doesNotMatch(html, /cvat-team-analytics-time-plot|cvat-team-analytics-time-label|cvat-team-analytics-time-scale/);
    // the chart alone in its full view says the same
    const large = render(Card, { series, large: true });
    assert.match(large, /cvat-team-analytics-time-chart-large/);
    assert.match(text(large), /^В этом периоде нет работы в заданиях$/);
    assert.doesNotMatch(large, /cvat-team-analytics-time-plot/);
});

test('operations without any working time are job work: the series is drawn at zero, not called a period without work', () => {
    const series = { unit: 'day', buckets: days('2026-11-07', 7, () => 0) };
    const row = (operation, objects) => ({
        operation, objects, timed_objects: 0, time_ms: 0, average_ms: null, share: null,
    });
    const operations = {
        legacy: false,
        working_time_ms: 0,
        active_time_ms: 0,
        rows: [row('creation', 5), row('alignment', 0), row('class_change', 0), row('deletion', 0), row('other', 0)],
    };
    const html = render(View, {
        organization: 'team-org',
        state: { kind: 'ready', overview: { by_annotator: { rows: [] }, time_series: series, operations } },
    });
    const card = html.match(/<section class="cvat-team-analytics-card cvat-team-analytics-time-chart">.*?<\/section>/s)[0];
    assert.match(card, /cvat-team-analytics-time-plot/);
    assert.equal([...card.matchAll(/cvat-team-analytics-time-fill" style="height:0%/g)].length, 7);
    assert.doesNotMatch(text(card), /В этом периоде нет работы в заданиях/);
    // the same figures with no operation at all: no job work, the empty state
    const none = render(View, {
        organization: 'team-org',
        state: {
            kind: 'ready',
            overview: {
                by_annotator: { rows: [] },
                time_series: series,
                operations: { ...operations, rows: operations.rows.map((item) => ({ ...item, objects: 0 })) },
            },
        },
    });
    const empty = none.match(/<section class="cvat-team-analytics-card cvat-team-analytics-time-chart">.*?<\/section>/s)[0];
    assert.match(text(empty), /В этом периоде нет работы в заданиях/);
    assert.doesNotMatch(empty, /cvat-team-analytics-time-plot/);
});

test('two weeks still show values on the bars and label every other day, today included', () => {
    const { bars, labels } = chart({ unit: 'day', buckets: days('2026-10-31', 14) });
    assert.equal(bars.length, 14);
    assert.ok(bars.every((bar) => bar.caption === '1,0'));
    assert.deepEqual(labels, ['1\u00a0нояб.', '3\u00a0нояб.', '5\u00a0нояб.', '7\u00a0нояб.', '9\u00a0нояб.', '11\u00a0нояб.', '13\u00a0нояб.']);
});

test('a month has too many bars for values: they move to the hover text and labels thin out', () => {
    const { bars, labels } = chart({ unit: 'day', buckets: days('2026-10-01', 31, (i) => i) });
    assert.equal(bars.length, 31);
    assert.ok(bars.every((bar) => bar.caption === ''));
    assert.equal(bars[30].title, '31\u00a0окт.: 30,00\u00a0ч');
    assert.deepEqual(labels, ['1\u00a0окт.', '6\u00a0окт.', '11\u00a0окт.', '16\u00a0окт.', '21\u00a0окт.', '26\u00a0окт.', '31\u00a0окт.']);
});

test('a year shows weeks instead of days', () => {
    const weeks = [{ start: '2025-11-14', working_time_ms: 3 * HOUR }];
    for (let i = 0; i < 52; i += 1) {
        const date = new Date(Date.UTC(2025, 10, 17 + 7 * i));
        weeks.push({ start: date.toISOString().slice(0, 10), working_time_ms: 40 * HOUR });
    }
    const { text: shown, bars, labels } = chart({ unit: 'week', buckets: weeks });
    assert.match(shown, /Рабочее время по неделям/);
    assert.doesNotMatch(shown, /Рабочее время по дням/);
    assert.equal(bars.length, 53);
    assert.equal(bars[0].title, 'Неделя с 14\u00a0нояб.: 3,00\u00a0ч');
    assert.equal(bars[52].title, 'Неделя с 9\u00a0нояб.: 40,00\u00a0ч');
    assert.ok(bars.every((bar) => bar.caption === ''));
    assert.equal(labels.length, 7);
    assert.equal(labels[labels.length - 1], '9\u00a0нояб.');
});

test('bar heights follow the values against a shared scale', () => {
    const { html } = chart({ unit: 'day', buckets: days('2026-11-07', 7, (i) => [0, 1, 2, 4, 8, 2, 1][i]) });
    const heights = [...html.matchAll(/cvat-team-analytics-time-fill" style="height:([\d.]+)%/g)].map((m) => Number(m[1]));
    assert.equal(heights.length, 7);
    assert.equal(heights[0], 0);
    assert.equal(heights[4] / heights[3], 2);
    assert.ok(heights[4] <= 100);
});

test('dates are the service days, whatever the zone the page runs in', () => {
    // run this file under TZ=America/Los_Angeles too: a date string must not move a day
    const { labels } = chart({ unit: 'day', buckets: days('2026-11-01', 7) });
    assert.equal(labels[0], '1\u00a0нояб.');
});
