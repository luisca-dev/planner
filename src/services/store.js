const DEFAULT_DEPARTMENTS = [
    { id: 'ancianos', name: 'Ancianos / Pastoral', color: '#4b5563' },
    { id: 'es', name: 'Escuela Sabática', color: '#2563eb' },
    { id: 'min_personal', name: 'Min. Personal', color: '#dc2626' },
    { id: 'ja', name: 'Sociedad de Jóvenes (JA)', color: '#16a34a' },
    { id: 'conquistadores', name: 'Conquistadores', color: '#ca8a04' },
    { id: 'aventureros', name: 'Aventureros', color: '#ea580c' },
    { id: 'dorcas', name: 'Dorcas / ANC', color: '#9333ea' },
    { id: 'mayordomia', name: 'Mayordomía', color: '#854d0e' },
    { id: 'comunicacion', name: 'Comunicación', color: '#0891b2' },
    { id: 'musica', name: 'Min. Música', color: '#db2777' },
    { id: 'ninos', name: 'Min. del Niño', color: '#14b8a6' },
];

let departments = [];
let activeFilters = [];

export function loadDepartments() {
    const custom = JSON.parse(localStorage.getItem('iasd_custom_depts') || '[]');
    departments = [...DEFAULT_DEPARTMENTS, ...custom];
    if (activeFilters.length === 0) {
        activeFilters = departments.map(d => d.id);
    }
    return departments;
}

export function getDepartments() {
    return departments;
}

export function saveCustomDepartment(name, color) {
    const id = 'custom_' + Date.now();
    const newDept = { id, name, color };

    const custom = JSON.parse(localStorage.getItem('iasd_custom_depts') || '[]');
    custom.push(newDept);
    localStorage.setItem('iasd_custom_depts', JSON.stringify(custom));

    departments.push(newDept);
    activeFilters.push(id);

    return newDept;
}

export function deleteCustomDepartment(id) {
    let custom = JSON.parse(localStorage.getItem('iasd_custom_depts') || '[]');
    custom = custom.filter(d => d.id !== id);
    localStorage.setItem('iasd_custom_depts', JSON.stringify(custom));

    loadDepartments(); // Reload to refresh state
}

export function getActiveFilters() {
    return activeFilters;
}

export function setActiveFilters(filters) {
    activeFilters = filters;
}

export function toggleFilter(deptId) {
    if (activeFilters.includes(deptId)) {
        activeFilters = activeFilters.filter(id => id !== deptId);
    } else {
        activeFilters.push(deptId);
    }
    return activeFilters;
}

export function toggleAllFilters() {
    if (activeFilters.length === departments.length) {
        activeFilters = [];
    } else {
        activeFilters = departments.map(d => d.id);
    }
    return activeFilters;
}
