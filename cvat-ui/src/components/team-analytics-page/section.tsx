// Copyright (C) CVAT.ai Corporation
//
// SPDX-License-Identifier: MIT

// The overview's headed sections and the strip that leads to them. Every section's title and default
// description live in SECTIONS, in the order the page shows them.

import React from 'react';

export type SectionId = 'summary' | 'time' | 'people' | 'keyboard' | 'trends' | 'details';

export interface SectionInfo {
    id: SectionId;
    title: string;
    description: string;
}

export const SECTIONS: readonly SectionInfo[] = [
    {
        id: 'summary',
        title: 'Итоги периода',
        description: 'Сколько людей работало, сколько сделано и как рабочее время легло на дни',
    },
    {
        id: 'time',
        title: 'На что уходит время',
        description: 'Какие операции забирают рабочее время, сколько объектов они дают и как быстро',
    },
    {
        id: 'people',
        title: 'Кто и где работал',
        description: 'Где сосредоточено рабочее время.',
    },
    {
        id: 'keyboard',
        title: 'Клавиатура и мышь',
        description: 'Действия горячими клавишами в сравнении с действиями мышью по элементам управления',
    },
    {
        id: 'trends',
        title: 'Динамика',
        description: 'Последние 12 недель, независимо от выбранного выше периода',
    },
    {
        id: 'details',
        title: 'Подробности',
        description: 'Отсортировано по рабочему времени',
    },
];

// the trends section's description for the month step
export const TRENDS_MONTHS_DESCRIPTION = 'Последние 12 месяцев, независимо от выбранного выше периода';

// the second sentence of the people section's description, only when a row can be picked
export const PICK_ROW_HINT = 'Выберите строку, чтобы отфильтровать всю страницу.';

export function sectionInfo(id: SectionId): SectionInfo {
    return SECTIONS.find((section) => section.id === id) as SectionInfo;
}

// the id of a section's element on the page
export function sectionElementId(id: SectionId): string {
    return `cvat-team-analytics-section-${id}`;
}

interface SectionProps {
    id: SectionId;
    // replaces the default description of SECTIONS
    description?: React.ReactNode;
    // controls at the right of the section header (the controls of a one-card section)
    actions?: React.ReactNode;
    // added to the section's classes (a one-card section's former root class)
    className?: string;
    // figures for a new selection are loading: dimmed, aria-busy; not given: no aria-busy at all
    busy?: boolean;
    children?: React.ReactNode;
}

// One headed section: the title and description, the optional actions, and the cards below on the 12-column
// grid of the section body. Its title names it (a region a screen reader can move to); it takes focus only from
// the strip (tabIndex -1), so Tab goes on from there into the section.
export function Section({
    id, description, actions = null, className, busy, children = null,
}: SectionProps): JSX.Element {
    const info = sectionInfo(id);
    const titleId = `${sectionElementId(id)}-title`;
    const classes = ['cvat-team-analytics-section', `cvat-team-analytics-section-${id}`];
    if (className) classes.push(className);
    if (busy) classes.push('cvat-team-analytics-pending');
    return (
        <section
            className={classes.join(' ')}
            id={sectionElementId(id)}
            aria-labelledby={titleId}
            aria-busy={busy}
            tabIndex={-1}
        >
            <header className='cvat-team-analytics-section-header'>
                <div className='cvat-team-analytics-section-heading'>
                    <h2 className='cvat-team-analytics-section-title' id={titleId}>{info.title}</h2>
                    <p className='cvat-team-analytics-section-description'>{description ?? info.description}</p>
                </div>
                {actions ? <div className='cvat-team-analytics-section-actions'>{actions}</div> : null}
            </header>
            <div className='cvat-team-analytics-section-body'>{children}</div>
        </section>
    );
}

// Brings a section into view and moves focus to it, so that the next Tab goes on inside the section; the page
// address does not change. jsdom has no scrollIntoView.
function scrollToSection(owner: Document, id: SectionId): void {
    const element = owner.getElementById(sectionElementId(id));
    if (!element) return;
    if (typeof element.scrollIntoView === 'function') element.scrollIntoView({ block: 'start' });
    if (typeof element.focus === 'function') element.focus({ preventScroll: true });
}

// The strip under the filter row: one quiet button per section on the page, in the page's order.
export function SectionNav({ sections }: { sections: readonly SectionId[] }): JSX.Element | null {
    const shown = SECTIONS.filter((section) => sections.includes(section.id));
    if (!shown.length) return null;
    return (
        <nav className='cvat-team-analytics-section-nav' aria-label='Разделы'>
            <span className='cvat-team-analytics-section-nav-label' aria-hidden>Разделы</span>
            {shown.map((section) => (
                <button
                    key={section.id}
                    type='button'
                    className='cvat-team-analytics-section-nav-button'
                    onClick={(event) => scrollToSection(event.currentTarget.ownerDocument, section.id)}
                >
                    {section.title}
                </button>
            ))}
        </nav>
    );
}

export default Section;
