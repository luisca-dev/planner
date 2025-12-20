export function DepartmentModal(onSave, onClose) {
    const modal = document.createElement('div');
    modal.className = "fixed inset-0 z-50 overflow-y-auto hidden";
    modal.setAttribute('aria-labelledby', 'modal-title');
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');

    modal.innerHTML = `
        <div class="flex items-end justify-center min-h-screen pt-4 px-4 pb-20 text-center sm:block sm:p-0">
            <div class="fixed inset-0 bg-gray-600 bg-opacity-75 transition-opacity backdrop-blur-sm" id="dept-modal-backdrop"></div>
            <span class="hidden sm:inline-block sm:align-middle sm:h-screen" aria-hidden="true">&#8203;</span>
            <div class="inline-block align-bottom bg-white rounded-lg px-4 pt-5 pb-4 text-left overflow-hidden shadow-xl transform transition-all sm:my-8 sm:align-middle sm:max-w-sm sm:w-full sm:p-6">

                <div class="sm:flex sm:items-start w-full">
                    <div class="mx-auto flex-shrink-0 flex items-center justify-center h-12 w-12 rounded-full bg-green-100 sm:mx-0 sm:h-10 sm:w-10">
                        <i class="ph ph-plus text-green-600 text-xl"></i>
                    </div>

                    <div class="mt-3 text-center sm:mt-0 sm:ml-4 sm:text-left w-full">
                        <h3 class="text-lg leading-6 font-medium text-gray-900">
                            Agregar Departamento
                        </h3>

                        <form id="deptForm" class="mt-4 space-y-4">
                            <div>
                                <label class="block text-sm font-medium text-gray-700 text-left">Nombre del Ministerio</label>
                                <input type="text" id="newDeptName" required class="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm p-2 border" placeholder="Ej: Construcción">
                            </div>

                            <div>
                                <label class="block text-sm font-medium text-gray-700 text-left">Color Identificativo</label>
                                <div class="mt-1 flex items-center gap-2">
                                    <input type="color" id="newDeptColor" value="#3b82f6" class="h-10 w-full rounded cursor-pointer border border-gray-300">
                                </div>
                            </div>

                            <div class="mt-5 sm:mt-6 sm:grid sm:grid-cols-2 sm:gap-3 sm:grid-flow-row-dense">
                                <button type="submit" class="w-full inline-flex justify-center rounded-md border border-transparent shadow-sm px-4 py-2 bg-indigo-600 text-base font-medium text-white hover:bg-indigo-700 focus:outline-none sm:col-start-2 sm:text-sm">
                                    <i class="ph ph-floppy-disk mr-2 text-lg"></i> Guardar
                                </button>
                                <button type="button" id="btn-cancel-dept" class="w-full inline-flex justify-center rounded-md border border-gray-300 shadow-sm px-4 py-2 bg-white text-base font-medium text-gray-700 hover:bg-gray-50 focus:outline-none sm:mt-0 sm:col-start-1 sm:text-sm">
                                    Cancelar
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            </div>
        </div>
    `;

    const close = () => {
        modal.classList.add('hidden');
        if (onClose) onClose();
    };

    modal.querySelector('#dept-modal-backdrop').onclick = close;
    modal.querySelector('#btn-cancel-dept').onclick = close;

    modal.querySelector('#deptForm').onsubmit = (e) => {
        e.preventDefault();
        const name = modal.querySelector('#newDeptName').value;
        const color = modal.querySelector('#newDeptColor').value;
        if(name) {
            onSave(name, color);
            modal.querySelector('#deptForm').reset();
            modal.querySelector('#newDeptColor').value = "#3b82f6";
            close();
        }
    };

    modal.open = () => {
        modal.classList.remove('hidden');
    };

    return modal;
}
