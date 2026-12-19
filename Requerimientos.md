# MIA

_Mayordomía Integral Anual_: Planifica con Orden, Sirve con propósito
Es una PWA SPA con diseño Mobile-first y base de datos couchdb.

## Objetivos Operacionales

La app debe apoyar a sostener las operaciones de la iglesia.

> **Nota de roles:** En la aplicación **no existirán perfiles de Junta de Iglesia ni de Ancianos**. Aunque estas personas existen y participan en la votación presencial, tras el voto de aprobación será el **Mayordomo / Director de Mayordomía** quien ejecute y registre dichas aprobaciones dentro de la app.

### Equipo de trabajo

1. Proponer miembros de iglesia aptos para que formen parte de su directiva y/o sean miembros de su departamento/ministerio
   - Nombre
   - Número de DNI (8 dígitos, para ubicar al hermano en Secretaría y Tesorería y confirmar su idoneidad para el cargo)
   - Número de celular
   - Dirección
   - Profesión
   - Cargo/Responsabilidad
2. Cada miembro propuesto y cada usuario aprobado deberá ser aprobado por la junta de iglesia (registrado en la app por **Mayordomía**), guardando obligatoriamente su estado (`Aprobado`) y el **voto o junta con que se aprobó** (ej. `Junta Administrativa 2026 — 21 de Noviembre`).

### Planificación y seguimiento de Actividades

1. Proponer Actividades (Departamentos, ministerios, comisiones)
   - Fecha (inicio y fin, para actividades de uno o varios días)
   - Horario (inicio y fin libre, o Todo el día)
   - Espacios requeridos (selección múltiple; `Lugar externo` no genera conflictos)
   - Prioridad Estratégica IASD 2026–2030 (selección múltiple: Identidad, Liderazgo, Nuevas Generaciones, Discipulado)
   - Descripción
   - Presupuesto Solicitado

3. Aprobación de Actividad (registrada en la app por **Mayordomía** tras votación de junta/ancianos)
   - Fecha Aprobada (puede ser diferente a la solicitada en caso de conflictos).
   - Presupuesto Aprobado (Puede ser diferente al solicitado)

4. Seguimiento de la Actividad
   - Estado: Propuesta, Aprobada, Completada, Postergada, Cancelada
   - Rendición de cuentas: Presentación de gastos hechos al tesorero de Iglesia.

### Presupuesto Operativo Anual

1. Presupuesto por departamento.
   - Se le asigna un presupuesto máximo a cada departamento. la suma de lo que solicite para sus actividades deberá ser menor o igual a este momento

### Inventario por Departamentos

1. Bienes recibidos a inicio de año
2. Bienes entregados a fin de año
3. Control de Inventario
   - Nuevas Adquisiciones
   - Préstamos
   - Baja
4. Tipos de bienes:
   - Individuales: Tienen un código (a menudo de barras) que los identifica (ejemplo: laptop, consola, etc)
   - Por cantidad: como sillas, palos, etc
5. Seguimiento Estado del Bien:
   - Tiempo estimado de vida (ejemplo: laptop 5 años)
   - Estado actual (ejemplo: 3 de 5 años)
6. Solicitud de Préstamos
   - Solicitante
   - Bien solicitado
   - Fecha de salida
   - Fecha de retorno

### Reportes:

1. presupuesto solicitado x departamento
   - Simple sumatoria del presupuesto solicitado de todas las actividades que el departamente ingresó. Versus el Aprobado.

2. Presupuesto x departamento
   - cuánto le queda de su presupuesto aprobado a cada departamento / ministerio en cualquier momento del año, tras haber o no ejecutado algunas de sus actividades.

3. Conflicto entre actividades
   - necesito identificar las actividades que se solapan. 2 departamentos pueden solicitar usar el templo al mismo tiempo, debo poder ver este conflicto antes de poder aprobar dichas actividades

4. Inventario x departamento
   - Lista de materiales que posee cada departamento

## Requerimientos funcionales

1. Seguridad
   - Cada director de departamento/ministerio debe tener un usuario para que pueda ingresar sus actividades, inventario, equipo de trabajo, etc
   - De cada hermano cuento con su nombre y apellido, y uno de dos: número de teléfono o número de DNI
   - En el login, su usuario debe ser `nombre.apellido` (en minúsculas, sin tildes ni caracteres especiales; solo se permite `ñ`) y a continuación revisar en la DB si tenemos el número de teléfono o de DNI y eso pedir en lugar de clave. De haber los 2 preferir el DNI. Para teléfonos con código de país, aceptar el ingreso con o sin código de país.
   - Tras el 1er ingreso, solicitar completar sus datos: DNI, número de teléfono, Unidad de Acción, dirección y profesión

2. Sincronización remota (PouchDB / CouchDB) y Modal de Configuración
   - **Arquitectura Offline-first y tiempo real:** la app lee y escribe siempre sobre PouchDB local y sincroniza en segundo plano con CouchDB (`live: true, retry: true`) para reflejar cambios en vivo y alertar conflictos de fecha/espacio cuando varios directores trabajan en simultáneo.
   - **Indicador de estado:** badge discreto y no técnico en el encabezado (`Offline`, `Sincronizando`, `Online`, `Sin conexión`), consistente con el estado mostrado dentro del modal, sin toasts intrusivos ni referencias hardcodeadas a dominios de servidor.
   - **Enlace mágico compartido (`/#<encriptado>`):** usa el fragmento `#` (no viaja al servidor ni rompe hostings estáticos), configura la base remota automáticamente al abrir la app, limpia la URL y bloquea el badge en modo **solo lectura** en el login.
   - **Lógica y permisos del modal de configuración:**
     - **Usuario deslogueado (sin bloqueo por enlace):** solo ve el estado de conexión y puede ingresar/guardar la URL remota (el modal se cierra automáticamente al guardar). No puede descargar ni sobreescribir datos.
     - **Usuario logueado distinto de `mayordomia`:** el badge en el encabezado es estrictamente de **solo lectura** (no abre el modal).
     - **Rol `mayordomia`:** puede abrir el modal en todo momento (incluso con enlace bloqueado) y tiene acceso exclusivo a generar/copiar el enlace `/#<encriptado>`, exportar/importar respaldos `.zip` y borrar la base de datos local.

3. Calendarios (Semana de Domingo a Sábado)
   - **Regla obligatoria IASD:** Como iglesia adventista, el sábado es el séptimo día de la semana. Por lo tanto, **todo calendario o selector de fechas en la app debe iniciar en Domingo y terminar en Sábado (`D L M X J V S`)**.
   - **Prohibición de `<input type="date">` nativo:** queda prohibido usar `<input type="date">` del navegador, ya que en configuración regional en español renderiza la semana de Lunes a Domingo. Se debe usar siempre el componente personalizado `DatePicker`.

## Objetivos espirituales

- Recordatorios de cultos
- Reordatorios a fin de mes para diezmos y ofrendas
