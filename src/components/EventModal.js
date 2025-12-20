import { db } from '../services/db.js';
import { getDepartments } from '../services/store.js';

export function EventModal(onClose, onSave, onDelete) {
    const modal = document.createElement('div');
    modal.className = "fixed inset-0 z-50 overflow-y-auto hidden";
    modal.setAttribute('aria-labelledby', 'modal-title');
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');

    modal.innerHTML = `
        <div class="flex items-end justify-center min-h-screen pt-4 px-4 pb-20 text-center sm:block sm:p-0">
            <div class="fixed inset-0 bg-gray-600 bg-opacity-75 transition-opacity backdrop-blur-sm" id="modal-backdrop"></div>
            <span class="hidden sm:inline-block sm:align-middle sm:h-screen" aria-hidden="true">&#8203;</span>
            <div class="inline-block align-bottom bg-white rounded-lg px-4 pt-5 pb-4 text-left overflow-hidden shadow-xl transform transition-all sm:my-8 sm:align-middle sm:max-w-lg sm:w-full sm:p-6">

                <div class="absolute top-0 right-0 pt-4 pr-4">
                    <button type="button" class="bg-white rounded-md text-gray-400 hover:text-gray-500 focus:outline-none" id="btn-close-x">
                        <span class="sr-only">Cerrar</span>
                        <i class="ph ph-x text-xl"></i>
                    </button>
                </div>

                <div class="sm:flex sm:items-start w-full">
                    <div class="mx-auto flex-shrink-0 flex items-center justify-center h-12 w-12 rounded-full bg-indigo-100 sm:mx-0 sm:h-10 sm:w-10">
                        <i class="ph ph-calendar-plus text-indigo-600 text-xl"></i>
                    </div>

                    <div class="mt-3 text-center sm:mt-0 sm:ml-4 sm:text-left w-full">
                        <h3 class="text-lg leading-6 font-medium text-gray-900" id="modal-title">
                            Gestionar Actividad
                        </h3>

                        <form id="eventForm" class="mt-4 space-y-4">
                            <input type="hidden" id="eventId">
                            <input type="hidden" id="eventRev">

                            <div>
                                <label class="block text-sm font-medium text-gray-700 text-left">Título de la Actividad</label>
                                <input type="text" id="eventTitle" required class="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm p-2 border" placeholder="Ej: Día del Conquistador">
                            </div>

                            <div>
                                <label class="block text-sm font-medium text-gray-700 text-left">Departamento</label>
                                <select id="eventDept" class="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm p-2 border">
                                    <!-- Options llenados por JS -->
                                </select>
                            </div>

                            <div class="grid grid-cols-2 gap-4">
                                <div>
                                    <label class="block text-sm font-medium text-gray-700 text-left">Inicio</label>
                                    <input type="datetime-local" id="eventStart" required class="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm p-2 border">
                                </div>
                                <div>
                                    <label class="block text-sm font-medium text-gray-700 text-left">Fin</label>
                                    <input type="datetime-local" id="eventEnd" class="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm p-2 border">
                                </div>
                            </div>

                            <div class="flex items-center">
                                <input id="eventAllDay" type="checkbox" class="h-4 w-4 text-indigo-600 focus:ring-indigo-500 border-gray-300 rounded">
                                <label for="eventAllDay" class="ml-2 block text-sm text-gray-900">Actividad de todo el día</label>
                            </div>

                            <div>
                                <label class="block text-sm font-medium text-gray-700 text-left">Presupuesto Estimado</label>
                                <div class="relative mt-1 rounded-md shadow-sm">
                                    <div class="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
                                        <span class="text-gray-500 sm:text-sm">$</span>
                                    </div>
                                    <input type="number" id="eventBudget" class="block w-full rounded-md border-gray-300 pl-7 focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm p-2 border" placeholder="0.00" step="0.01">
                                </div>
                            </div>

                            <div>
                                <label class="block text-sm font-medium text-gray-700 text-left">Notas / Detalles</label>
                                <textarea id="eventDesc" rows="3" class="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm p-2 border" placeholder="Lugar, responsable..."></textarea>
                            </div>

                            <div id="conflictAlert" class="hidden bg-yellow-50 border-l-4 border-yellow-400 p-4 text-left">
                                <div class="flex">
                                    <div class="flex-shrink-0">
                                        <i class="ph ph-warning text-yellow-400"></i>
                                    </div>
                                    <div class="ml-3">
                                        <p class="text-sm text-yellow-700 font-bold" id="conflictText"></p>
                                    </div>
                                </div>
                            </div>

                            <div class="mt-5 sm:mt-6 sm:grid sm:grid-cols-2 sm:gap-3 sm:grid-flow-row-dense">
                                <button type="submit" class="w-full inline-flex justify-center rounded-md border border-transparent shadow-sm px-4 py-2 bg-indigo-600 text-base font-medium text-white hover:bg-indigo-700 focus:outline-none sm:col-start-2 sm:text-sm">
                                    <i class="ph ph-floppy-disk mr-2 text-lg"></i> Guardar
                                </button>
                                <button type="button" id="btnDelete" class="hidden w-full inline-flex justify-center rounded-md border border-transparent shadow-sm px-4 py-2 bg-red-600 text-base font-medium text-white hover:bg-red-700 focus:outline-none sm:mt-0 sm:col-start-1 sm:text-sm">
                                    <i class="ph ph-trash mr-2 text-lg"></i> Eliminar
                                </button>
                                <button type="button" id="btnCancel" class="w-full inline-flex justify-center rounded-md border border-gray-300 shadow-sm px-4 py-2 bg-white text-base font-medium text-gray-700 hover:bg-gray-50 focus:outline-none sm:mt-0 sm:col-start-1 sm:text-sm">
                                    Cancelar
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            </div>
        </div>
    `;

    // Event Handlers
    const close = () => {
        modal.classList.add('hidden');
        if (onClose) onClose();
    };

    modal.querySelector('#modal-backdrop').onclick = close;
    modal.querySelector('#btn-close-x').onclick = close;
    modal.querySelector('#btnCancel').onclick = close;

    modal.querySelector('#eventForm').onsubmit = async (e) => {
        e.preventDefault();
        const data = {
            id: modal.querySelector('#eventId').value,
            rev: modal.querySelector('#eventRev').value,
            title: modal.querySelector('#eventTitle').value,
            dept: modal.querySelector('#eventDept').value,
            start: modal.querySelector('#eventStart').value,
            end: modal.querySelector('#eventEnd').value,
            allDay: modal.querySelector('#eventAllDay').checked,
            budget: modal.querySelector('#eventBudget').value,
            desc: modal.querySelector('#eventDesc').value
        };
        await onSave(data);
        close();
    };

    modal.querySelector('#btnDelete').onclick = async () => {
        const id = modal.querySelector('#eventId').value;
        const rev = modal.querySelector('#eventRev').value;
        await onDelete(id, rev);
        close();
    };

    // Helper functions exposed to the parent
    modal.open = (eventData = null) => {
        const departments = getDepartments();
        const select = modal.querySelector('#eventDept');
        select.innerHTML = '';
        departments.forEach(d => {
            const option = document.createElement('option');
            option.value = d.id;
            option.textContent = d.name;
            select.appendChild(option);
        });

        // Reset form
        modal.querySelector('#eventForm').reset();
        modal.querySelector('#btnDelete').classList.add('hidden');
        modal.querySelector('#btnCancel').classList.remove('hidden');

        if (eventData) {
            // Edit mode
            modal.querySelector('#eventId').value = eventData.id || '';
            modal.querySelector('#eventRev').value = eventData.rev || '';
            modal.querySelector('#eventTitle').value = eventData.title || '';
            modal.querySelector('#eventDept').value = eventData.dept || departments[0].id;
            modal.querySelector('#eventDesc').value = eventData.desc || '';
            modal.querySelector('#eventBudget').value = eventData.budget || '';
            modal.querySelector('#eventAllDay').checked = eventData.allDay;

            // Handle Dates
            toggleDateInputs(eventData.allDay);
            modal.querySelector('#eventStart').value = eventData.start;
            modal.querySelector('#eventEnd').value = eventData.end;

            if (eventData.id) {
                modal.querySelector('#btnDelete').classList.remove('hidden');
                modal.querySelector('#btnCancel').classList.add('hidden');
            }
        } else {
             toggleDateInputs(false);
        }

        modal.classList.remove('hidden');
    };

    function toggleDateInputs(isAllDay) {
        const startInput = modal.querySelector('#eventStart');
        const endInput = modal.querySelector('#eventEnd');
        if (isAllDay) {
            startInput.type = 'date';
            endInput.type = 'date';
        } else {
            startInput.type = 'datetime-local';
            endInput.type = 'datetime-local';
        }
    }

    modal.querySelector('#eventAllDay').addEventListener('change', function(e) {
        const isAllDay = e.target.checked;
        const startInput = modal.querySelector('#eventStart');
        const endInput = modal.querySelector('#eventEnd');
        let currentStart = startInput.value;
        let currentEnd = endInput.value;

        toggleDateInputs(isAllDay);

        if (isAllDay) {
            if(currentStart.includes('T')) startInput.value = currentStart.split('T')[0];
            if(currentEnd.includes('T')) endInput.value = currentEnd.split('T')[0];
        } else {
            if(currentStart && !currentStart.includes('T')) startInput.value = currentStart + 'T09:00';
            if(currentEnd && !currentEnd.includes('T')) endInput.value = currentEnd + 'T10:00';
        }
    });

    return modal;
}
