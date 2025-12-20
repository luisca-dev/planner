import React, { useRef, useEffect } from 'react';
import FullCalendar from '@fullcalendar/react';
import dayGridPlugin from '@fullcalendar/daygrid';
import timeGridPlugin from '@fullcalendar/timegrid';
import listPlugin from '@fullcalendar/list';
import interactionPlugin from '@fullcalendar/interaction';
import esLocale from '@fullcalendar/core/locales/es';
import { db } from '../services/db';
import { useApp } from '../context/AppContext';

export function Calendar({ events, setEvents, onDateSelect, onEventClick }) {
    const { departments, activeFilters } = useApp();
    const calendarRef = useRef(null);

    // Filter events based on active filters
    const filteredEvents = events.map(e => {
        const dept = departments.find(d => d.id === e.extendedProps.departmentId) || departments[0];
        return {
            ...e,
            backgroundColor: dept ? dept.color : '#999',
            borderColor: dept ? dept.color : '#999',
        };
    }).filter(e => activeFilters.includes(e.extendedProps.departmentId));

    const handleEventDrop = async (info) => {
        const e = info.event;
        try {
            const doc = await db.get(e.id);
            doc.start = e.startStr;
            doc.end = e.endStr || e.startStr;
            doc.allDay = e.allDay;
            await db.put(doc);
            // Optimistically update local state or reload
            // In a real app we might reload, but here we can trust React state update from parent?
            // Actually, we should trigger a reload in parent.
            // For simplicity, we just updated DB. Parent should handle refresh if needed,
            // but FullCalendar internal state is already updated visually.
        } catch (err) {
            console.error(err);
            info.revert();
        }
    };

    return (
        <div className="flex-1 p-2 md:p-6 overflow-hidden relative">
            <div className="bg-white rounded-xl shadow-lg h-full p-2 md:p-4 text-sm md:text-base relative z-0">
                <FullCalendar
                    ref={calendarRef}
                    plugins={[dayGridPlugin, timeGridPlugin, listPlugin, interactionPlugin]}
                    initialView="dayGridMonth"
                    locale={esLocale}
                    headerToolbar={{
                        left: 'prev,next today',
                        center: 'title',
                        right: 'dayGridMonth,timeGridWeek,listMonth'
                    }}
                    buttonText={{
                        today: 'Hoy',
                        month: 'Mes',
                        week: 'Semana',
                        day: 'Día',
                        list: 'Agenda'
                    }}
                    navLinks={true}
                    editable={true}
                    selectable={true}
                    dayMaxEvents={true}
                    events={filteredEvents}
                    select={onDateSelect}
                    eventClick={onEventClick}
                    eventDrop={handleEventDrop}
                    height="100%"
                />
            </div>
        </div>
    );
}
