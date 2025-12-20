import React, { createContext, useContext, useState, useEffect } from 'react';

const AppContext = createContext();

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

export function AppProvider({ children }) {
    const [departments, setDepartments] = useState([]);
    const [activeFilters, setActiveFilters] = useState([]);

    // Load initial data
    useEffect(() => {
        const custom = JSON.parse(localStorage.getItem('iasd_custom_depts') || '[]');
        const allDepts = [...DEFAULT_DEPARTMENTS, ...custom];
        setDepartments(allDepts);
        setActiveFilters(allDepts.map(d => d.id));
    }, []);

    const saveCustomDepartment = (name, color) => {
        const id = 'custom_' + Date.now();
        const newDept = { id, name, color };

        const custom = JSON.parse(localStorage.getItem('iasd_custom_depts') || '[]');
        const newCustom = [...custom, newDept];
        localStorage.setItem('iasd_custom_depts', JSON.stringify(newCustom));

        setDepartments(prev => [...prev, newDept]);
        setActiveFilters(prev => [...prev, id]); // Auto-enable new filter
    };

    const deleteCustomDepartment = (id) => {
        const custom = JSON.parse(localStorage.getItem('iasd_custom_depts') || '[]');
        const newCustom = custom.filter(d => d.id !== id);
        localStorage.setItem('iasd_custom_depts', JSON.stringify(newCustom));

        setDepartments(prev => prev.filter(d => d.id !== id));
        setActiveFilters(prev => prev.filter(fid => fid !== id));
    };

    const toggleFilter = (id) => {
        setActiveFilters(prev =>
            prev.includes(id) ? prev.filter(f => f !== id) : [...prev, id]
        );
    };

    const toggleAllFilters = () => {
        if (activeFilters.length === departments.length) {
            setActiveFilters([]);
        } else {
            setActiveFilters(departments.map(d => d.id));
        }
    };

    return (
        <AppContext.Provider value={{
            departments,
            activeFilters,
            saveCustomDepartment,
            deleteCustomDepartment,
            toggleFilter,
            toggleAllFilters
        }}>
            {children}
        </AppContext.Provider>
    );
}

export function useApp() {
    return useContext(AppContext);
}
