import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { X, CalendarPlus, FloppyDisk, Trash, Warning } from '@phosphor-icons/react';

export function EventModal({ isOpen, onClose, eventData, onSave, onDelete, allEvents }) {
    const { departments } = useApp();
    const [formData, setFormData] = useState({
        title: '',
        dept: '',
        start: '',
        end: '',
        allDay: false,
        budget: '',
        desc: ''
    });
    const [conflicts, setConflicts] = useState([]);

    useEffect(() => {
        if (isOpen && eventData) {
            setFormData({
                id: eventData.id || '',
                rev: eventData.rev || '',
                title: eventData.title || '',
                dept: eventData.dept || (departments[0]?.id || ''),
                start: eventData.start || '',
                end: eventData.end || '',
                allDay: eventData.allDay || false,
                budget: eventData.budget || '',
                desc: eventData.desc || ''
            });
        } else if (isOpen) {
             // Default state if no data provided (shouldn't happen with current logic)
             setFormData(prev => ({ ...prev, dept: departments[0]?.id }));
        }
    }, [isOpen, eventData, departments]);

    // Conflict detection
    useEffect(() => {
        if (!isOpen || !formData.start) {
            setConflicts([]);
            return;
        }

        const currentId = formData.id;
        const startStr = formData.start;
        const endStr = formData.end;

        let newStart, newEnd;
        // Simple parsing assuming ISO strings in inputs
        if (formData.allDay) {
             // Input type date: YYYY-MM-DD
             newStart = new Date(startStr + 'T00:00').getTime();
             newEnd = endStr ? new Date(endStr + 'T23:59').getTime() : newStart + 86400000;
        } else {
             // Input type datetime-local: YYYY-MM-DDTHH:mm
             newStart = new Date(startStr).getTime();
             newEnd = endStr ? new Date(endStr).getTime() : newStart + 3600000;
        }

        const conflictList = allEvents.filter(e => {
            if (currentId && e.id === currentId) return false;
            let eStart, eEnd;
            if (e.allDay) {
                eStart = new Date(e.startStr + 'T00:00').getTime();
                eEnd = e.endStr ? new Date(e.endStr + 'T23:59').getTime() : eStart + 86400000;
            } else {
                eStart = new Date(e.startStr).getTime();
                eEnd = e.endStr ? new Date(e.endStr).getTime() : eStart + 3600000;
            }
            return (newStart < eEnd && newEnd > eStart);
        });

        setConflicts(conflictList);

    }, [formData.start, formData.end, formData.allDay, formData.id, allEvents, isOpen]);


    if (!isOpen) return null;

    const handleSubmit = (e) => {
        e.preventDefault();
        onSave(formData);
    };

    const handleDateChange = (e, field) => {
        setFormData(prev => ({ ...prev, [field]: e.target.value }));
    };

    const handleAllDayChange = (e) => {
        const isAllDay = e.target.checked;
        setFormData(prev => {
            let { start, end } = prev;
            // Conversion logic
            if (isAllDay) {
                if(start.includes('T')) start = start.split('T')[0];
                if(end.includes('T')) end = end.split('T')[0];
            } else {
                if(start && !start.includes('T')) start = start + 'T09:00';
                if(end && !end.includes('T')) end = end + 'T10:00';
            }
            return { ...prev, allDay: isAllDay, start, end };
        });
    };

    return (
        <div className="fixed inset-0 z-50 overflow-y-auto" aria-labelledby="modal-title" role="dialog" aria-modal="true">
            <div className="flex items-end justify-center min-h-screen pt-4 px-4 pb-20 text-center sm:block sm:p-0">
                <div className="fixed inset-0 bg-gray-600 bg-opacity-75 transition-opacity backdrop-blur-sm" onClick={onClose}></div>
                <span className="hidden sm:inline-block sm:align-middle sm:h-screen" aria-hidden="true">&#8203;</span>
                <div className="inline-block align-bottom bg-white rounded-lg px-4 pt-5 pb-4 text-left overflow-hidden shadow-xl transform transition-all sm:my-8 sm:align-middle sm:max-w-lg sm:w-full sm:p-6">

                    <div className="absolute top-0 right-0 pt-4 pr-4">
                        <button type="button" className="bg-white rounded-md text-gray-400 hover:text-gray-500 focus:outline-none" onClick={onClose}>
                            <span className="sr-only">Cerrar</span>
                            <X size={24} />
                        </button>
                    </div>

                    <div className="sm:flex sm:items-start w-full">
                        <div className="mx-auto flex-shrink-0 flex items-center justify-center h-12 w-12 rounded-full bg-indigo-100 sm:mx-0 sm:h-10 sm:w-10">
                            <CalendarPlus size={24} className="text-indigo-600" />
                        </div>

                        <div className="mt-3 text-center sm:mt-0 sm:ml-4 sm:text-left w-full">
                            <h3 className="text-lg leading-6 font-medium text-gray-900" id="modal-title">
                                Gestionar Actividad
                            </h3>

                            <form onSubmit={handleSubmit} className="mt-4 space-y-4">
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 text-left">Título de la Actividad</label>
                                    <input
                                        type="text"
                                        required
                                        className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm p-2 border"
                                        placeholder="Ej: Día del Conquistador"
                                        value={formData.title}
                                        onChange={e => setFormData({...formData, title: e.target.value})}
                                    />
                                </div>

                                <div>
                                    <label className="block text-sm font-medium text-gray-700 text-left">Departamento</label>
                                    <select
                                        className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm p-2 border"
                                        value={formData.dept}
                                        onChange={e => setFormData({...formData, dept: e.target.value})}
                                    >
                                        {departments.map(d => (
                                            <option key={d.id} value={d.id}>{d.name}</option>
                                        ))}
                                    </select>
                                </div>

                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 text-left">Inicio</label>
                                        <input
                                            type={formData.allDay ? "date" : "datetime-local"}
                                            required
                                            className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm p-2 border"
                                            value={formData.start}
                                            onChange={e => handleDateChange(e, 'start')}
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 text-left">Fin</label>
                                        <input
                                            type={formData.allDay ? "date" : "datetime-local"}
                                            className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm p-2 border"
                                            value={formData.end}
                                            onChange={e => handleDateChange(e, 'end')}
                                        />
                                    </div>
                                </div>

                                <div className="flex items-center">
                                    <input
                                        id="eventAllDay"
                                        type="checkbox"
                                        className="h-4 w-4 text-indigo-600 focus:ring-indigo-500 border-gray-300 rounded"
                                        checked={formData.allDay}
                                        onChange={handleAllDayChange}
                                    />
                                    <label htmlFor="eventAllDay" className="ml-2 block text-sm text-gray-900">Actividad de todo el día</label>
                                </div>

                                <div>
                                    <label className="block text-sm font-medium text-gray-700 text-left">Presupuesto Estimado</label>
                                    <div className="relative mt-1 rounded-md shadow-sm">
                                        <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
                                            <span className="text-gray-500 sm:text-sm">$</span>
                                        </div>
                                        <input
                                            type="number"
                                            className="block w-full rounded-md border-gray-300 pl-7 focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm p-2 border"
                                            placeholder="0.00"
                                            step="0.01"
                                            value={formData.budget}
                                            onChange={e => setFormData({...formData, budget: e.target.value})}
                                        />
                                    </div>
                                </div>

                                <div>
                                    <label className="block text-sm font-medium text-gray-700 text-left">Notas / Detalles</label>
                                    <textarea
                                        rows="3"
                                        className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm p-2 border"
                                        placeholder="Lugar, responsable..."
                                        value={formData.desc}
                                        onChange={e => setFormData({...formData, desc: e.target.value})}
                                    ></textarea>
                                </div>

                                {conflicts.length > 0 && (
                                    <div className="bg-yellow-50 border-l-4 border-yellow-400 p-4 text-left">
                                        <div className="flex">
                                            <div className="flex-shrink-0">
                                                <Warning size={20} className="text-yellow-400" />
                                            </div>
                                            <div className="ml-3">
                                                <p className="text-sm text-yellow-700 font-bold">
                                                    Cruce de horario con: {conflicts.map(c => c.title).slice(0, 3).join(", ")}{conflicts.length > 3 ? '...' : ''}
                                                </p>
                                            </div>
                                        </div>
                                    </div>
                                )}

                                <div className="mt-5 sm:mt-6 sm:grid sm:grid-cols-2 sm:gap-3 sm:grid-flow-row-dense">
                                    <button type="submit" className="w-full inline-flex justify-center rounded-md border border-transparent shadow-sm px-4 py-2 bg-indigo-600 text-base font-medium text-white hover:bg-indigo-700 focus:outline-none sm:col-start-2 sm:text-sm">
                                        <FloppyDisk size={20} className="mr-2" /> Guardar
                                    </button>
                                    {formData.id && (
                                        <button
                                            type="button"
                                            onClick={() => onDelete(formData.id, formData.rev)}
                                            className="w-full inline-flex justify-center rounded-md border border-transparent shadow-sm px-4 py-2 bg-red-600 text-base font-medium text-white hover:bg-red-700 focus:outline-none sm:mt-0 sm:col-start-1 sm:text-sm"
                                        >
                                            <Trash size={20} className="mr-2" /> Eliminar
                                        </button>
                                    )}
                                    {!formData.id && (
                                        <button
                                            type="button"
                                            onClick={onClose}
                                            className="w-full inline-flex justify-center rounded-md border border-gray-300 shadow-sm px-4 py-2 bg-white text-base font-medium text-gray-700 hover:bg-gray-50 focus:outline-none sm:mt-0 sm:col-start-1 sm:text-sm"
                                        >
                                            Cancelar
                                        </button>
                                    )}
                                </div>
                            </form>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
