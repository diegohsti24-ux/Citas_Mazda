document.addEventListener('DOMContentLoaded', () => {
    const scheduleContainer = document.getElementById('schedule-container');
    const selectAnio = document.getElementById('select-anio');
    const selectMes = document.getElementById('select-mes');
    const selectDia = document.getElementById('select-dia');
    const btnAddExtra = document.getElementById('btn-add-extra');
    const btnPrint = document.getElementById('btn-print');
    const btnExcel = document.getElementById('btn-excel');
    const isAdminPage = Boolean(btnAddExtra);

    let ultimasCitasCargadas = [];

    const SERVICIOS_ADICIONALES_LISTA = [
        "LAVADO INYECTORES Y CUERPO ACELERACION $2,919 (SE RECOMIENDA POR EL KILOMETRAJE)",
        "LAVADO INYECTORES $1341 (SE RECOMIENDA POR EL KILOMETRAJE)",
        "LAVADO CUERPO ACELERACION $1578 (SE RECOMIENDA POR EL KILOMETRAJE)",
        "LIMPIEZA Y DESINFECCION DE LOS DUCTOS DEL A/C $1750 (SE RECOMIENDA POR LA CONDICION DEL FILTRO DEL A/C)",
        "CAMBIO ANTICONGELANTE $1,988 (SE ENCUENTRA SUCIO/CONTAMINADO)",
        "CAMBIO FILTRO GASOLINA $2248 (SE ENCUENTRA SUCIO/SATURADO)",
        "CAMBIO ACEITE TRANSMISION $3552 (SE RECOMIENDA POR EL KILOMETRAJE)",
        "CAMBIO DE FRENOS TRASEROS $4250 (SE ENCUENTRAN DESGASTADAS CON 2 MILÍMETROS DE USO)",
        "LIMPIEZA Y AJUSTE DE FRENOS TRASEROS $2525",
        "CAMBIO DE BANDAS $3286 (PRESENTAN GRIETAS Y RESEQUEDAD) 2.5",
        "CAMBIO DE BANDAS $2900 (PRESENTAN GRIETAS Y RESEQUEDAD) 2.0",
        "CAMBIO DE BUJIAS $6154 (SE ENCUENTRAN DESGASTADAS)",
        "CAMBIO TENSOR DE BANDAS $6550 (PRESENTA FUGA)",
        "ALINEACION Y BALANCEO $1341",
        "ALINEACION $1026",
        "BALANCEO $1026",
        "Cambio de aceite Semisintético",
        "Cambio de aceite Sintético",
        "Cambio de embrague",
        "Lavado de inyectores",
        "Cambio de balatas delanteras",
        "Cambio de balatas traseras"
    ];

    if (!scheduleContainer || !selectAnio || !selectMes || !selectDia) return;

    inicializarAnios();
    actualizarDiasDelMes();

    selectAnio.addEventListener('change', actualizarDiasDelMes);
    selectMes.addEventListener('change', actualizarDiasDelMes);
    selectDia.addEventListener('change', renderSchedule);
    if (btnAddExtra) btnAddExtra.addEventListener('click', addExtraSlot);
    if (btnPrint) {
        btnPrint.addEventListener('click', () => {
            document.querySelectorAll('.time-block.is-occupied-slot .time-content').forEach((content) => {
                content.classList.add('active');
            });
            window.print();
        });
    }
    const modalExport = document.getElementById('modal-exportar-excel');
    const btnCloseExportModal = document.getElementById('btn-close-export-modal');
    const btnCancelExport = document.getElementById('btn-cancel-export');

    const modalSaturadas = document.getElementById('modal-revisiones-saturadas');
    const btnCloseSaturadas = document.getElementById('btn-close-saturadas');
    if (btnCloseSaturadas && modalSaturadas) {
        btnCloseSaturadas.addEventListener('click', () => {
            modalSaturadas.classList.add('hidden');
        });
    }

    function mostrarAlertaRevisionesSaturadas() {
        if (modalSaturadas) {
            modalSaturadas.classList.remove('hidden');
        } else {
            alert('Una disculpa, revisiones saturadas, seleccione otro día.');
        }
    }

    if (btnExcel) btnExcel.addEventListener('click', abrirModalExportar);
    if (btnCloseExportModal) btnCloseExportModal.addEventListener('click', cerrarModalExportar);
    if (btnCancelExport) btnCancelExport.addEventListener('click', cerrarModalExportar);

    if (modalExport) {
        modalExport.addEventListener('click', (e) => {
            if (e.target === modalExport) cerrarModalExportar();
        });
        const exportBtns = modalExport.querySelectorAll('.btn-export-option');
        exportBtns.forEach((btn) => {
            btn.addEventListener('click', async () => {
                const tipo = btn.getAttribute('data-tipo');
                cerrarModalExportar();
                await exportarHojaCalculoPorTipo(tipo);
            });
        });
    }

    function abrirModalExportar() {
        if (!modalExport) {
            exportarHojaCalculoPorTipo('dia');
            return;
        }

        const anio = selectAnio.value;
        const mesIdx = parseInt(selectMes.value, 10);
        const nombresMeses = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
        const nombreMes = nombresMeses[mesIdx] || '';
        const dia = selectDia.value;
        const mesNumero = String(mesIdx + 1).padStart(2, '0');
        const diaNumero = String(dia || '1').padStart(2, '0');

        const lblDia = document.getElementById('export-lbl-dia');
        const lblMes = document.getElementById('export-lbl-mes');
        const lblAnio = document.getElementById('export-lbl-anio');

        if (lblDia) lblDia.textContent = `Día: ${diaNumero}/${mesNumero}/${anio}`;
        if (lblMes) lblMes.textContent = `${nombreMes} ${anio}`;
        if (lblAnio) lblAnio.textContent = `Año ${anio}`;

        modalExport.style.display = 'flex';
    }

    function cerrarModalExportar() {
        if (modalExport) modalExport.style.display = 'none';
    }

    async function exportarHojaCalculoPorTipo(tipo = 'dia') {
        const anio = selectAnio.value;
        const mesIdx = parseInt(selectMes.value, 10);
        const mesNumero = String(mesIdx + 1).padStart(2, '0');
        const diaNumero = String(selectDia.value || '1').padStart(2, '0');
        const nombresMeses = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
        const nombreMes = nombresMeses[mesIdx] || '';

        let citasAExportar = [];
        let tituloReporte = '';
        let periodoReporte = '';
        let nombreArchivo = '';

        if (tipo === 'dia') {
            const fechaFormateada = `${anio}-${mesNumero}-${diaNumero}`;
            tituloReporte = `REPORTE DE CITAS - MAZDA PREPICKING (POR DÍA)`;
            periodoReporte = `${fechaFormateada}`;
            nombreArchivo = `Reporte_Citas_MAZDA_Dia_${fechaFormateada}.csv`;

            try {
                const resp = await fetch(`/api/citas/admin?tipo=dia&fecha=${fechaFormateada}`);
                if (resp.ok) {
                    citasAExportar = await resp.json();
                } else {
                    citasAExportar = ultimasCitasCargadas;
                }
            } catch (e) {
                citasAExportar = ultimasCitasCargadas;
            }
        } else if (tipo === 'mes') {
            tituloReporte = `REPORTE DE CITAS - MAZDA PREPICKING (POR MES)`;
            periodoReporte = `${nombreMes} ${anio}`;
            nombreArchivo = `Reporte_Citas_MAZDA_Mes_${anio}-${mesNumero}.csv`;

            try {
                const resp = await fetch(`/api/citas/admin?tipo=mes&anio=${anio}&mes=${mesIdx + 1}`);
                if (resp.ok) {
                    citasAExportar = await resp.json();
                }
            } catch (e) {
                console.error('Error al exportar por mes:', e);
                alert('Error al obtener los datos del mes.');
                return;
            }
        } else if (tipo === 'anio') {
            tituloReporte = `REPORTE DE CITAS - MAZDA PREPICKING (POR AÑO)`;
            periodoReporte = `Año ${anio}`;
            nombreArchivo = `Reporte_Citas_MAZDA_Anio_${anio}.csv`;

            try {
                const resp = await fetch(`/api/citas/admin?tipo=anio&anio=${anio}`);
                if (resp.ok) {
                    citasAExportar = await resp.json();
                }
            } catch (e) {
                console.error('Error al exportar por año:', e);
                alert('Error al obtener los datos del año.');
                return;
            }
        }

        const citasOcupadas = citasAExportar.filter((c) => c.nombre_cita || c.ocupado || c.estado === 'Ocupado');

        let servicios = 0, revisiones = 0, instalaciones = 0, siniestros = 0, otros = 0;
        let asistieron = 0, noAsistieron = 0, pendientes = 0, reagendaron = 0, noReagendaron = 0;

        citasOcupadas.forEach((c) => {
            const t = (c.tipo_servicio || c.servicio || '').toLowerCase();
            if (t.includes('servicio')) servicios++;
            else if (t.includes('revision') || t.includes('revisión')) revisiones++;
            else if (t.includes('instalacion') || t.includes('instalación')) instalaciones++;
            else if (t.includes('siniestro')) siniestros++;
            else otros++;

            const asist = c.asistencia || 'Pendiente';
            if (asist === 'Confirmada') asistieron++;
            else if (asist === 'No asistio') noAsistieron++;
            else if (asist === 'Reagendaron') reagendaron++;
            else if (asist === 'No reagendaron') noReagendaron++;
            else pendientes++;
        });

        const clean = (str) => `"${String(str || '').replace(/"/g, '""')}"`;

        let csv = '\uFEFF';
        csv += `${tituloReporte}\n`;
        csv += `Periodo de Reporte:,${periodoReporte}\n\n`;

        csv += `RESUMEN ESTADÍSTICO\n`;
        csv += `Métrica,Cantidad\n`;
        csv += `Total de Citas,${citasOcupadas.length}\n`;
        csv += `Servicios (Mantenimiento),${servicios}\n`;
        csv += `Revisiones,${revisiones}\n`;
        csv += `Instalaciones,${instalaciones}\n`;
        csv += `Siniestros,${siniestros}\n`;
        csv += `Otros Servicios,${otros}\n`;
        csv += `Asistencia Confirmada (Asistieron),${asistieron}\n`;
        csv += `No Asistieron,${noAsistieron}\n`;
        csv += `Reagendaron,${reagendaron}\n`;
        csv += `No Reagendaron,${noReagendaron}\n`;
        csv += `Pendientes de Asistencia,${pendientes}\n\n`;

        csv += `DETALLE DE CITAS REGISTRADAS\n`;
        csv += `Folio,No. Orden,Fecha,Horario,Nombre Cliente,Teléfono,Modelo,Año Vehículo,No. Cliente,Placa,Color,Correo,No. Serie (VIN),Tipo Servicio,Kilometraje,Motivo Revisión,Estado Asistencia\n`;

        citasOcupadas.forEach((c) => {
            const astLabel = c.asistencia === 'Confirmada' ? 'Asistió' : (c.asistencia === 'No asistio' ? 'No Asistió' : (c.asistencia === 'Reagendaron' ? 'Reagendaron' : (c.asistencia === 'No reagendaron' ? 'No Reagendaron' : 'Pendiente')));
            const fechaStr = c.fecha || c.fecha_str || '-';
            csv += [
                clean(c.folio || '-'),
                clean(c.no_orden || '-'),
                clean(fechaStr),
                clean(c.hora || '-'),
                clean(c.nombre_cita || '-'),
                clean(c.telefono || '-'),
                clean(c.modelo || '-'),
                clean(c.anio_vehiculo || '-'),
                clean(c.no_cliente || '-'),
                clean(c.placa || '-'),
                clean(c.color || '-'),
                clean(c.correo || '-'),
                clean(c.no_serie || '-'),
                clean(c.tipo_servicio || c.servicio || '-'),
                clean(c.kilometraje || 'N/A'),
                clean(c.descripcion || '-'),
                clean(astLabel)
            ].join(',') + '\n';
        });

        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        const url = URL.createObjectURL(blob);
        link.setAttribute('href', url);
        link.setAttribute('download', nombreArchivo);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    }

    function inicializarAnios() {
        const hoy = new Date();
        const anioActual = hoy.getFullYear();
        selectAnio.innerHTML = '';
        for (let i = 0; i <= 5; i += 1) {
            const option = document.createElement('option');
            option.value = anioActual + i;
            option.textContent = anioActual + i;
            selectAnio.appendChild(option);
        }
        selectAnio.value = String(anioActual);
        selectMes.value = String(hoy.getMonth());
    }

    function actualizarDiasDelMes() {
        selectDia.innerHTML = '';
        const anio = parseInt(selectAnio.value, 10);
        const mes = parseInt(selectMes.value, 10);
        const totalDias = new Date(anio, mes + 1, 0).getDate();
        const nombresDias = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];

        for (let dia = 1; dia <= totalDias; dia += 1) {
            const fecha = new Date(anio, mes, dia);
            const numeroDiaSemana = fecha.getDay();

            if (numeroDiaSemana !== 0) {
                const option = document.createElement('option');
                option.setAttribute('data-is-sabado', numeroDiaSemana === 6 ? 'true' : 'false');
                option.value = dia;
                option.textContent = `${nombresDias[numeroDiaSemana]} ${dia}`;
                selectDia.appendChild(option);
            }
        }

        // Seleccionar automáticamente el día actual si se encuentra dentro del año y mes seleccionados
        const hoy = new Date();
        if (anio === hoy.getFullYear() && mes === hoy.getMonth()) {
            const diaHoy = hoy.getDate();
            const optionExiste = Array.from(selectDia.options).find((opt) => parseInt(opt.value, 10) === diaHoy);
            if (optionExiste) {
                selectDia.value = String(diaHoy);
            } else {
                // Si hoy es domingo (excluido), seleccionar el primer día laboral posterior disponible
                const siguienteOption = Array.from(selectDia.options).find((opt) => parseInt(opt.value, 10) > diaHoy);
                if (siguienteOption) {
                    selectDia.value = siguienteOption.value;
                }
            }
        }

        renderSchedule();
    }

    function getFechaFormateada() {
        const anio = selectAnio.value;
        const mes = String(parseInt(selectMes.value, 10) + 1).padStart(2, '0');
        const dia = String(selectDia.value).padStart(2, '0');
        return `${anio}-${mes}-${dia}`;
    }

    function minutesToTimeString(totalMinutes) {
        let hours = Math.floor(totalMinutes / 60);
        let minutes = totalMinutes % 60;
        let ampm = hours >= 12 ? 'PM' : 'AM';
        let displayHours = hours > 12 ? hours - 12 : hours;
        if (displayHours === 0) displayHours = 12;
        return `${String(displayHours).padStart(2, '0')}:${String(minutes).padStart(2, '0')} ${ampm}`;
    }

    function actualizarEstadisticas(citasGuardadas, fechaFormateada) {
        const statsElem = document.getElementById('stats-summary');
        if (!statsElem) return;

        const statsFechaStr = document.getElementById('stats-fecha-str');
        if (statsFechaStr) statsFechaStr.textContent = fechaFormateada;

        const citasOcupadas = citasGuardadas.filter((c) => c.nombre_cita || c.ocupado || c.estado === 'Ocupado');

        let total = citasOcupadas.length;
        let servicios = 0;
        let revisiones = 0;
        let instalaciones = 0;
        let siniestros = 0;
        let otros = 0;
        let asistieron = 0;
        let noAsistieron = 0;
        let pendientes = 0;
        let reagendaron = 0;
        let noReagendaron = 0;

        citasOcupadas.forEach((c) => {
            const tipo = (c.tipo_servicio || c.servicio || '').toLowerCase();
            if (tipo.includes('servicio')) servicios++;
            else if (tipo.includes('revision') || tipo.includes('revisión')) revisiones++;
            else if (tipo.includes('instalacion') || tipo.includes('instalación')) instalaciones++;
            else if (tipo.includes('siniestro')) siniestros++;
            else otros++;

            const asist = c.asistencia || 'Pendiente';
            if (asist === 'Confirmada') asistieron++;
            else if (asist === 'No asistio') noAsistieron++;
            else if (asist === 'Reagendaron') reagendaron++;
            else if (asist === 'No reagendaron') noReagendaron++;
            else pendientes++;
        });

        const setVal = (id, val) => {
            const el = document.getElementById(id);
            if (el) el.textContent = val;
        };

        setVal('stat-total-citas', total);
        setVal('stat-servicios', servicios);
        setVal('stat-revisiones', revisiones);
        setVal('stat-instalaciones', instalaciones);
        setVal('stat-siniestros', siniestros);
        setVal('stat-otros', otros);
        setVal('stat-asistieron', asistieron);
        setVal('stat-no-asistieron', noAsistieron);
        setVal('stat-pendientes', pendientes);
        setVal('stat-reagendaron', reagendaron);
        setVal('stat-no-reagendaron', noReagendaron);
    }

    async function renderSchedule() {
        scheduleContainer.innerHTML = '';
        const fechaSeleccionada = getFechaFormateada();

        let citasGuardadas = [];
        const apiUrl = isAdminPage ? `/api/citas/admin?fecha=${fechaSeleccionada}` : `/api/citas?fecha=${fechaSeleccionada}`;
        try {
            const response = await fetch(apiUrl);
            if (response.ok) {
                citasGuardadas = await response.json();
            }
        } catch (error) {
            console.error('Error al conectar con la API:', error);
        }

        ultimasCitasCargadas = citasGuardadas;
        actualizarEstadisticas(citasGuardadas, fechaSeleccionada);

        const opcionSeleccionada = selectDia.options[selectDia.selectedIndex];
        const esSabado = opcionSeleccionada ? opcionSeleccionada.getAttribute('data-is-sabado') === 'true' : false;

        let horaInicio = 7 * 60; // 07:00 AM
        let horaFin = 12 * 60;   // 12:00 PM (Mediodía)

        if (!isAdminPage && window.moduloSeleccionado) {
            const mod = String(window.moduloSeleccionado).toLowerCase();
            if (mod === 'servicio' || mod === 'mantenimiento' || mod === 'agendar') {
                horaInicio = 7 * 60;      // 07:00 AM
                horaFin = 11 * 60;         // 11:00 AM
            } else if (mod === 'revision' || mod === 'otro') {
                horaInicio = 11 * 60 + 20; // 11:20 AM
                horaFin = 12 * 60;        // 12:00 PM
            }
        }

        const normalizeTime = (t) => String(t || '').trim().toUpperCase().replace(/^0/, '');

        for (let min = horaInicio; min <= horaFin; min += 20) {
            const timeString = minutesToTimeString(min);
            const datosCita = citasGuardadas.find((c) => normalizeTime(c.hora) === normalizeTime(timeString));
            createTimeBlock(timeString, datosCita);
        }
    }

    window.renderSchedule = renderSchedule;

    function escapeAttribute(value = '') {
        return String(value)
            .replace(/&/g, '&amp;')
            .replace(/"/g, '&quot;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;');
    }

    function generarOpcionesKilometraje(kmSeleccionado = '') {
        let optionsHtml = '';
        for (let km = 10000; km <= 200000; km += 10000) {
            const val = `${km.toLocaleString('es-MX')} km`;
            const isSelected = (kmSeleccionado === val || kmSeleccionado === `${km} km` || kmSeleccionado === String(km)) ? 'selected' : '';
            optionsHtml += `<option value="${val}" ${isSelected}>${val}</option>`;
        }
        return optionsHtml;
    }

    function createTimeBlock(time, datosCita = null) {
        const isOccupied = Boolean(datosCita && (datosCita.nombre_cita || datosCita.estado === 'Ocupado' || datosCita.estado === 'Bloqueado' || datosCita.ocupado));
        const isBlocked = Boolean(datosCita && (datosCita.estado === 'Bloqueado' || datosCita.nombre_cita === 'Horario Bloqueado' || datosCita.nombre_cita === 'Bloqueado por Administrador'));
        const block = document.createElement('div');
        block.className = `time-block ${isOccupied ? 'is-occupied-slot' : 'is-empty-slot'}`;
        block.setAttribute('data-time', time);
        const nombre = datosCita ? (datosCita.nombre_cita || (isOccupied ? 'Ocupado' : '')) : '';
        const tel = datosCita ? datosCita.telefono || '' : '';
        const mod = datosCita ? datosCita.modelo || '' : '';
        const anioV = datosCita ? datosCita.anio_vehiculo || '' : '';
        const nCliente = datosCita ? datosCita.no_cliente || '' : '';
        const placa = datosCita ? datosCita.placa || '' : '';
        const color = datosCita ? datosCita.color || '' : '';
        const correo = datosCita ? datosCita.correo || '' : '';
        const nSerie = datosCita ? datosCita.no_serie || '' : '';
        const servicio = datosCita ? datosCita.tipo_servicio || '' : '';
        const kilometraje = datosCita ? datosCita.kilometraje || '' : '';
        const descripcion = datosCita ? datosCita.descripcion || '' : '';
        const asistencia = datosCita ? datosCita.asistencia || 'Pendiente' : 'Pendiente';
        const nOrden = datosCita ? datosCita.no_orden || '' : '';
        const disableForClient = !isAdminPage && isOccupied;

        const adicionalesRaw = datosCita ? datosCita.adicionales || '' : '';
        let adicionalesArr = [];
        if (adicionalesRaw) {
            try {
                if (typeof adicionalesRaw === 'string' && adicionalesRaw.startsWith('[')) {
                    adicionalesArr = JSON.parse(adicionalesRaw);
                } else if (Array.isArray(adicionalesRaw)) {
                    adicionalesArr = adicionalesRaw;
                } else {
                    adicionalesArr = String(adicionalesRaw).split(',').map(s => s.trim());
                }
            } catch (e) {
                adicionalesArr = [String(adicionalesRaw)];
            }
        }

        let htmlAdicionalesAdmin = '';
        if (isAdminPage) {
            const opcionesAdicionales = SERVICIOS_ADICIONALES_LISTA.map((item) => {
                const isSelected = adicionalesArr.includes(item) ? 'selected' : '';
                return `<option value="${escapeAttribute(item)}" ${isSelected}>${escapeAttribute(item)}</option>`;
            }).join('');

            htmlAdicionalesAdmin = `
                <div class="form-group group-adicionales-admin" style="grid-column: 1 / -1;">
                    <label style="color: #4fc3f7; font-weight: bold;">Servicios Adicionales <span style="font-weight: normal; color: #aaaaaa; font-size: 0.8rem;">(Haz clic para seleccionar o deseleccionar varios a la vez)</span></label>
                    <select class="input-adicionales" multiple size="6" style="border: 1px solid #4fc3f7; background-color: #222222; color: #ffffff; width: 100%; border-radius: 4px; padding: 6px; font-family: inherit; font-size: 0.9rem; max-height: 180px;">
                        ${opcionesAdicionales}
                    </select>
                </div>
            `;
        }

        const getBtnStyleAndText = (ast) => {
            if (ast === 'Confirmada') {
                return { bg: '#2e7d32', text: '✅ Asistió' };
            } else if (ast === 'No asistio') {
                return { bg: '#c62828', text: '❌ No Asistió' };
            } else if (ast === 'Reagendaron') {
                return { bg: '#2f36f2', text: '🔄 Reagendaron' };
            } else if (ast === 'No reagendaron') {
                return { bg: '#d32f2f', text: '❌ No reagendaron' };
            }
            return { bg: '#e65100', text: '⏳ Pendiente' };
        };

        const currentBtnState = getBtnStyleAndText(asistencia);

        let statusTextDisplay = 'Disponible / Vacío';
        let statusColorDisplay = '#aaaaaa';
        if (isOccupied) {
            statusColorDisplay = '#bd1b1b';
            if (isAdminPage && isBlocked) {
                statusTextDisplay = '🔒 Bloqueado por Administrador';
                statusColorDisplay = '#d32f2f';
            } else if (isAdminPage && nombre && nombre !== 'Ocupado') {
                statusTextDisplay = `Ocupado - ${nombre}`;
            } else {
                statusTextDisplay = 'Ocupado';
            }
        }

        let servicioEfectivo = servicio;
        if (!servicioEfectivo && window.moduloSeleccionado) {
            if (window.moduloSeleccionado === 'servicio' || window.moduloSeleccionado === 'mantenimiento') {
                servicioEfectivo = 'Servicio';
            } else if (window.moduloSeleccionado === 'revision') {
                servicioEfectivo = 'Revision';
            } else if (window.moduloSeleccionado === 'otro') {
                servicioEfectivo = 'Otro';
            }
        }

        block.innerHTML = `
            <div class="time-header">
                <h3> Horario: ${time}</h3>
                <div style="display: flex; align-items: center; gap: 10px;">
                    ${isAdminPage && isOccupied && !isBlocked ? `
                        <button class="btn-quick-header-confirm" style="background-color: ${currentBtnState.bg}; color: #ffffff; border: none; padding: 5px 12px; border-radius: 4px; font-size: 0.85rem; font-weight: bold; cursor: pointer; transition: all 0.3s ease;">
                            ${currentBtnState.text}
                        </button>
                    ` : ''}
                    ${isOccupied && !isAdminPage && asistencia === 'Confirmada' ? '<span class="badge-asistencia confirmed" style="background-color: #2e7d32; color: #fff; padding: 3px 8px; border-radius: 12px; font-weight: bold; font-size: 0.8rem;">✅ Asistencia Confirmada</span>' : ''}
                    <span class="status-indicator" style="color: ${statusColorDisplay}">
                        ${statusTextDisplay}
                    </span>
                </div>
            </div>
            <div class="time-content">
                <div class="grid-form">
                    <div class="form-group"><label>Nombre de Cita</label><input type="text" class="input-nombre" value="${escapeAttribute(nombre)}" placeholder="—"></div>
                    <div class="form-group"><label>Teléfono</label><input type="tel" class="input-telefono" value="${escapeAttribute(tel)}" placeholder="—"></div>
                    <div class="form-group"><label>Modelo</label><input type="text" class="input-modelo" value="${escapeAttribute(mod)}" placeholder="—"></div>
                    <div class="form-group"><label>Año</label><input type="number" class="input-anio-vehiculo" value="${escapeAttribute(anioV)}" placeholder="—"></div>
                    ${isAdminPage ? `<div class="form-group"><label>No. Cliente</label><input type="text" class="input-no-cliente" value="${escapeAttribute(nCliente)}" placeholder="—"></div>` : ''}
                    <div class="form-group"><label>Placa</label><input type="text" class="input-placa" value="${escapeAttribute(placa)}" placeholder="—"></div>
                    <div class="form-group"><label>Color</label><input type="text" class="input-color" value="${escapeAttribute(color)}" placeholder="—"></div>
                    <div class="form-group"><label>Correo</label><input type="email" class="input-correo" value="${escapeAttribute(correo)}" placeholder="—"></div>
                    <div class="form-group"><label>No. de Serie <span style="color: #bd1b1b; font-weight: bold;">* (17 caracteres)</span></label><input type="text" class="input-serie" value="${escapeAttribute(nSerie)}" placeholder="17 caracteres (VIN)" maxlength="17" minlength="17" required style="text-transform: uppercase;"></div>
                    <div class="form-group group-tipo-servicio" style="${(!isAdminPage && (servicioEfectivo === 'Servicio' || window.moduloSeleccionado === 'servicio' || window.moduloSeleccionado === 'mantenimiento')) ? 'display: none;' : ''}">
                        <label>Tipo de Servicio</label>
                        <select class="input-servicio">
                            <option value="">— Seleccionar —</option>
                            ${(isAdminPage || (window.moduloSeleccionado !== 'revision' && window.moduloSeleccionado !== 'otro')) ? `<option value="Servicio" ${servicioEfectivo === 'Servicio' ? 'selected' : ''}>Servicio</option>` : ''}
                            <option value="Revision" ${servicioEfectivo === 'Revision' ? 'selected' : ''}>Revisión</option>
                            <option value="Instalacion" ${servicioEfectivo === 'Instalacion' ? 'selected' : ''}>Instalación</option>
                            <option value="Siniestro" ${servicioEfectivo === 'Siniestro' ? 'selected' : ''}>Siniestro</option>
                            <option value="Otro" ${servicioEfectivo === 'Otro' ? 'selected' : ''}>Otro</option>
                        </select>
                    </div>
                    <div class="form-group group-kilometraje" style="${servicioEfectivo === 'Servicio' ? '' : 'display: none;'}">
                        <label>Kilometraje de Servicio</label>
                        <select class="input-kilometraje">
                            <option value="">— Seleccionar Kilometraje —</option>
                            ${generarOpcionesKilometraje(kilometraje)}
                        </select>
                    </div>
                    <div class="form-group group-descripcion-revision" style="${servicioEfectivo === 'Revision' ? '' : 'display: none;'} grid-column: 1 / -1;">
                        <label style="color: #ffb74d; font-weight: bold;">Motivo / Descripción de la Revisión <span style="font-weight: normal; color: #aaaaaa;">(Máx. 70 palabras)</span></label>
                        <textarea class="input-descripcion-revision" rows="3" placeholder="Describe brevemente el motivo de la revisión (máximo 70 palabras)..." style="width: 100%; box-sizing: border-box; background-color: #222; border: 1px solid #333; color: #fff; padding: 8px 12px; border-radius: 4px; resize: vertical; font-family: inherit; font-size: 0.9rem;">${escapeAttribute(descripcion)}</textarea>
                        <small class="word-counter-lbl" style="color: #aaaaaa; margin-top: 4px; display: block; text-align: right; font-weight: bold;">0 / 70 palabras</small>
                    </div>
                    <div class="form-group group-refaccion-instalacion" style="${servicioEfectivo === 'Instalacion' ? '' : 'display: none;'} grid-column: 1 / -1;">
                        <label style="color: #4fc3f7; font-weight: bold;">Nombre / Descripción de la Refacción a Instalar <span style="color: #bd1b1b; font-weight: bold;">*</span></label>
                        <input type="text" class="input-refaccion-instalacion" value="${escapeAttribute(descripcion)}" placeholder="Ingresa la refacción a instalar..." style="width: 100%; box-sizing: border-box; background-color: #222; border: 1px solid #333; color: #fff; padding: 8px 12px; border-radius: 4px; font-family: inherit; font-size: 0.9rem;">
                    </div>
                    ${isAdminPage ? `
                    <div class="form-group">
                        <label style="color: #ffb74d; font-weight: bold;">No. de Orden</label>
                        <input type="text" class="input-no-orden" value="${escapeAttribute(nOrden)}" placeholder="Ej. OR-1092" style="border: 1px solid #ffb74d;">
                    </div>
                    <div class="form-group">
                        <label style="color: #2e7d32; font-weight: bold;">Asistencia del Cliente</label>
                        <select class="input-asistencia" style="border: 1px solid #2e7d32;">
                            <option value="Pendiente" ${asistencia === 'Pendiente' ? 'selected' : ''}>⏳ Pendiente</option>
                            <option value="Confirmada" ${asistencia === 'Confirmada' ? 'selected' : ''}>✅ Asistió (Confirmada)</option>
                            <option value="No asistio" ${asistencia === 'No asistio' ? 'selected' : ''}>❌ No Asistió</option>
                            <option value="Reagendaron" ${asistencia === 'Reagendaron' ? 'selected' : ''}>🔄 Reagendaron</option>
                            <option value="No reagendaron" ${asistencia === 'No reagendaron' ? 'selected' : ''}>❌ No reagendaron</option>
                        </select>
                    </div>
                    ` : ''}
                    ${htmlAdicionalesAdmin}
                </div>
                <div class="actions-panel">
                    ${isAdminPage && isOccupied && !isBlocked ? `
                    <button class="btn-confirm-asistencia ${asistencia === 'Confirmada' ? 'is-confirmed' : ''}" style="background-color: ${currentBtnState.bg}; color: white; border: none; padding: 10px 15px; border-radius: 4px; font-weight: bold; cursor: pointer; transition: all 0.3s ease;">
                        ${currentBtnState.text}
                    </button>
                    ` : ''}
                    ${isAdminPage ? `
                    <button class="btn-toggle-block" style="background-color: ${isBlocked ? '#e65100' : '#d32f2f'}; color: white; border: none; padding: 10px 15px; border-radius: 4px; font-weight: bold; cursor: pointer; transition: all 0.3s ease;">
                        ${isBlocked ? '🔓 Desbloquear Horario' : '🔒 Bloquear Horario'}
                    </button>
                    ` : ''}
                    <button class="btn-primary btn-save">${isAdminPage ? 'Actualizar Datos' : (isOccupied ? 'Horario Ocupado' : 'Guardar Cita')}</button>
                    ${isAdminPage ? '<button class="btn-secondary btn-cancel" style="border-color: #bd1b1b; color: #bd1b1b;">Cancelar Cita</button>' : ''}
                </div>
            </div>
        `;

        const inputs = block.querySelectorAll('input, select');
        const saveButton = block.querySelector('.btn-save');
        const cancelButton = block.querySelector('.btn-cancel');
        const blockButton = block.querySelector('.btn-toggle-block');
        const confirmButton = block.querySelector('.btn-confirm-asistencia');
        const quickHeaderConfirm = block.querySelector('.btn-quick-header-confirm');
        const selectServicio = block.querySelector('.input-servicio');
        const groupKm = block.querySelector('.group-kilometraje');
        const selectKm = block.querySelector('.input-kilometraje');
        const selectAsistencia = block.querySelector('.input-asistencia');

        if (blockButton) {
            blockButton.addEventListener('click', async (e) => {
                e.stopPropagation();
                if (isBlocked) {
                    if (confirm(`¿Desbloquear el horario ${time}? Volverá a estar disponible para los clientes.`)) {
                        try {
                            const response = await fetch('/api/citas', {
                                method: 'DELETE',
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify({
                                    fecha: getFechaFormateada(),
                                    hora: time,
                                    modo: 'admin'
                                })
                            });
                            const resData = await response.json();
                            if (response.ok) {
                                alert('Horario desbloqueado con éxito.');
                                await renderSchedule();
                            } else {
                                alert(resData.error || 'No se pudo desbloquear el horario.');
                            }
                        } catch (err) {
                            console.error(err);
                            alert('Error al intentar desbloquear el horario.');
                        }
                    }
                } else {
                    if (confirm(`¿Bloquear el horario ${time}? En la vista de clientes aparecerá como OCUPADO.`)) {
                        try {
                            const response = await fetch('/api/citas/bloquear', {
                                method: 'POST',
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify({
                                    fecha: getFechaFormateada(),
                                    hora: time,
                                    modo: 'admin'
                                })
                            });
                            const resData = await response.json();
                            if (response.ok) {
                                alert('Horario bloqueado con éxito. En la vista de clientes aparecerá como ocupado.');
                                await renderSchedule();
                            } else {
                                alert(resData.error || 'No se pudo bloquear el horario.');
                            }
                        } catch (err) {
                            console.error(err);
                            alert('Error al conectar con el servidor.');
                        }
                    }
                }
            });
        }

        const actualizarVisualBoton = (nuevoEstado) => {
            const st = getBtnStyleAndText(nuevoEstado);
            if (quickHeaderConfirm) {
                quickHeaderConfirm.textContent = st.text;
                quickHeaderConfirm.style.backgroundColor = st.bg;
            }
            if (confirmButton) {
                confirmButton.textContent = st.text;
                confirmButton.style.backgroundColor = st.bg;
            }
        };

        if (selectAsistencia) {
            selectAsistencia.addEventListener('change', () => {
                actualizarVisualBoton(selectAsistencia.value);
            });
        }

        const groupDesc = block.querySelector('.group-descripcion-revision');
        const inputDesc = block.querySelector('.input-descripcion-revision');
        const wordCounterLbl = block.querySelector('.word-counter-lbl');
        const groupRefaccion = block.querySelector('.group-refaccion-instalacion');
        const inputRefaccion = block.querySelector('.input-refaccion-instalacion');

        const contarPalabras = (txt) => String(txt || '').trim().split(/\s+/).filter(Boolean).length;

        const actualizarContadorPalabras = () => {
            if (!inputDesc || !wordCounterLbl) return;
            const numPalabras = contarPalabras(inputDesc.value);
            wordCounterLbl.textContent = `${numPalabras} / 70 palabras`;
            if (numPalabras > 70) {
                wordCounterLbl.style.color = '#e57373';
                wordCounterLbl.textContent = `⚠️ Excediste el límite de 70 palabras (${numPalabras} / 70 palabras)`;
                inputDesc.style.border = '2px solid #bd1b1b';
            } else {
                wordCounterLbl.style.color = '#aaaaaa';
                inputDesc.style.border = '1px solid #333333';
            }
        };

        if (inputDesc) {
            actualizarContadorPalabras();
            inputDesc.addEventListener('input', actualizarContadorPalabras);
        }

        if (selectServicio) {
            selectServicio.addEventListener('change', () => {
                if (selectServicio.value === 'Servicio') {
                    if (groupKm) groupKm.style.display = '';
                    if (groupDesc) groupDesc.style.display = 'none';
                    if (groupRefaccion) groupRefaccion.style.display = 'none';
                } else if (selectServicio.value === 'Revision') {
                    if (groupKm) groupKm.style.display = 'none';
                    if (groupDesc) groupDesc.style.display = '';
                    if (groupRefaccion) groupRefaccion.style.display = 'none';
                } else if (selectServicio.value === 'Instalacion') {
                    if (groupKm) groupKm.style.display = 'none';
                    if (groupDesc) groupDesc.style.display = 'none';
                    if (groupRefaccion) groupRefaccion.style.display = '';
                } else {
                    if (groupKm) groupKm.style.display = 'none';
                    if (groupDesc) groupDesc.style.display = 'none';
                    if (groupRefaccion) groupRefaccion.style.display = 'none';
                }

                if (!isAdminPage && selectServicio.value === 'Revision') {
                    const countRev = ultimasCitasCargadas.filter((c) => {
                        const serv = (c.tipo_servicio || c.servicio || '').toLowerCase();
                        if (c.hora === time) return false;
                        return serv.includes('revision') || serv.includes('revisión');
                    }).length;

                    if (countRev >= 3) {
                        mostrarAlertaRevisionesSaturadas();
                        selectServicio.value = '';
                        if (groupDesc) groupDesc.style.display = 'none';
                    }
                }
            });
        }

        const procesarCambioAsistencia = async () => {
            const actual = selectAsistencia ? selectAsistencia.value : asistencia;
            let siguiente = 'Confirmada';
            if (actual === 'Pendiente') siguiente = 'Confirmada';
            else if (actual === 'Confirmada') siguiente = 'No asistio';
            else if (actual === 'No asistio') siguiente = 'Reagendaron';
            else if (actual === 'Reagendaron') siguiente = 'No reagendaron';
            else if (actual === 'No reagendaron') siguiente = 'Pendiente';

            if (selectAsistencia) selectAsistencia.value = siguiente;
            actualizarVisualBoton(siguiente);

            try {
                const response = await fetch('/api/citas/asistencia', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        fecha: getFechaFormateada(),
                        hora: time,
                        asistencia: siguiente
                    })
                });
                const resData = await response.json();
                if (!response.ok) {
                    alert(resData.error || 'No se pudo actualizar la asistencia.');
                }
            } catch (err) {
                console.error(err);
                alert('Error al conectar con el servidor.');
            }
        };

        if (quickHeaderConfirm) {
            quickHeaderConfirm.addEventListener('click', async (e) => {
                e.stopPropagation();
                await procesarCambioAsistencia();
            });
        }

        if (confirmButton) {
            confirmButton.addEventListener('click', async (e) => {
                e.stopPropagation();
                await procesarCambioAsistencia();
            });
        }

        if (disableForClient) {
            inputs.forEach((input) => input.setAttribute('disabled', 'disabled'));
            saveButton.disabled = true;
            if (cancelButton) cancelButton.disabled = true;
        }

        block.querySelector('.time-header').addEventListener('click', () => {
            block.querySelector('.time-content').classList.toggle('active');
        });

        const selectAdic = block.querySelector('.input-adicionales');
        if (selectAdic) {
            selectAdic.querySelectorAll('option').forEach((option) => {
                option.addEventListener('mousedown', function (e) {
                    e.preventDefault();
                    this.selected = !this.selected;
                    return false;
                });
            });
        }

        saveButton.addEventListener('click', async () => {
            const kmInput = block.querySelector('.input-kilometraje');
            const descInput = block.querySelector('.input-descripcion-revision');
            const refaccionInput = block.querySelector('.input-refaccion-instalacion');
            const asistInput = block.querySelector('.input-asistencia');
            const listaAdic = selectAdic ? Array.from(selectAdic.selectedOptions).map((opt) => opt.value) : [];

            const servVal = block.querySelector('.input-servicio').value;
            let descFinal = '';
            if (servVal === 'Revision' && descInput) {
                descFinal = descInput.value.trim();
            } else if (servVal === 'Instalacion' && refaccionInput) {
                descFinal = refaccionInput.value.trim();
            }

            const payload = {
                fecha: getFechaFormateada(),
                hora: time,
                nombre_cita: block.querySelector('.input-nombre').value.trim(),
                telefono: block.querySelector('.input-telefono').value.trim(),
                modelo: block.querySelector('.input-modelo').value.trim(),
                anio_vehiculo: block.querySelector('.input-anio-vehiculo').value.trim() || null,
                no_cliente: block.querySelector('.input-no-cliente') ? block.querySelector('.input-no-cliente').value.trim() : '',
                placa: block.querySelector('.input-placa').value.trim(),
                color: block.querySelector('.input-color').value.trim(),
                correo: block.querySelector('.input-correo').value.trim(),
                no_serie: block.querySelector('.input-serie').value.trim().toUpperCase(),
                tipo_servicio: servVal,
                kilometraje: (kmInput && servVal === 'Servicio') ? kmInput.value : '',
                descripcion: descFinal,
                adicionales: (isAdminPage && selectAdic) ? JSON.stringify(listaAdic) : '',
                asistencia: asistInput ? asistInput.value : 'Pendiente',
                no_orden: block.querySelector('.input-no-orden') ? block.querySelector('.input-no-orden').value.trim() : '',
                servicio: window.moduloSeleccionado || 'Servicio',
                modo: isAdminPage ? 'admin' : 'cliente'
            };

            if (!payload.nombre_cita) {
                alert('Por favor introduce el nombre de la cita.');
                block.querySelector('.input-nombre').focus();
                return;
            }

            if (!payload.no_serie) {
                alert('El Número de Serie (No. de Serie) es un campo OBLIGATORIO.');
                block.querySelector('.input-serie').focus();
                return;
            }

            if (payload.no_serie.length !== 17) {
                alert(`El Número de Serie (VIN) debe tener exactamente 17 caracteres. (Ingresaste ${payload.no_serie.length} caracteres).`);
                block.querySelector('.input-serie').focus();
                return;
            }

            if (payload.tipo_servicio === 'Servicio' && !payload.kilometraje) {
                alert('Por favor selecciona el kilometraje del servicio (ej. 10,000 km).');
                if (kmInput) kmInput.focus();
                return;
            }

            if (payload.tipo_servicio === 'Instalacion' && !payload.descripcion) {
                alert('Por favor ingresa el nombre o descripción de la refacción que se instalará.');
                if (refaccionInput) refaccionInput.focus();
                return;
            }

            if (payload.tipo_servicio === 'Revision') {
                const numPalabras = descInput ? descInput.value.trim().split(/\s+/).filter(Boolean).length : 0;
                if (numPalabras > 70) {
                    alert(`La descripción del motivo de la revisión no debe exceder de 70 palabras. (Actualmente ingresaste ${numPalabras} palabras).`);
                    if (descInput) descInput.focus();
                    return;
                }
            }

            if (!isAdminPage && payload.tipo_servicio === 'Revision') {
                const countRev = ultimasCitasCargadas.filter((c) => {
                    const serv = (c.tipo_servicio || c.servicio || '').toLowerCase();
                    if (c.hora === time) return false;
                    return serv.includes('revision') || serv.includes('revisión');
                }).length;

                if (countRev >= 3) {
                    mostrarAlertaRevisionesSaturadas();
                    return;
                }
            }

            try {
                const response = await fetch('/api/citas', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload)
                });
                const result = await response.json();

                if (response.ok) {
                    const indicador = block.querySelector('.status-indicator');
                    indicador.textContent = `Ocupado - ${payload.nombre_cita}`;
                    indicador.style.color = '#bd1b1b';

                    inputs.forEach((input) => input.setAttribute('disabled', 'disabled'));
                    saveButton.disabled = true;
                    saveButton.textContent = 'Horario Ocupado';

                    if (window.mostrarModalTicketConFolio) {
                        window.mostrarModalTicketConFolio(payload, result.folio);
                    }
                    await renderSchedule();
                } else if (response.status === 409) {
                    alert('Ese horario ya está ocupado.');
                } else {
                    if (result.saturado || (result.error && (result.error.toLowerCase().includes('saturada') || result.error.toLowerCase().includes('saturado')))) {
                        mostrarAlertaRevisionesSaturadas();
                    } else {
                        alert(result.error || 'No se pudo guardar la cita.');
                    }
                }
            } catch (error) {
                console.error(error);
                alert('Error al guardar la cita.');
            }
        });

        if (cancelButton) {
            cancelButton.addEventListener('click', async () => {
                if (confirm('¿Liberar este horario y borrarlo de la base de datos?')) {
                    try {
                        const response = await fetch('/api/citas', {
                            method: 'DELETE',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({
                                fecha: getFechaFormateada(),
                                hora: time,
                                modo: isAdminPage ? 'admin' : 'cliente'
                            })
                        });

                        const resData = await response.json();

                        if (response.ok) {
                            alert(resData.message || 'Horario liberado con éxito.');
                            await renderSchedule();
                        } else {
                            alert(resData.error || 'No se pudo liberar el horario: ' + resData.error);
                        }
                    } catch (error) {
                        console.error(error);
                        alert('Error al intentar eliminar el registro.');
                    }
                }
            });
        }

        scheduleContainer.appendChild(block);
        return block;
    }

    function addExtraSlot() {
        const inputTime = document.getElementById('extra-time').value;
        if (!inputTime) return alert('Por favor selecciona una hora.');

        const [hours, minutes] = inputTime.split(':').map(Number);
        if (isNaN(hours) || isNaN(minutes)) return alert('Horario no válido.');

        const ampm = hours >= 12 ? 'PM' : 'AM';
        let displayHours = hours > 12 ? hours - 12 : hours;
        if (displayHours === 0) displayHours = 12;

        const timeFormatted = `${String(displayHours).padStart(2, '0')}:${String(minutes).padStart(2, '0')} ${ampm}`;

        // Verificar si ya existe el bloque en pantalla
        const existingBlock = scheduleContainer.querySelector(`[data-time="${timeFormatted}"]`);
        if (existingBlock) {
            existingBlock.scrollIntoView({ behavior: 'smooth', block: 'center' });
            const content = existingBlock.querySelector('.time-content');
            if (content) content.classList.add('active');
            alert(`El horario ${timeFormatted} ya existe en el listado.`);
            return;
        }

        const newBlock = createTimeBlock(timeFormatted);
        if (newBlock) {
            newBlock.scrollIntoView({ behavior: 'smooth', block: 'center' });
            const content = newBlock.querySelector('.time-content');
            if (content) content.classList.add('active');
        }

        document.getElementById('extra-time').value = '';
    }
});