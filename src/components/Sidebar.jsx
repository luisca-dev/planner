import React from 'react';
import { useApp } from '../context/AppContext';
import { Link } from 'react-router-dom';
import { CalendarCheck, Funnel, PlusCircle, CheckCircle, Gear } from '@phosphor-icons/react';

export function Sidebar({ onOpenDeptModal }) {
    const { departments, activeFilters, toggleFilter, toggleAllFilters } = useApp();

    return (
        <div className="w-full md:w-72 bg-white shadow-xl z-20 flex flex-col h-auto md:h-full border-r border-gray-200">
            <div className="p-5 bg-indigo-700 text-white shadow-md">
                <h1 className="text-xl font-bold flex items-center gap-2">
                    <CalendarCheck size={32} />
                    Plan IASD
                </h1>
                <p className="text-xs text-indigo-200 mt-1">Gestión de Mayordomía</p>
            </div>

            <div className="p-4 flex-1 overflow-y-auto no-scrollbar">
                <div className="flex items-center justify-between mb-4">
                    <h2 className="text-xs font-bold text-gray-500 uppercase tracking-wider flex items-center gap-2">
                        <Funnel /> Deptos.
                    </h2>
                    <div className="flex gap-3 text-xs">
                        <Link to="/settings" className="text-indigo-600 hover:text-indigo-800 font-bold flex items-center gap-1">
                            <Gear size={16} /> Config
                        </Link>
                        <button onClick={toggleAllFilters} className="text-gray-500 hover:text-gray-800 underline">
                            Invertir
                        </button>
                    </div>
                </div>

                <div className="space-y-2">
                    {departments.map(d => {
                        const isActive = activeFilters.includes(d.id);
                        return (
                            <div
                                key={d.id}
                                onClick={() => toggleFilter(d.id)}
                                className="flex items-center p-2 rounded cursor-pointer transition-colors hover:bg-gray-100 group"
                                style={{ opacity: isActive ? 1 : 0.5 }}
                            >
                                <div
                                    className="w-4 h-4 rounded-full mr-3 border border-gray-200 shadow-sm flex-shrink-0"
                                    style={{ backgroundColor: d.color }}
                                ></div>
                                <span className="text-sm font-medium text-gray-700 truncate flex-1">{d.name}</span>
                                {isActive && <CheckCircle className="text-green-500 ml-2" />}
                            </div>
                        );
                    })}
                </div>
            </div>

            <div className="p-4 bg-gray-50 border-t text-center">
                <p className="text-xs text-gray-400">Datos guardados localmente (PouchDB)</p>
            </div>
        </div>
    );
}
