// Variable global para almacenar el módulo actual
let moduloSeleccionado = '';

function selectModule(type) {
    const mainMenu = document.getElementById('main-menu');
    const appContainer = document.getElementById('app-container');
    const dynamicTitle = document.getElementById('dynamic-title');
    
    moduloSeleccionado = type;
    window.moduloSeleccionado = type;
    
    // Guardar el tipo en el contenedor principal
    appContainer.setAttribute('data-module-type', type);
    
    // Modificar título dinámicamente según el módulo seleccionado
    let moduloTexto = 'CITAS';
    if (type === 'servicio' || type === 'mantenimiento' || type === 'agendar') {
        moduloTexto = 'SERVICIOS Y MANTENIMIENTO';
    } else if (type === 'revision' || type === 'otro') {
        moduloTexto = 'REVISIÓN Y OTROS SERVICIOS';
    } else {
        moduloTexto = `CITAS (${type.toUpperCase()})`;
    }

    if (dynamicTitle) {
        dynamicTitle.innerText = `MAZDA PREPICKING - ${moduloTexto}`;
    }

    if (type === 'revision') {
        appContainer.classList.add('mode-revision');
        window.maxCitasPorDia = 3; 
    } else {
        appContainer.classList.remove('mode-revision');
        window.maxCitasPorDia = null;
    }

    // Re-renderizar la parrilla de horarios según el servicio elegido
    if (typeof window.renderSchedule === 'function') {
        window.renderSchedule();
    }

    // Transición visual
    if (mainMenu) {
        mainMenu.classList.remove('fade-in');
        mainMenu.classList.add('fade-out');
        setTimeout(() => {
            mainMenu.style.display = 'none';
            if (appContainer) {
                appContainer.classList.remove('hidden');
                appContainer.classList.add('fade-in');
            }
        }, 400);
    }
}

/**
 * Invoca esta función cuando el backend o tu script 'prepicking.js'
 * confirme que los datos se guardaron correctamente.
 */
function mostrarModalTicket(fecha, hora) {
    const modal = document.getElementById('modal-ticket');
    
    // Rellenar datos en los campos del ticket
    document.getElementById('ticket-servicio').innerText = moduloSeleccionado.toUpperCase();
    document.getElementById('ticket-fecha').innerText = fecha;
    document.getElementById('ticket-hora').innerText = hora;
    
    // Generar un folio aleatorio para que se vea más profesional
    const folioAleatorio = 'MZ-' + Math.floor(100000 + Math.random() * 900000);
    document.getElementById('ticket-folio').innerText = folioAleatorio;
    
    // Mostrar el recuadro quitando la clase hidden
    modal.classList.remove('hidden');
}

// Evento para cerrar el recuadro cuando presionen el botón
document.addEventListener('DOMContentLoaded', () => {
    const btnTicketClose = document.getElementById('btn-close-ticket');
    if (btnTicketClose) {
        btnTicketClose.addEventListener('click', () => {
            const modalTicket = document.getElementById('modal-ticket');
            if (modalTicket) modalTicket.classList.add('hidden');
        });
    }

    const btnPrintTicket = document.getElementById('btn-print-ticket');
    if (btnPrintTicket) {
        btnPrintTicket.addEventListener('click', () => {
            window.print();
        });
    }

    const btnVolverMenu = document.getElementById('btn-volver-menu');
    if (btnVolverMenu) {
        btnVolverMenu.addEventListener('click', () => {
            const mainMenu = document.getElementById('main-menu');
            const appContainer = document.getElementById('app-container');
            if (mainMenu && appContainer) {
                appContainer.classList.add('hidden');
                mainMenu.style.display = 'flex';
                mainMenu.classList.remove('fade-out');
                mainMenu.classList.add('fade-in');
            }
        });
    }

    // Lógica del modal de paquetes de servicios y precios
    const btnInfo = document.getElementById('btn-info-servicios');
    const modalInfo = document.getElementById('modal-info-servicios');
    const btnCloseX = document.getElementById('btn-close-services-modal');
    const btnCloseBtn = document.getElementById('btn-close-services-modal-btn');

    if (btnInfo && modalInfo) {
        btnInfo.addEventListener('click', () => {
            modalInfo.classList.remove('hidden');
        });
    }

    const cerrarModalInfo = () => {
        if (modalInfo) modalInfo.classList.add('hidden');
    };

    if (btnCloseX) btnCloseX.addEventListener('click', cerrarModalInfo);
    if (btnCloseBtn) btnCloseBtn.addEventListener('click', cerrarModalInfo);

    if (modalInfo) {
        modalInfo.addEventListener('click', (e) => {
            if (e.target === modalInfo) cerrarModalInfo();
        });
    }
});

/**
 * Envía la cita al servidor y muestra el ticket de confirmación
 * @param {string} fecha Escribir en formato 'YYYY-MM-DD'
 * @param {string} hora Escribir en formato 'HH:MM'
 */
async function registrarCitaEnServidor(fecha, hora) {
    const datosCita = {
        servicio: moduloSeleccionado, // Trae el módulo guardado ('servicio', 'revision', etc.)
        fecha: fecha,
        hora: hora
    };

    try {
        // Hacemos la petición POST a nuestra API
        const respuesta = await fetch('/api/citas', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(datosCita)
        });

        const resultado = await respuesta.json();

        if (respuesta.ok) {
            // Si el backend guardó la cita con éxito, abrimos el modal pasándole el folio real devuelto por la BD
            mostrarModalTicketConFolio(datosCita.fecha, datosCita.hora, resultado.folio);
        } else {
            alert('Error al agendar: ' + resultado.error);
        }

    } catch (error) {
        console.error('Error en la comunicación con la API:', error);
        alert('No se pudo conectar con el servidor.');
    }
}

// Modificamos la función del modal para recibir todos los datos del cliente y el folio real
function mostrarModalTicketConFolio(datos, folioReal) {
    const modal = document.getElementById('modal-ticket');
    if (!modal) return;

    let payload = {};
    if (typeof datos === 'object' && datos !== null) {
        payload = datos;
    } else {
        payload = { fecha: arguments[0], hora: arguments[1] };
        folioReal = arguments[2];
    }

    const setField = (id, val) => {
        const el = document.getElementById(id);
        if (el) el.innerText = val || '-';
    };

    setField('ticket-nombre', payload.nombre_cita);
    setField('ticket-telefono', payload.telefono);
    setField('ticket-modelo', payload.modelo);
    setField('ticket-anio-vehiculo', payload.anio_vehiculo);
    setField('ticket-no-cliente', payload.no_cliente);
    setField('ticket-placa', payload.placa);
    setField('ticket-color', payload.color);
    setField('ticket-correo', payload.correo);
    setField('ticket-serie', payload.no_serie);
    let tipoServ = (payload.tipo_servicio || payload.servicio || moduloSeleccionado || 'Servicio').toUpperCase();
    if (payload.kilometraje) {
        tipoServ += ` (${payload.kilometraje})`;
    }
    setField('ticket-servicio', tipoServ);

    if (payload.descripcion) {
        const lblDesc = document.getElementById('ticket-lbl-descripcion');
        if (lblDesc) {
            const servStr = (payload.tipo_servicio || payload.servicio || '').toLowerCase();
            if (servStr.includes('instalacio') || servStr.includes('instalació')) {
                lblDesc.innerText = 'Refacción a Instalar:';
            } else {
                lblDesc.innerText = 'Motivo / Descripción:';
            }
        }
        setField('ticket-descripcion', payload.descripcion);
        const rowDesc = document.getElementById('row-ticket-descripcion');
        if (rowDesc) rowDesc.style.display = 'flex';
    } else {
        const rowDesc = document.getElementById('row-ticket-descripcion');
        if (rowDesc) rowDesc.style.display = 'none';
    }

    setField('ticket-fecha', payload.fecha);
    setField('ticket-hora', payload.hora);
    setField('ticket-folio', folioReal || 'MZ-000000');

    modal.classList.remove('hidden');
}

window.mostrarModalTicketConFolio = mostrarModalTicketConFolio;