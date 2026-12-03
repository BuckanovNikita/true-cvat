// Copyright (C) CVAT.ai Corporation
//
// SPDX-License-Identifier: MIT

import React from 'react';
import Text from 'antd/lib/typography/Text';

interface Props {
    // line one: the card's name (may hold a definition term)
    title: React.ReactNode;
    // one line under the title; nothing when not given
    subtitle?: React.ReactNode;
    // at the top right, usually the card's «Полный вид» (FullViewButton)
    action?: React.ReactNode;
    // added to the subtitle's classes
    subtitleClassName?: string;
}

// The one header of every card: title, the subtitle under it, the quiet action at the top right.
export function CardHeader({
    title, subtitle = null, action = null, subtitleClassName,
}: Props): JSX.Element {
    const hasSubtitle = subtitle !== null && subtitle !== undefined && subtitle !== false && subtitle !== '';
    return (
        <div className='cvat-team-analytics-card-header'>
            <div className='cvat-team-analytics-card-heading'>
                <Text strong className='cvat-team-analytics-card-title'>{title}</Text>
                {hasSubtitle ? (
                    <Text
                        type='secondary'
                        className={`cvat-team-analytics-card-subtitle${subtitleClassName ? ` ${subtitleClassName}` : ''}`}
                    >
                        {subtitle}
                    </Text>
                ) : null}
            </div>
            {action}
        </div>
    );
}

export default CardHeader;
