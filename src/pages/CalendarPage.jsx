import React, { useState, useEffect } from 'react';
import { Sidebar } from '../components/Sidebar';
import { Calendar } from '../components/Calendar';
import { EventModal } from '../components/EventModal';
import { DepartmentModal } from '../components/DepartmentModal';
import { db } from '../services/db';
import { Plus } from '@phosphor-icons/react';

export function CalendarPage() {
    const [events, setEvents] = useState([]);
    const [isEventModalOpen, setIsEventModalOpen] = useState(false);
    const [isDeptModalOpen, setIsDeptModalOpen] = useState(false);
    const [selectedEvent, setSelectedEvent] = useState(null);

    const loadEvents = async () => {
        try {
            const result = await db.allDocs({ include_docs: true });
            const loadedEvents = result.rows.map(row => {
                const doc = row.doc;
                return {
                    id: doc._id,
                    title: doc.title,
                    start: doc.start,
                    end: doc.end,
                    allDay: doc.allDay,
                    extendedProps: {
                        departmentId: doc.departmentId,
                        description: doc.description,
                        budget: doc.budget,
                        _rev: doc._rev
                    }
                };
            });
            setEvents(loadedEvents);
        } catch (err) {
            console.error('Error loading events', err);
        }
    };

    useEffect(() => {
        loadEvents();
    }, []);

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
            await loadEvents();
            setIsEventModalOpen(false);
        } catch (err) {
            console.error("Error saving event", err);
            alert("Error al guardar");
        }
    };

    const handleDeleteEvent = async (id, rev) => {
        if (!confirm("¿Seguro que deseas eliminar esta actividad?")) return;
        try {
            await db.remove(id, rev);
            await loadEvents();
            setIsEventModalOpen(false);
        } catch (err) {
            console.error("Error deleting event", err);
        }
    };

    const handleDateSelect = (info) => {
        const isAllDay = info.allDay;
        // FullCalendar provides ISO strings for startStr and endStr
        setSelectedEvent({
            allDay: isAllDay,
            start: isAllDay ? info.startStr : toDatetimeLocal(info.start),
            end: isAllDay ? (info.endStr || info.startStr) : (info.end ? toDatetimeLocal(info.end) : toDatetimeLocal(info.start))
        });
        setIsEventModalOpen(true);
    };

    const handleEventClick = (info) => {
        const e = info.event;
        const props = e.extendedProps;
        setSelectedEvent({
            id: e.id,
            rev: props._rev,
            title: e.title,
            dept: props.departmentId,
            desc: props.description,
            budget: props.budget,
            allDay: e.allDay,
            start: e.allDay ? e.startStr : toDatetimeLocal(e.start),
            end: e.allDay ? (e.endStr || e.startStr) : (e.end ? toDatetimeLocal(e.end) : toDatetimeLocal(e.start))
        });
        setIsEventModalOpen(true);
    };

    const openNewEventModal = () => {
         const now = new Date();
         setSelectedEvent({
             allDay: false,
             start: toDatetimeLocal(now),
             end: toDatetimeLocal(new Date(now.getTime() + 3600000))
         });
         setIsEventModalOpen(true);
    };

    return (
        <div className="flex flex-col md:flex-row h-screen overflow-hidden">
            <Sidebar onOpenDeptModal={() => setIsDeptModalOpen(true)} />

            <div className="flex-1 flex flex-col relative h-full overflow-hidden">
                {/* Mobile Header */}
                <div className="md:hidden bg-indigo-700 text-white p-4 flex justify-between items-center shadow">
                    <span className="font-bold">Planificación Unificada</span>
                    <button onClick={openNewEventModal} className="bg-white text-indigo-700 p-1 rounded-full">
                        <Plus size={20} />
                    </button>
                </div>

                <Calendar
                    events={events}
                    setEvents={setEvents}
                    onDateSelect={handleDateSelect}
                    onEventClick={handleEventClick}
                />

                {/* Mobile FAB */}
                <button
                    onClick={openNewEventModal}
                    className="md:hidden absolute bottom-6 right-6 bg-indigo-600 text-white p-4 rounded-full shadow-lg hover:bg-indigo-700 focus:outline-none z-10 transition-transform hover:scale-110 active:scale-95"
                >
                    <Plus size={24} />
                </button>
            </div>

            <EventModal
                isOpen={isEventModalOpen}
                onClose={() => setIsEventModalOpen(false)}
                eventData={selectedEvent}
                onSave={handleSaveEvent}
                onDelete={handleDeleteEvent}
                allEvents={events}
            />

            <DepartmentModal
                isOpen={isDeptModalOpen}
                onClose={() => setIsDeptModalOpen(false)}
            />
        </div>
    );
}

function toDatetimeLocal(date) {
    const d = new Date(date);
    d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
    return d.toISOString().slice(0, 16);
}
