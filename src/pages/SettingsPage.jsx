import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { Link } from 'react-router-dom';
import { DepartmentModal } from '../components/DepartmentModal';
import { ArrowLeft, Plus, Briefcase, Trash } from '@phosphor-icons/react';

export function SettingsPage() {
    const { departments, deleteCustomDepartment } = useApp();
    const [isDeptModalOpen, setIsDeptModalOpen] = useState(false);

    return (
        <div className="min-h-screen bg-gray-50 flex flex-col">
            <div className="bg-white shadow">
                <div className="max-w-7xl mx-auto py-6 px-4 sm:px-6 lg:px-8 flex justify-between items-center">
                    <h1 className="text-3xl font-bold text-gray-900 flex items-center gap-2">
                        <Link to="/" className="text-gray-500 hover:text-gray-700">
                            <ArrowLeft />
                        </Link>
                        Configuración
                    </h1>
                    <button
                        onClick={() => setIsDeptModalOpen(true)}
                        className="bg-indigo-600 text-white px-4 py-2 rounded-md hover:bg-indigo-700 flex items-center gap-2"
                    >
                        <Plus /> Nuevo Departamento
                    </button>
                </div>
            </div>

            <div className="max-w-7xl mx-auto py-6 sm:px-6 lg:px-8 w-full">
                <div className="bg-white shadow overflow-hidden sm:rounded-md">
                    <ul className="divide-y divide-gray-200">
                        {departments.map(d => {
                            const isCustom = d.id.startsWith('custom_');
                            return (
                                <li key={d.id} className="px-4 py-4 sm:px-6 hover:bg-gray-50 flex items-center justify-between">
                                    <div className="flex items-center">
                                        <div
                                            className="flex-shrink-0 h-10 w-10 rounded-full flex items-center justify-center text-white"
                                            style={{ backgroundColor: d.color }}
                                        >
                                            <Briefcase size={20} />
                                        </div>
                                        <div className="ml-4">
                                            <div className="text-sm font-medium text-gray-900">{d.name}</div>
                                            <div className="text-sm text-gray-500">ID: {d.id}</div>
                                        </div>
                                    </div>
                                    <div>
                                        {isCustom ? (
                                            <button
                                                onClick={() => {
                                                    if(confirm(`¿Eliminar ${d.name}?`)) {
                                                        deleteCustomDepartment(d.id);
                                                    }
                                                }}
                                                className="text-red-600 hover:text-red-900"
                                            >
                                                <Trash size={24} />
                                            </button>
                                        ) : (
                                            <span className="text-xs text-gray-400 italic">Predeterminado</span>
                                        )}
                                    </div>
                                </li>
                            );
                        })}
                    </ul>
                </div>
            </div>

            <DepartmentModal
                isOpen={isDeptModalOpen}
                onClose={() => setIsDeptModalOpen(false)}
            />
        </div>
    );
}
