// Copyright (C) CVAT.ai Corporation
//
// SPDX-License-Identifier: MIT

import React from 'react';

import { OperationsFigures } from '../service';
import { formatHours, formatShare } from '../format';
import { OPERATION_LOOKS, hasNoJobWork, isRecorded } from '../operations';
import { shapeWording } from '../shapes';
import { FullViewButton } from '../full-view-button';
import { CardHeader } from '../card-header';
import { Term } from '../definitions';

interface Props {
    figures: OperationsFigures;
    onFullView?: () => void;
}

const HOUR_MS = 3600000;
// a part this large or larger carries its share inside the bar
const SHARE_INSIDE_FROM = 0.09;

const TITLE = (
    <>
        Куда уходит
        {' '}
        <Term name='working_time'>рабочее время</Term>
    </>
);

// Where working time goes: one stacked bar of the operations and Other, with its legend (name,
// time, share) inside the card so every share reads without hovering. A part with no time is not drawn in
// the bar; the legend still lists it.
function WorkingTimeSplitCard({ figures, onFullView }: Props): JSX.Element {
    const action = <FullViewButton onClick={onFullView} />;
    if (hasNoJobWork(figures)) {
        return (
            <section className='cvat-team-analytics-card cvat-team-analytics-split'>
                <CardHeader title={TITLE} action={action} />
                <div className='cvat-team-analytics-empty'>В этом периоде нет работы в заданиях</div>
            </section>
        );
    }

    const parts = figures.rows.filter((row) => isRecorded(figures, row.operation)).map((row) => {
        const look = OPERATION_LOOKS[row.operation];
        return {
            key: row.operation,
            look,
            time: formatHours(row.time_ms),
            share: formatShare(row.share),
            grow: row.time_ms / HOUR_MS,
            drawn: row.time_ms > 0,
            inside: row.share !== null && row.share >= SHARE_INSIDE_FROM ? formatShare(row.share) : '',
        };
    });
    return (
        <section className='cvat-team-analytics-card cvat-team-analytics-split'>
            <CardHeader
                title={TITLE}
                subtitle={`${shapeWording(figures).label} · ${formatHours(figures.active_time_ms)} рабочего времени`}
                action={action}
            />
            <div className='cvat-team-analytics-split-bar'>
                {parts.map((part) => (
                    <div
                        key={part.key}
                        className='cvat-team-analytics-split-part'
                        hidden={!part.drawn}
                        title={`${part.look.name}: ${part.time} (${part.share})`}
                        style={{ flex: `${part.grow} 1 0`, background: part.look.color, color: part.look.ink }}
                    >
                        {part.inside}
                    </div>
                ))}
            </div>
            <ul className='cvat-team-analytics-split-legend'>
                {parts.map((part) => (
                    <li key={part.key} className='cvat-team-analytics-split-legend-item'>
                        <span className='cvat-team-analytics-swatch' style={{ background: part.look.color }} />
                        <span className='cvat-team-analytics-split-legend-name'>{part.look.name}</span>
                        <span className='cvat-team-analytics-value'>{part.time}</span>
                        <span className='cvat-team-analytics-value cvat-team-analytics-split-legend-share'>
                            {part.share}
                        </span>
                    </li>
                ))}
            </ul>
        </section>
    );
}

export default React.memo(WorkingTimeSplitCard);
