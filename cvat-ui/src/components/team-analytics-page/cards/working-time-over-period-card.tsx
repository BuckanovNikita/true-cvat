// Copyright (C) CVAT.ai Corporation
//
// SPDX-License-Identifier: MIT

import React from 'react';

import { TimeSeries } from '../service';
import {
    NBSP, dayLabel, exactHours, formatNumber,
} from '../format';
import { FullViewButton } from '../full-view-button';
import { CardHeader } from '../card-header';
import { Term } from '../definitions';

interface Props {
    series: TimeSeries;
    // opens the chart's full view
    onFullView?: () => void;
    // the chart alone in its full view: taller, values on more bars
    large?: boolean;
    // the period has job work by the page's own rule (operations.ts, hasNoJobWork): operations without any working
    // time. Its series is then drawn, all at zero, and not called a period without work, as the split card does.
    jobWork?: boolean;
}

const HOUR_MS = 3600000;
// Up to this many bars each shows its value; more bars keep it in the hover text only.
const MAX_CAPTIONED_BARS = 14;
// the same in the full view
const MAX_CAPTIONED_BARS_LARGE = 31;
// About this many axis labels at most, counted back from the last bar (today).
const MAX_AXIS_LABELS = 7;

// The smallest of 1, 2, 2.5, 5 times a power of ten that is at least `max`.
function scaleTop(max: number): number {
    if (max <= 0) return 1;
    const power = 10 ** Math.floor(Math.log10(max));
    return [1, 2, 2.5, 5, 10].map((step) => step * power).find((top) => top >= max) as number;
}

// Working time per day of the period, or per week for Year. Bars are plain divs: gridlines at the three labelled
// ticks, each bar centred in its slot with its value directly above it, its day under it. A value that shows as
// zero is not captioned (its hover text still gives it); a period without any working time and without job work
// shows the empty state in place of the plot.
function WorkingTimeOverPeriodCard({
    series, onFullView, large = false, jobWork = false,
}: Props): JSX.Element {
    const weekly = series.unit === 'week';
    const { buckets } = series;
    const hours = buckets.map((bucket) => bucket.working_time_ms / HOUR_MS);
    const top = scaleTop(Math.max(0, ...hours));
    const captioned = buckets.length <= (large ? MAX_CAPTIONED_BARS_LARGE : MAX_CAPTIONED_BARS);
    const labelEvery = Math.max(1, Math.ceil(buckets.length / MAX_AXIS_LABELS));
    const last = buckets.length - 1;
    const ticks = [top, top / 2, 0];
    const zero = formatNumber(0, 1);
    const plotted = jobWork || buckets.some((bucket) => bucket.working_time_ms > 0);

    return (
        <section
            className={`cvat-team-analytics-card cvat-team-analytics-time-chart${
                large ? ' cvat-team-analytics-time-chart-large' : ''}`}
        >
            {/* the full view shows the chart without its header and the definitions */}
            {large ? null : (
                <CardHeader
                    title={(
                        <>
                            <Term name='working_time'>Рабочее время</Term>
                            {weekly ? ' по неделям' : ' по дням'}
                        </>
                    )}
                    subtitle='Часы рабочего времени, как их считает сервер'
                    action={<FullViewButton onClick={onFullView} />}
                />
            )}
            {plotted ? (
                <div
                    className={`cvat-team-analytics-time-plot${
                        buckets.length > MAX_CAPTIONED_BARS ? ' cvat-team-analytics-time-plot-dense' : ''}`}
                >
                    <div className='cvat-team-analytics-time-scale' aria-hidden>
                        {ticks.map((tick) => (
                            <span key={tick}>{`${formatNumber(tick)}${NBSP}ч`}</span>
                        ))}
                    </div>
                    <div className='cvat-team-analytics-time-field'>
                        <div className='cvat-team-analytics-time-grid' aria-hidden>
                            {ticks.map((tick) => <span key={tick} />)}
                        </div>
                        <div className='cvat-team-analytics-time-bars'>
                            {buckets.map((bucket, index) => {
                                const caption = formatNumber(hours[index], 1);
                                return (
                                    <div
                                        key={bucket.start}
                                        className='cvat-team-analytics-time-bar'
                                        title={`${weekly ? 'Неделя с ' : ''}${dayLabel(bucket.start)}: ${
                                            exactHours(bucket.working_time_ms)}`}
                                    >
                                        <div className='cvat-team-analytics-time-track'>
                                            {captioned && caption !== zero ? (
                                                <span className='cvat-team-analytics-time-value'>{caption}</span>
                                            ) : null}
                                            <div
                                                className='cvat-team-analytics-time-fill'
                                                style={{ height: `${(hours[index] / top) * 100}%` }}
                                            />
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                    <div className='cvat-team-analytics-time-axis'>
                        {buckets.map((bucket, index) => (
                            <div key={bucket.start}>
                                {(last - index) % labelEvery === 0 ? (
                                    <span className='cvat-team-analytics-time-label'>{dayLabel(bucket.start)}</span>
                                ) : null}
                            </div>
                        ))}
                    </div>
                </div>
            ) : (
                <div className='cvat-team-analytics-empty'>В этом периоде нет работы в заданиях</div>
            )}
        </section>
    );
}

export default React.memo(WorkingTimeOverPeriodCard);
