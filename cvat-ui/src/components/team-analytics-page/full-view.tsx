// Copyright (C) CVAT.ai Corporation
//
// SPDX-License-Identifier: MIT

import './full-view.scss';
import React, { useEffect, useState } from 'react';

import {
    FullList as ListResponse, HintedUnusedRow, HotkeysList, ListKind, Overview, ProjectNames, RowsList,
    requestService, loadList,
} from './service';
import { Address } from './address';
import { FullView as FullViewKey, FullViewRows, trendOfView } from './full-views';
import {
    MISSING, counted, dayLabel, exactHours, formatCount, formatHours, formatSeconds, formatShare, projectName,
} from './format';
import {
    OPERATION_LOOKS, hasNoJobWork, operationParts, splitParts,
} from './operations';
import { shapeWording } from './shapes';
import { HotkeyLabels, hotkeyLabel } from './hotkeys';
import { lookupProjectNames } from './project-names';
import { NotProcessedNotice } from './history';
import { FullList, FullListRow, FullTable } from './full-view-list';
import WorkingTimeOverPeriodCard from './cards/working-time-over-period-card';

const HOTKEY_COLOR = '#2a78d6';
const WORKING_TIME_COLOR = '#2a78d6';

// what the rows of a list are, counted: '3 проекта', '5 аннотаторов'
const PROJECT_FORMS = ['проект', 'проекта', 'проектов'] as const;
const ANNOTATOR_FORMS = ['аннотатор', 'аннотатора', 'аннотаторов'] as const;
// shortcut hints (UI-3), counted: '2 подсказки', and with what happened to them: '2 подсказки показаны'
const HINT_FORMS = ['подсказка', 'подсказки', 'подсказок'] as const;
const HINTS_SHOWN_FORMS = ['подсказка показана', 'подсказки показаны', 'подсказок показано'] as const;

function annotatorName(row: { id: number; user_name?: string | null }): string {
    return row.user_name ?? `Аннотатор #${row.id}`;
}

interface Props {
    view: FullViewKey;
    rows: FullViewRows;
    overview: Overview;
    organization: string | null;
    timeZone: string;
    address: Address;
    onAddressChange: (change: Partial<Address>) => void;
    // the period as the page names it, and who and where the figures cover
    periodLabel: string;
    who: string;
    where: string;
    projectNames?: ProjectNames;
    hotkeyLabels?: HotkeyLabels;
    // a trend chart alone (by its metric key), rendered by the trends section
    renderTrend?: (metric: string) => React.ReactNode;
}

function Legend({ children, hint }: { children: React.ReactNode; hint?: string }): JSX.Element {
    return (
        <div className='cvat-team-analytics-full-legend'>
            <span className='cvat-team-analytics-full-legend-label'>Цвета полос</span>
            {children}
            {hint ? <span className='cvat-team-analytics-full-legend-hint'>{hint}</span> : null}
        </div>
    );
}

function Swatch({ color, name }: { color: string; name: string }): JSX.Element {
    return (
        <span className='cvat-team-analytics-full-legend-item'>
            <span className='cvat-team-analytics-swatch' style={{ background: color }} />
            {name}
        </span>
    );
}

function WorkingTimeList({
    list, kind, names, selected, onPick, onRows,
}: {
    list: RowsList;
    kind: FullViewKey;
    names: ProjectNames;
    selected: number | null;
    onPick: (id: number) => void;
    onRows?: (rows: FullViewRows) => void;
}): JSX.Element {
    const projects = list.by === 'projects';
    // a row with no working time (e.g. a project with only Model boxes) belongs to the tables, not here
    const worked = list.rows.filter((row) => row.working_time_ms > 0);
    const largest = Math.max(0, ...worked.map((row) => row.working_time_ms));
    const rows: FullListRow[] = worked.map((row, index) => {
        const name = projects ? projectName(row.id, names) : annotatorName(row);
        return {
            key: String(row.id),
            id: row.id,
            rank: index + 1,
            name,
            width: largest > 0 ? row.working_time_ms / largest : 0,
            parts: operationParts(row.operations, name, list.legacy),
            value: formatHours(row.working_time_ms),
            share: formatShare(row.share),
            title: `${name}: ${exactHours(row.working_time_ms)}`,
        };
    });
    return (
        <FullList
            placeholder={projects ? 'Найти проект' : 'Найти аннотатора'}
            rows={rows}
            nameHeader={projects ? 'Проект' : 'Аннотатор'}
            valueHeader='Рабочее время'
            selected={selected}
            onPick={onPick}
            rowsKind={kind === 'split' ? list.by : undefined}
            onRows={kind === 'split' ? onRows : undefined}
            summary={
                `${counted(worked.length, projects ? PROJECT_FORMS : ANNOTATOR_FORMS)} · ${
                    formatHours(list.total.working_time_ms)} всего`
            }
            legend={(
                <Legend hint='Выберите строку, чтобы отфильтровать всю страницу.'>
                    {splitParts(list.legacy).map((key) => (
                        <Swatch key={key} color={OPERATION_LOOKS[key].color} name={OPERATION_LOOKS[key].name} />
                    ))}
                </Legend>
            )}
        />
    );
}

// What the shortcut hints did not teach yet: actions hinted in the scope whose hotkey nobody pressed.
function HintedUnused({ rows, labels }: { rows: HintedUnusedRow[]; labels?: HotkeyLabels }): JSX.Element {
    return (
        <div className='cvat-team-analytics-hinted-unused'>
            <h3>Подсказка показана, горячая клавиша не использовалась</h3>
            <ul>
                {rows.map((row) => {
                    const label = hotkeyLabel(row.action, labels);
                    return (
                        <li key={row.action}>
                            <span className='cvat-team-analytics-hinted-name'>{label.name}</span>
                            <kbd className='cvat-team-analytics-hinted-keys'>{label.keys}</kbd>
                            <span className='cvat-team-analytics-hinted-count'>{counted(row.hints, HINT_FORMS)}</span>
                        </li>
                    );
                })}
            </ul>
        </div>
    );
}

function HotkeysFullList({ list, labels }: { list: HotkeysList; labels?: HotkeyLabels }): JSX.Element {
    const largest = Math.max(0, ...list.rows.map((row) => row.actions));
    // an answer computed before the hints were counted carries none of their figures
    const hintsCounted = typeof list.hints_shown === 'number';
    const unused = list.hinted_unused ?? [];
    const rows: FullListRow[] = list.rows.map((row, index) => {
        const label = hotkeyLabel(row.action, labels);
        return {
            key: row.action,
            id: index,
            rank: index + 1,
            name: label.name,
            extra: label.keys,
            searchText: label.keys,
            width: largest > 0 ? Math.max(0.005, row.actions / largest) : 0,
            parts: [{
                key: 'hotkey', color: HOTKEY_COLOR, grow: 1, title: `${label.name} (${label.keys}): ${formatCount(row.actions)}`,
            }],
            value: formatCount(row.actions),
            share: formatShare(row.share),
            note: hintsCounted ? formatCount(row.hints ?? 0) : undefined,
            title: `${label.name} (${label.keys}): ${formatCount(row.actions)}`,
        };
    });
    return (
        <>
            <FullList
                placeholder='Найти действие или клавишу'
                rows={rows}
                nameHeader='Действие'
                extraHeader='Клавиша'
                valueHeader='Действия'
                noteHeader={hintsCounted ? 'Подсказки' : undefined}
                summary={[
                    counted(list.rows.length, ['горячая клавиша', 'горячие клавиши', 'горячих клавиш']),
                    counted(list.hotkey_actions, ['действие', 'действия', 'действий']),
                    ...(hintsCounted ? [counted(list.hints_shown, HINTS_SHOWN_FORMS)] : []),
                ].join(' · ')}
                legend={<Legend><Swatch color={HOTKEY_COLOR} name='Действия горячими клавишами' /></Legend>}
            />
            {unused.length ? <HintedUnused rows={unused} labels={labels} /> : null}
        </>
    );
}

function OperationsTable({
    list, kind, names, onRows,
}: {
    list: RowsList;
    kind: 'operations' | 'methods';
    names: ProjectNames;
    onRows: (rows: FullViewRows) => void;
}): JSX.Element {
    const projects = list.by === 'projects';
    const count = (value: number): string => formatCount(value);
    const columns = kind === 'operations' ?
        ['Создано', 'Ср. создание', 'Подогнано', 'Ср. подгонка', 'Смены класса', 'Ср. смена', 'Удалено',
            'Ср. удаление'] :
        ['Нарисовано', 'Ср. нарисовано', 'Вставлено', 'Ср. вставлено', 'Распространено', 'Ср. распространено',
            'Модель', 'Все способы аннотаторов', 'Ср. по всем'];
    const rows = list.rows.map((row) => {
        const { operations: ops, methods } = row;
        let cells: string[];
        if (kind === 'operations') {
            const classChange = list.legacy ? ['Не записано', MISSING] :
                [count(ops.class_change.objects), formatSeconds(ops.class_change.average_ms)];
            cells = [
                count(ops.creation.objects), formatSeconds(ops.creation.average_ms),
                count(ops.alignment.objects), formatSeconds(ops.alignment.average_ms),
                ...classChange,
                count(ops.deletion.objects), formatSeconds(ops.deletion.average_ms),
            ];
        } else {
            cells = [
                count(methods.drawn.objects), formatSeconds(methods.drawn.average_ms),
                count(methods.pasted.objects), formatSeconds(methods.pasted.average_ms),
                count(methods.propagated.objects), formatSeconds(methods.propagated.average_ms),
                count(row.model), count(ops.creation.objects), formatSeconds(ops.creation.average_ms),
            ];
        }
        return {
            key: String(row.id),
            name: projects ? projectName(row.id, names) : annotatorName(row),
            cells,
        };
    });
    return (
        <FullTable
            placeholder={projects ? 'Найти проект' : 'Найти аннотатора'}
            nameHeader={projects ? 'Проект' : 'Аннотатор'}
            columns={columns}
            rows={rows}
            rowsKind={list.by}
            onRows={onRows}
            summary={counted(list.total.count, projects ? PROJECT_FORMS : ANNOTATOR_FORMS)}
        />
    );
}

function TimeFullView({ overview }: { overview: Overview }): JSX.Element {
    const series = overview.time_series;
    if (!series) return <div className='cvat-team-analytics-full-message'>Нет данных о рабочем времени</div>;
    const weekly = series.unit === 'week';
    const jobWork = !!overview.operations && !hasNoJobWork(overview.operations);
    const plotted = jobWork || series.buckets.some((bucket) => bucket.working_time_ms > 0);
    return (
        <>
            {/* the legend names the colour of the bars: none without them */}
            {plotted ? <Legend><Swatch color={WORKING_TIME_COLOR} name='Рабочее время' /></Legend> : null}
            <WorkingTimeOverPeriodCard series={series} large jobWork={jobWork} />
            <div className='cvat-team-analytics-full-values-title'>Все значения</div>
            <ul className='cvat-team-analytics-full-values'>
                {series.buckets.map((bucket) => (
                    <li key={bucket.start} title={exactHours(bucket.working_time_ms)}>
                        <span>{`${weekly ? 'Неделя с ' : ''}${dayLabel(bucket.start)}`}</span>
                        <span className='cvat-team-analytics-full-value'>{formatHours(bucket.working_time_ms)}</span>
                    </li>
                ))}
            </ul>
        </>
    );
}

// Loads one list for a full view (and the names of its projects), following the address.
function useList(by: ListKind | null, organization: string | null, timeZone: string, address: Address): {
    list: ListResponse | null; failed: boolean; pending: boolean;
} {
    const [list, setList] = useState<ListResponse | null>(null);
    const [failed, setFailed] = useState(false);
    const [pending, setPending] = useState(false);
    useEffect(() => {
        if (!by) return undefined;
        let current = true;
        setPending(true);
        loadList({
            organization,
            timeZone,
            period: address.period,
            month: address.month,
            project: address.project,
            annotator: address.annotator,
            shapes: address.shapes,
            by,
        }, requestService).then((next) => {
            if (!current) return;
            setPending(false);
            setFailed(next === null);
            // a list of another kind is never shown for this one
            setList((shown) => next ?? (shown?.by === by ? shown : null));
        });
        return () => { current = false; };
    }, [by, organization, timeZone, address.period, address.month, address.project, address.annotator, address.shapes]);
    return { list: list && list.by === by ? list : null, failed, pending };
}

function listKind(view: FullViewKey, rows: FullViewRows): ListKind | null {
    if (view === 'annotators' || view === 'projects' || view === 'hotkeys') return view;
    if (view === 'split' || view === 'operations' || view === 'methods') return rows;
    return null;
}

// One chart alone on the page with every row, in place of the overview. The header and the filter row stay
// above it (team-analytics-view.tsx), so the period, the shape switch and the filters still apply.
export default function FullView({
    view, rows: rowsKind, overview, organization, timeZone, address, onAddressChange, periodLabel, who, where,
    projectNames = {}, hotkeyLabels, renderTrend,
}: Props): JSX.Element {
    const by = listKind(view, rowsKind);
    const { list, failed, pending } = useList(by, organization, timeZone, address);
    const [names, setNames] = useState<ProjectNames>({});
    const known = { ...projectNames, ...names };

    // names of every listed project (the fork's project-names lookup)
    // a list without figures (a period not wholly processed) has no rows to name
    const wanted = list && list.by === 'projects' && list.rows ?
        [...new Set(list.rows.map((row) => row.id))]
            .filter((id) => id > 0 && !(id in known))
            .sort((a, b) => a - b) : [];
    const wantedKey = wanted.join(',');
    useEffect(() => {
        if (wanted.length === 0) return undefined;
        let current = true;
        lookupProjectNames(wanted, requestService).then((found) => {
            if (current) setNames((shown) => ({ ...shown, ...found }));
        }).catch(() => { /* shown by identifier */ });
        return () => { current = false; };
    }, [wantedKey]);

    const byProjects = by === 'projects';
    const dimension = byProjects ? 'project' : 'annotator';
    const other = byProjects ? who : where;
    const wording = shapeWording({ shapes: list && list.by !== 'hotkeys' ? list.shapes : address.shapes });
    const trend = trendOfView(view);

    let title: string | null;
    let subtitle: string;
    if (view === 'time') {
        title = overview.time_series?.unit === 'week' ? 'Рабочее время по неделям' : 'Рабочее время по дням';
        subtitle = `${periodLabel} · часы рабочего времени, как их считает сервер · ${who} · ${where}`;
    } else if (trend) {
        // the trend chart names itself from the trends it shows
        title = null;
        subtitle = `${who} · ${where}`;
    } else if (view === 'hotkeys') {
        title = 'Использование горячих клавиш';
        subtitle = `${periodLabel} · число вызовов каждого действия горячей клавишей · ${who} · ${where}`;
    } else if (view === 'operations') {
        title = `${wording.operations} ${byProjects ? 'по проектам' : 'по аннотаторам'}`;
        subtitle = `${periodLabel} · ${wording.countsAndAverage} · ${other}`;
    } else if (view === 'methods') {
        title = `${wording.howCreated} ${byProjects ? 'по проектам' : 'по аннотаторам'}`;
        subtitle = `${periodLabel} · ${wording.countsAndAverage} · ${other}`;
    } else {
        const per = byProjects ? 'по проектам' : 'по аннотаторам';
        title = view === 'split' ? `Куда уходит рабочее время ${per}` : `Рабочее время ${per}`;
        subtitle = `${periodLabel} · часы по операциям · ${other}`;
    }

    const pick = (key: 'project' | 'annotator') => (id: number): void => {
        onAddressChange({ [key]: address[key] === id ? null : id });
    };
    const onRows = (next: FullViewRows): void => onAddressChange({ rows: next });

    let body: React.ReactNode;
    if (view === 'time') {
        body = <TimeFullView overview={overview} />;
    } else if (trend) {
        body = renderTrend?.(trend) ?? null;
    } else if (!list) {
        body = (
            <div className='cvat-team-analytics-full-message' role='status'>
                {failed ? 'Не удалось загрузить список. Запрос повторится при изменении выбора.' : 'Загрузка…'}
            </div>
        );
    } else if (list.processed === false) {
        body = <NotProcessedNotice />;
    } else if (list.by === 'hotkeys') {
        body = <HotkeysFullList list={list} labels={hotkeyLabels} />;
    } else if (view === 'operations' || view === 'methods') {
        body = (
            <OperationsTable
                list={list}
                kind={view}
                names={known}
                onRows={onRows}
            />
        );
    } else {
        body = (
            <WorkingTimeList
                list={list}
                kind={view}
                names={known}
                selected={address[dimension]}
                onPick={pick(dimension)}
                onRows={onRows}
            />
        );
    }

    // a failed reload keeps the shown rows, dimmed and marked as not updated
    const stale = !!list && (pending || failed) && by !== null;
    return (
        <section
            className={`cvat-team-analytics-full-view${stale ? ' cvat-team-analytics-pending' : ''}`}
            aria-busy={pending}
        >
            <div className='cvat-team-analytics-full-header'>
                <button
                    type='button'
                    className='cvat-team-analytics-full-back'
                    onClick={() => onAddressChange({ view: null })}
                >
                    <svg aria-hidden width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2.2'>
                        <path d='M15 6l-6 6 6 6' />
                    </svg>
                    Назад к обзору
                </button>
                <div className='cvat-team-analytics-full-heading'>
                    {title ? <h2 className='cvat-team-analytics-full-title'>{title}</h2> : null}
                    <div className='cvat-team-analytics-full-subtitle'>{subtitle}</div>
                </div>
            </div>
            {list && failed && by !== null ? (
                <div className='cvat-team-analytics-full-failed' role='status'>
                    Не удалось обновить список; показаны данные для прежнего выбора.
                </div>
            ) : null}
            {body}
        </section>
    );
}
