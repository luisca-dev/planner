import { Sidebar } from '../components/Sidebar.js';
import { Calendar } from '../components/Calendar.js';
import { EventModal } from '../components/EventModal.js';
import { db } from '../services/db.js';

export function CalendarPage() {
    const container = document.createElement('div');
    container.className = "flex flex-col md:flex-row h-screen overflow-hidden";

    // Components instances
    let calendarComponent;

    // Logic for Event Modal
    const handleSaveEvent = async (data) => {
        const doc = {
            _id: data.id || new Date().toISOString(),
            title: data.title,
            departmentId: data.dept,
            start: data.start,
            end: data.end || data.start,
            allDay: data.allDay,
            description: data.desc,
            budget: data.budget
        };
        if (data.rev) doc._rev = data.rev;

        try {
            await db.put(doc);
            if(calendarComponent) calendarComponent.refreshEvents();
        } catch (err) {
            console.error("Error saving event", err);
            alert("Error al guardar");
        }
    };

    const handleDeleteEvent = async (id, rev) => {
        if (!confirm("¿Seguro que deseas eliminar esta actividad?")) return;
        try {
            await db.remove(id, rev);
            if(calendarComponent) calendarComponent.refreshEvents();
        } catch (err) {
            console.error("Error deleting event", err);
        }
    };

    const eventModal = EventModal(
        null, // onClose handled internally
        handleSaveEvent,
        handleDeleteEvent
    );
    document.body.appendChild(eventModal); // Append modal to body to ensure it's above everything

    // Sidebar Logic
    const handleFilterChange = () => {
        if(calendarComponent) calendarComponent.refreshEvents();
    };

    const sidebar = Sidebar(handleFilterChange, null);

    // Calendar Logic
    const handleEventClick = (info) => {
        const e = info.event;
        const props = e.extendedProps;
        const data = {
            id: e.id,
            rev: props._rev,
            title: e.title,
            dept: props.departmentId,
            desc: props.description,
            budget: props.budget,
            allDay: e.allDay,
            start: e.allDay ? e.startStr : toDatetimeLocal(e.start),
            end: e.allDay ? (e.endStr || e.startStr) : (e.end ? toDatetimeLocal(e.end) : toDatetimeLocal(e.start))
        };
        eventModal.open(data);
    };

    const handleDateSelect = (info) => {
        const isAllDay = info.allDay;
        const data = {
            allDay: isAllDay,
            start: isAllDay ? info.startStr : toDatetimeLocal(info.start),
            end: isAllDay ? (info.endStr ? info.endStr : info.startStr) : (info.end ? toDatetimeLocal(info.end) : toDatetimeLocal(info.start))
        };
        eventModal.open(data);
    };

    calendarComponent = Calendar(handleEventClick, handleDateSelect);

    // Mobile Header
    const mobileHeader = document.createElement('div');
    mobileHeader.className = "md:hidden bg-indigo-700 text-white p-4 flex justify-between items-center shadow";
    mobileHeader.innerHTML = `
        <span class="font-bold">Planificación Unificada</span>
        <button id="mobile-add-btn" class="bg-white text-indigo-700 p-1 rounded-full">
            <i class="ph ph-plus text-xl"></i>
        </button>
    `;
    mobileHeader.querySelector('#mobile-add-btn').onclick = () => {
         const now = new Date();
         const data = {
             allDay: false,
             start: toDatetimeLocal(now),
             end: toDatetimeLocal(new Date(now.getTime() + 3600000))
         };
         eventModal.open(data);
    };

    // Mobile Floating Button
    const fab = document.createElement('button');
    fab.className = "md:hidden absolute bottom-6 right-6 bg-indigo-600 text-white p-4 rounded-full shadow-lg hover:bg-indigo-700 focus:outline-none z-10 transition-transform hover:scale-110 active:scale-95";
    fab.innerHTML = '<i class="ph ph-plus text-2xl"></i>';
    fab.onclick = () => {
         const now = new Date();
         const data = {
             allDay: false,
             start: toDatetimeLocal(now),
             end: toDatetimeLocal(new Date(now.getTime() + 3600000))
         };
         eventModal.open(data);
    };

    // Layout Assembly
    // Note: Sidebar is hidden on mobile by default styles (w-full md:w-72), but actually it is shown as w-full on mobile.
    // The original layout had the sidebar as w-full md:w-72.
    // We might need a way to toggle sidebar on mobile or just keep it as is (stacked).
    // The original layout was:
    // <body class="... flex flex-col md:flex-row ...">
    //   <div class="sidebar ...">
    //   <div class="main ...">

    // Mobile handling: In original, Sidebar is visible on top on mobile?
    // "w-full md:w-72 ... flex flex-col h-auto md:h-full"
    // Yes, it takes full width and auto height on mobile.

    container.appendChild(sidebar);

    const mainContent = document.createElement('div');
    mainContent.className = "flex-1 flex flex-col relative h-full overflow-hidden";
    mainContent.appendChild(mobileHeader);
    mainContent.appendChild(calendarComponent);
    mainContent.appendChild(fab);

    container.appendChild(mainContent);

    // Clean up modal when page changes (not really needed for SPA if we reuse root, but good practice)
    // Here we attached to body, so we might want to remove it on unmount if we had a lifecycle.
    // For now, checking if modal already exists in body?
    // Since we create a new instance of page every route, we might duplicate modals in body.
    // Fix: Attach modal to container instead of body?
    // If attached to container, it will be removed when container is removed.
    // But fixed positioning relative to viewport works better if direct child of body usually,
    // but `fixed` works regardless of parent unless parent has transform.
    // Let's attach to container to avoid memory leaks / duplicates.
    // container.appendChild(eventModal); // But it has 'fixed inset-0', should work.

    // Re-attaching to container to ensure cleanup
    if (document.body.contains(eventModal)) {
        document.body.removeChild(eventModal);
    }
    container.appendChild(eventModal);

    return container;
}

function toDatetimeLocal(date) {
    const d = new Date(date);
    d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
    return d.toISOString().slice(0, 16);
}
