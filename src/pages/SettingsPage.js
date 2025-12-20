import { getDepartments, saveCustomDepartment, deleteCustomDepartment } from '../services/store.js';
import { DepartmentModal } from '../components/DepartmentModal.js';

export function SettingsPage() {
    const container = document.createElement('div');
    container.className = "min-h-screen bg-gray-50 flex flex-col";

    const header = document.createElement('div');
    header.className = "bg-white shadow";
    header.innerHTML = `
        <div class="max-w-7xl mx-auto py-6 px-4 sm:px-6 lg:px-8 flex justify-between items-center">
            <h1 class="text-3xl font-bold text-gray-900 flex items-center gap-2">
                <a href="#/" class="text-gray-500 hover:text-gray-700">
                    <i class="ph ph-arrow-left"></i>
                </a>
                Configuración
            </h1>
            <button id="btn-add-dept" class="bg-indigo-600 text-white px-4 py-2 rounded-md hover:bg-indigo-700 flex items-center gap-2">
                <i class="ph ph-plus"></i> Nuevo Departamento
            </button>
        </div>
    `;

    const content = document.createElement('div');
    content.className = "max-w-7xl mx-auto py-6 sm:px-6 lg:px-8 w-full";

    const listContainer = document.createElement('div');
    listContainer.className = "bg-white shadow overflow-hidden sm:rounded-md";
    const list = document.createElement('ul');
    list.className = "divide-y divide-gray-200";
    listContainer.appendChild(list);

    const renderList = () => {
        list.innerHTML = '';
        const departments = getDepartments();
        departments.forEach(d => {
            const li = document.createElement('li');
            li.className = "px-4 py-4 sm:px-6 hover:bg-gray-50 flex items-center justify-between";

            const isCustom = d.id.startsWith('custom_');

            li.innerHTML = `
                <div class="flex items-center">
                    <div class="flex-shrink-0 h-10 w-10 rounded-full flex items-center justify-center text-white" style="background-color: ${d.color}">
                        <i class="ph ph-briefcase"></i>
                    </div>
                    <div class="ml-4">
                        <div class="text-sm font-medium text-gray-900">${d.name}</div>
                        <div class="text-sm text-gray-500">ID: ${d.id}</div>
                    </div>
                </div>
                <div>
                     ${isCustom ? `
                        <button class="text-red-600 hover:text-red-900 delete-btn" data-id="${d.id}">
                            <i class="ph ph-trash text-xl"></i>
                        </button>
                     ` : `<span class="text-xs text-gray-400 italic">Predeterminado</span>`}
                </div>
            `;

            if (isCustom) {
                li.querySelector('.delete-btn').onclick = () => {
                    if(confirm(`¿Eliminar ${d.name}?`)) {
                        deleteCustomDepartment(d.id);
                        renderList();
                    }
                };
            }

            list.appendChild(li);
        });
    };

    renderList();
    content.appendChild(listContainer);

    const deptModal = DepartmentModal((name, color) => {
        saveCustomDepartment(name, color);
        renderList();
    });

    // Ensure modal cleanup/attachment
    container.appendChild(deptModal);

    header.querySelector('#btn-add-dept').onclick = () => {
        deptModal.open();
    };

    container.appendChild(header);
    container.appendChild(content);

    return container;
}
