import { db } from '../services/db.js';
import { getDepartments, getActiveFilters } from '../services/store.js';

export function Calendar(onEventClick, onDateSelect) {
    const container = document.createElement('div');
    container.className = "flex-1 p-2 md:p-6 overflow-hidden relative";

    container.innerHTML = `
        <div class="bg-white rounded-xl shadow-lg h-full p-2 md:p-4 text-sm md:text-base relative z-0">
            <div id='calendar' class="h-full"></div>
        </div>
    `;

    // We need to wait for the element to be in the DOM to initialize FullCalendar
    setTimeout(async () => {
        const calendarEl = container.querySelector('#calendar');
        const calendar = new FullCalendar.Calendar(calendarEl, {
            initialView: 'dayGridMonth',
            locale: 'es',
            headerToolbar: {
                left: 'prev,next today',
                center: 'title',
                right: 'dayGridMonth,timeGridWeek,listMonth'
            },
            buttonText: {
                today: 'Hoy',
                month: 'Mes',
                week: 'Semana',
                day: 'Día',
                list: 'Agenda'
            },
            navLinks: true,
            editable: true,
            selectable: true,
            dayMaxEvents: true,
            select: onDateSelect,
            eventClick: onEventClick,
            eventDrop: async function(info) {
                const e = info.event;
                try {
                    const doc = await db.get(e.id);
                    doc.start = e.startStr;
                    doc.end = e.endStr || e.startStr;
                    doc.allDay = e.allDay;
                    await db.put(doc);
                } catch (err) {
                    console.error(err);
                    info.revert();
                }
            }
        });

        calendar.render();

        // Expose method to refresh events
        container.refreshEvents = async () => {
            try {
                const result = await db.allDocs({ include_docs: true });
                const departments = getDepartments();
                const activeFilters = getActiveFilters();

                const events = result.rows.map(row => {
                    const doc = row.doc;
                    const dept = departments.find(d => d.id === doc.departmentId) || departments[0];
                    return {
                        id: doc._id,
                        title: doc.title,
                        start: doc.start,
                        end: doc.end,
                        allDay: doc.allDay,
                        backgroundColor: dept ? dept.color : '#999',
                        borderColor: dept ? dept.color : '#999',
                        extendedProps: {
                            departmentId: doc.departmentId,
                            description: doc.description,
                            budget: doc.budget,
                            _rev: doc._rev
                        }
                    };
                }).filter(e => activeFilters.includes(e.extendedProps.departmentId));

                calendar.removeAllEvents();
                calendar.addEventSource(events);

                // Expose all events for conflict checking
                container.allEventsCache = events;
            } catch (err) {
                console.error('Error cargando eventos', err);
            }
        };

        container.refreshEvents();
    }, 0);

    return container;
}
