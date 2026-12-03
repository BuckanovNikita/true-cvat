// Copyright (C) CVAT.ai Corporation
//
// SPDX-License-Identifier: MIT

import '../operations.scss';

import React, { useId } from 'react';
import Text from 'antd/lib/typography/Text';

import { OperationsFigures } from '../service';
import {
    MISSING, exactHours, formatCount, formatHours, formatSeconds, formatShare,
} from '../format';
import {
    InputSplit, OPERATION_LOOKS, inputSplit, isRecorded,
} from '../operations';
import { shapeWording } from '../shapes';
import { FullViewButton } from '../full-view-button';
import { CardHeader } from '../card-header';
import { Term } from '../definitions';

function capitalized(text: string): string {
    return text.charAt(0).toUpperCase() + text.slice(1);
}

interface Props {
    figures: OperationsFigures;
    onFullView?: () => void;
}

// $ta-data and $ta-neutral-mark of _tokens.scss: a TypeScript constant cannot read a SCSS variable, so these two
// literals must stay equal to the tokens
const HOTKEY_COLOR = '#2a78d6';
const MOUSE_COLOR = '#c9c8c2';

// The second row of an operation: how its objects were started, across the whole table width. `headers` ties
// it to the operation's row header, and a hidden prefix names the operation for a screen reader that reads the
// row on its own. Every kind starts with the same track, so that the text after it starts at one place in every
// row: hotkey and mouse parts for a split, all mouse for mouse only when the operation has objects, empty when
// nothing was recorded or there is nothing to start.
function InputSplitRow({
    name, split, header, objects,
}: { name: string; split: InputSplit; header: string; objects: number }): JSX.Element {
    const prefix = <span className='cvat-team-analytics-visually-hidden'>{`${name}, начато: `}</span>;
    if (split.kind === 'split') {
        const hotkey = Math.round(split.hotkey * 100);
        const mouse = 100 - hotkey;
        return (
            <tr className='cvat-team-analytics-input-split-row'>
                <td
                    colSpan={5}
                    headers={header}
                    className='cvat-team-analytics-input-split'
                    title={`${name}: ${hotkey}% горячей клавишей, ${mouse}% мышью`}
                >
                    {prefix}
                    <span className='cvat-team-analytics-input-split-bar' aria-hidden>
                        <span style={{ flexGrow: Math.max(split.hotkey, 0.01), background: HOTKEY_COLOR }} />
                        <span style={{ flexGrow: Math.max(split.mouse, 0.01), background: MOUSE_COLOR }} />
                    </span>
                    <span className='cvat-team-analytics-input-split-text'>
                        {`${hotkey}% горячей клавишей / ${mouse}% мышью`}
                    </span>
                </td>
            </tr>
        );
    }
    const label = { 'mouse-only': 'Только мышью', 'not-recorded': 'Не записано', none: MISSING }[split.kind];
    return (
        <tr className='cvat-team-analytics-input-split-row'>
            <td
                colSpan={5}
                headers={header}
                className='cvat-team-analytics-input-split cvat-team-analytics-not-recorded'
            >
                {prefix}
                <span className='cvat-team-analytics-input-split-bar' aria-hidden>
                    {split.kind === 'mouse-only' && objects > 0 ? (
                        <span style={{ flexGrow: 1, background: MOUSE_COLOR }} />
                    ) : null}
                </span>
                <span className='cvat-team-analytics-input-split-text'>{label}</span>
            </td>
        </tr>
    );
}

// The four operations: objects, average time per object, total time and share of working time, each with how
// its objects were started (hotkey or mouse) on a row of its own below, so that the table fits a narrow card.
function OperationsTableCard({ figures, onFullView }: Props): JSX.Element {
    const rows = figures.rows.filter((row) => row.operation !== 'other');
    const wording = shapeWording(figures);
    const idPrefix = useId();
    return (
        <section className='cvat-team-analytics-card cvat-team-analytics-operations'>
            <CardHeader
                title={wording.operations}
                subtitle={`${capitalized(wording.countsAndAverage)} · ${wording.label.toLowerCase()}`}
                action={<FullViewButton onClick={onFullView} />}
            />
            <div className='cvat-team-analytics-table-scroll cvat-team-analytics-operations-scroll'>
                <table className='cvat-team-analytics-operations-table'>
                    <thead>
                        <tr>
                            <th scope='col'>Операция</th>
                            <th scope='col'>{wording.column}</th>
                            <th scope='col'><Term name='time_per_operation'>Ср. время</Term></th>
                            <th scope='col'>Общее время</th>
                            <th scope='col'>Доля</th>
                        </tr>
                    </thead>
                    {rows.map((row) => {
                        const look = OPERATION_LOOKS[row.operation];
                        const recorded = isRecorded(figures, row.operation);
                        const header = `${idPrefix}-${row.operation}`;
                        // one group per operation: its figures and, below them, how its objects were started
                        return (
                            <tbody key={row.operation} className='cvat-team-analytics-operation-group'>
                                <tr className='cvat-team-analytics-operation-row'>
                                    <th scope='row' id={header}>
                                        <span className='cvat-team-analytics-swatch' style={{ background: look.color }} />
                                        <span className='cvat-team-analytics-operation-name'>{look.name}</span>
                                    </th>
                                    {recorded ? (
                                        <>
                                            <td>{formatCount(row.objects)}</td>
                                            <td>{formatSeconds(row.average_ms)}</td>
                                            <td title={exactHours(row.time_ms)}>{formatHours(row.time_ms)}</td>
                                            <td>{formatShare(row.share)}</td>
                                        </>
                                    ) : (
                                        <>
                                            <td className='cvat-team-analytics-not-recorded'>Не записано</td>
                                            <td>{MISSING}</td>
                                            <td>{MISSING}</td>
                                            <td>{MISSING}</td>
                                        </>
                                    )}
                                </tr>
                                <InputSplitRow
                                    name={look.name}
                                    split={inputSplit(figures, row)}
                                    header={header}
                                    objects={row.objects}
                                />
                            </tbody>
                        );
                    })}
                </table>
            </div>
            <Text type='secondary' className='cvat-team-analytics-footnote'>
                Создание охватывает нарисованные, вставленные и распространённые объекты. Полоса под каждой
                операцией показывает, как были начаты её объекты: горячей клавишей или мышью; подгонка
                выполняется на холсте, поэтому для неё горячей клавиши нет. Среднее время считается от
                предыдущего действия до конца операции; паузы дольше 100 секунд не учитываются.
            </Text>
        </section>
    );
}

export default React.memo(OperationsTableCard);
