import { getDepartments, getActiveFilters, toggleFilter, toggleAllFilters } from '../services/store.js';

export function Sidebar(onFilterChange, onOpenDeptModal) {
    const container = document.createElement('div');
    container.className = "w-full md:w-72 bg-white shadow-xl z-20 flex flex-col h-auto md:h-full border-r border-gray-200";

    const header = `
        <div class="p-5 bg-indigo-700 text-white shadow-md">
            <h1 class="text-xl font-bold flex items-center gap-2">
                <i class="ph ph-calendar-check text-2xl"></i>
                Plan IASD
            </h1>
            <p class="text-xs text-indigo-200 mt-1">Gestión de Mayordomía</p>
        </div>
    `;

    const filtersSection = document.createElement('div');
    filtersSection.className = "p-4 flex-1 overflow-y-auto no-scrollbar";

    // Header section for filters
    const filterHeader = document.createElement('div');
    filterHeader.className = "flex items-center justify-between mb-4";
    filterHeader.innerHTML = `
        <h2 class="text-xs font-bold text-gray-500 uppercase tracking-wider flex items-center gap-2">
            <i class="ph ph-funnel"></i> Deptos.
        </h2>
        <div class="flex gap-3 text-xs">
            <a href="#/settings" class="text-indigo-600 hover:text-indigo-800 font-bold flex items-center gap-1">
                <i class="ph ph-gear text-sm"></i> Config
            </a>
            <button id="toggle-all-btn" class="text-gray-500 hover:text-gray-800 underline">
                Invertir
            </button>
        </div>
    `;

    // Dept filters list
    const filtersList = document.createElement('div');
    filtersList.className = "space-y-2";
    filtersList.id = "dept-filters";

    const renderFilters = () => {
        filtersList.innerHTML = '';
        const departments = getDepartments();
        const activeFilters = getActiveFilters();

        departments.forEach(d => {
            const div = document.createElement('div');
            div.className = `flex items-center p-2 rounded cursor-pointer transition-colors hover:bg-gray-100 group`;
            const isActive = activeFilters.includes(d.id);
            div.style.opacity = isActive ? '1' : '0.5';

            div.innerHTML = `
                <div class="w-4 h-4 rounded-full mr-3 border border-gray-200 shadow-sm flex-shrink-0" style="background-color: ${d.color}"></div>
                <span class="text-sm font-medium text-gray-700 truncate flex-1">${d.name}</span>
                <i class="ph ph-check-circle text-green-500 ${isActive ? '' : 'hidden'} ml-2"></i>
            `;

            div.onclick = () => {
                toggleFilter(d.id);
                renderFilters();
                if (onFilterChange) onFilterChange();
            };

            filtersList.appendChild(div);
        });
    };

    filterHeader.querySelector('#toggle-all-btn').onclick = () => {
        toggleAllFilters();
        renderFilters();
        if (onFilterChange) onFilterChange();
    };

    renderFilters();

    const footer = `
        <div class="p-4 bg-gray-50 border-t text-center">
            <p class="text-xs text-gray-400">Datos guardados localmente (PouchDB)</p>
        </div>
    `;

    container.innerHTML = header;
    filtersSection.appendChild(filterHeader);
    filtersSection.appendChild(filtersList);
    container.appendChild(filtersSection);
    container.insertAdjacentHTML('beforeend', footer);

    return container;
}
