import express from 'express';
import crypto from 'crypto';
import mysql from 'mysql2/promise';

const router = express.Router();

const pool = mysql.createPool({
    host: 'localhost',
    user: 'root',
    password: 'Fratello123',
    database: 'proyecto_mazda',
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
});

const ENCRYPTION_SECRET = process.env.MAZDA_ENCRYPTION_SECRET || 'mazda-prepicking-secret-2026';

function getEncryptionKey() {
    return crypto.createHash('sha256').update(ENCRYPTION_SECRET).digest();
}

function encryptPayload(payload) {
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv('aes-256-gcm', getEncryptionKey(), iv);
    const data = Buffer.from(JSON.stringify(payload), 'utf8');
    const encrypted = Buffer.concat([cipher.update(data), cipher.final()]);
    const tag = cipher.getAuthTag();
    return `${iv.toString('hex')}:${tag.toString('hex')}:${encrypted.toString('hex')}`;
}

function decryptPayload(value) {
    if (!value) return {};
    const [ivHex, tagHex, encryptedHex] = value.split(':');
    const iv = Buffer.from(ivHex, 'hex');
    const tag = Buffer.from(tagHex, 'hex');
    const encrypted = Buffer.from(encryptedHex, 'hex');
    const decipher = crypto.createDecipheriv('aes-256-gcm', getEncryptionKey(), iv);
    decipher.setAuthTag(tag);
    const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()]);
    return JSON.parse(decrypted.toString('utf8'));
}

async function ensureCitasTable() {
    try {
        const tempConn = await mysql.createConnection({
            host: 'localhost',
            user: 'root',
            password: 'Fratello123'
        });
        await tempConn.query('CREATE DATABASE IF NOT EXISTS proyecto_mazda');
        await tempConn.end();

        await pool.query(`
            CREATE TABLE IF NOT EXISTS citas (
                id INT AUTO_INCREMENT PRIMARY KEY,
                fecha DATE NOT NULL,
                hora VARCHAR(10) NOT NULL,
                folio VARCHAR(50),
                estado VARCHAR(20) DEFAULT 'Ocupado',
                nombre_cita VARCHAR(255),
                telefono VARCHAR(50),
                modelo VARCHAR(100),
                anio_vehiculo VARCHAR(20),
                no_cliente VARCHAR(50),
                placa VARCHAR(50),
                color VARCHAR(50),
                correo VARCHAR(255),
                no_serie VARCHAR(100),
                tipo_servicio VARCHAR(100),
                datos_encriptados TEXT,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                UNIQUE KEY unique_fecha_hora (fecha, hora)
            )
        `);

        // Verificar columnas existentes para agregar las que falten sin errores
        const [columns] = await pool.query(`SHOW COLUMNS FROM citas`);
        const colNames = columns.map((c) => c.Field);

        const columnasRequeridas = [
            { name: 'folio', type: 'VARCHAR(50)' },
            { name: 'estado', type: "VARCHAR(20) DEFAULT 'Ocupado'" },
            { name: 'servicio', type: "VARCHAR(100) NULL DEFAULT 'Servicio'" },
            { name: 'datos_encriptados', type: 'TEXT' },
            { name: 'nombre_cita', type: 'VARCHAR(255)' },
            { name: 'telefono', type: 'VARCHAR(50)' },
            { name: 'modelo', type: 'VARCHAR(100)' },
            { name: 'anio_vehiculo', type: 'VARCHAR(20)' },
            { name: 'no_cliente', type: 'VARCHAR(50)' },
            { name: 'placa', type: 'VARCHAR(50)' },
            { name: 'color', type: 'VARCHAR(50)' },
            { name: 'correo', type: 'VARCHAR(255)' },
            { name: 'no_serie', type: 'VARCHAR(100)' },
            { name: 'tipo_servicio', type: 'VARCHAR(100)' },
            { name: 'kilometraje', type: 'VARCHAR(50)' },
            { name: 'asistencia', type: "VARCHAR(50) DEFAULT 'Pendiente'" },
            { name: 'no_orden', type: 'VARCHAR(100)' },
            { name: 'descripcion', type: 'TEXT' },
            { name: 'adicionales', type: 'TEXT' },
            { name: 'created_at', type: 'TIMESTAMP DEFAULT CURRENT_TIMESTAMP' },
            { name: 'updated_at', type: 'TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP' }
        ];

        // Asegurar que la columna hora sea de tipo VARCHAR para soportar el formato AM/PM (ej. "07:00 AM")
        await pool.query(`ALTER TABLE citas MODIFY COLUMN hora VARCHAR(20) NOT NULL`).catch(() => {});
        if (colNames.includes('servicio')) {
            await pool.query(`ALTER TABLE citas MODIFY COLUMN servicio VARCHAR(100) NULL DEFAULT 'Servicio'`).catch(() => {});
        }

        for (const col of columnasRequeridas) {
            if (!colNames.includes(col.name)) {
                await pool.query(`ALTER TABLE citas ADD COLUMN ${col.name} ${col.type}`).catch(() => {});
            }
        }

        // Agregar restricción de clave única para (fecha, hora) para evitar duplicados en MySQL
        await pool.query(`ALTER TABLE citas ADD UNIQUE KEY unique_fecha_hora (fecha, hora)`).catch(() => {});
    } catch (error) {
        console.error('❌ Error al preparar la base de datos o tabla de citas:', error.message);
    }
}

ensureCitasTable().catch((error) => {
    console.error('❌ Error al preparar la tabla de citas:', error);
});

router.get('/api/citas', async (req, res) => {
    const { fecha } = req.query;
    if (!fecha) return res.status(400).json({ error: 'La fecha es requerida' });

    try {
        await ensureCitasTable();
        const [rows] = await pool.query(
            'SELECT fecha, hora, folio, estado, tipo_servicio, servicio, datos_encriptados FROM citas WHERE fecha = ? ORDER BY hora ASC',
            [fecha]
        );

        const citas = rows.map((row) => ({
            fecha: row.fecha,
            hora: row.hora,
            folio: row.folio,
            estado: row.estado || 'Ocupado',
            ocupado: true,
            nombre_cita: 'Ocupado',
            tipo_servicio: row.tipo_servicio || row.servicio || ''
        }));

        return res.json(citas);
    } catch (error) {
        console.error('Error al obtener citas:', error);
        return res.status(500).json({ error: error.message });
    }
});

router.get('/api/citas/admin', async (req, res) => {
    const { fecha, mes, anio, tipo } = req.query;

    try {
        await ensureCitasTable();
        let query = 'SELECT *, DATE_FORMAT(fecha, "%Y-%m-%d") AS fecha_str FROM citas';
        let params = [];

        if (tipo === 'anio' || (!fecha && !mes && anio)) {
            const targetAnio = parseInt(anio || (fecha ? fecha.split('-')[0] : new Date().getFullYear()), 10);
            query += ' WHERE YEAR(fecha) = ? ORDER BY fecha ASC, hora ASC';
            params.push(targetAnio);
        } else if (tipo === 'mes' || (!fecha && mes)) {
            let targetAnio = parseInt(anio || (fecha ? fecha.split('-')[0] : new Date().getFullYear()), 10);
            let targetMes = parseInt(mes !== undefined ? mes : (fecha ? fecha.split('-')[1] : (new Date().getMonth() + 1)), 10);
            query += ' WHERE YEAR(fecha) = ? AND MONTH(fecha) = ? ORDER BY fecha ASC, hora ASC';
            params.push(targetAnio, targetMes);
        } else {
            if (!fecha) return res.status(400).json({ error: 'La fecha es requerida' });
            query += ' WHERE fecha = ? ORDER BY hora ASC';
            params.push(fecha);
        }

        const [rows] = await pool.query(query, params);

        const citas = rows.map((row) => {
            let datos = {};
            if (row.datos_encriptados) {
                try {
                    datos = decryptPayload(row.datos_encriptados);
                } catch (error) {
                    console.error('Error al descifrar cita:', error);
                }
            }

            let fechaFormatted = row.fecha_str;
            if (!fechaFormatted && row.fecha) {
                if (row.fecha instanceof Date) {
                    const y = row.fecha.getFullYear();
                    const m = String(row.fecha.getMonth() + 1).padStart(2, '0');
                    const d = String(row.fecha.getDate()).padStart(2, '0');
                    fechaFormatted = `${y}-${m}-${d}`;
                } else {
                    fechaFormatted = String(row.fecha).split('T')[0];
                }
            }

            return {
                id: row.id,
                fecha: fechaFormatted || row.fecha,
                hora: row.hora,
                folio: row.folio,
                estado: row.estado,
                servicio: row.servicio || datos.servicio,
                nombre_cita: row.nombre_cita || datos.nombre_cita,
                telefono: row.telefono || datos.telefono,
                modelo: row.modelo || datos.modelo,
                anio_vehiculo: row.anio_vehiculo || datos.anio_vehiculo,
                no_cliente: row.no_cliente || datos.no_cliente,
                placa: row.placa || datos.placa,
                color: row.color || datos.color,
                correo: row.correo || datos.correo,
                no_serie: row.no_serie || datos.no_serie,
                tipo_servicio: row.tipo_servicio || datos.tipo_servicio,
                kilometraje: row.kilometraje || datos.kilometraje,
                descripcion: row.descripcion || datos.descripcion || '',
                adicionales: row.adicionales || datos.adicionales || '',
                asistencia: row.asistencia || datos.asistencia || 'Pendiente',
                no_orden: row.no_orden || datos.no_orden || '',
                ...datos
            };
        });

        return res.json(citas);
    } catch (error) {
        console.error('Error al obtener citas para admin:', error);
        return res.status(500).json({ error: error.message });
    }
});

router.post('/api/citas', async (req, res) => {
    const {
        fecha,
        hora,
        nombre_cita,
        telefono,
        modelo,
        anio_vehiculo,
        no_cliente,
        placa,
        color,
        correo,
        no_serie,
        tipo_servicio,
        kilometraje,
        descripcion = '',
        adicionales = '',
        asistencia = 'Pendiente',
        no_orden = '',
        servicio,
        folio,
        modo = 'cliente'
    } = req.body;

    if (!fecha || !hora) {
        return res.status(400).json({ error: 'La fecha y la hora son obligatorias.' });
    }

    try {
        await ensureCitasTable();

        const payload = {
            nombre_cita: nombre_cita || '',
            telefono: telefono || '',
            modelo: modelo || '',
            anio_vehiculo: anio_vehiculo || '',
            no_cliente: no_cliente || '',
            placa: placa || '',
            color: color || '',
            correo: correo || '',
            no_serie: no_serie || '',
            tipo_servicio: tipo_servicio || servicio || 'Servicio',
            kilometraje: kilometraje || '',
            descripcion: descripcion || '',
            adicionales: adicionales || '',
            asistencia: asistencia || 'Pendiente',
            no_orden: no_orden || ''
        };

        const encryptedPayload = encryptPayload(payload);
        const folioFinal = folio || `MZ-${Math.floor(100000 + Math.random() * 900000)}`;
        const servFinal = tipo_servicio || servicio || 'Servicio';
        const kmFinal = kilometraje || '';
        const descFinal = descripcion || '';
        const adicFinal = adicionales || '';
        const asistFinal = asistencia || 'Pendiente';
        const ordenFinal = no_orden || '';

        const [existingRows] = await pool.query('SELECT id, folio FROM citas WHERE fecha = ? AND hora = ?', [fecha, hora]);

        if (modo !== 'admin' && (servFinal.toLowerCase().includes('revision') || servFinal.toLowerCase().includes('revisión'))) {
            const [revisionRows] = await pool.query(
                `SELECT id, hora FROM citas 
                 WHERE fecha = ? AND (LOWER(tipo_servicio) LIKE '%revision%' OR LOWER(servicio) LIKE '%revision%' OR LOWER(tipo_servicio) LIKE '%revisión%' OR LOWER(servicio) LIKE '%revisión%')`,
                [fecha]
            );

            const esMismaCitaRevision = existingRows.length > 0 && revisionRows.some(r => r.hora === hora);
            if (!esMismaCitaRevision && revisionRows.length >= 3) {
                return res.status(400).json({ 
                    error: 'Una disculpa, revisiones saturadas, seleccione otro día.',
                    saturado: true 
                });
            }
        }

        if (existingRows.length > 0) {
            if (modo !== 'admin') {
                return res.status(409).json({ error: 'Ese horario ya está ocupado y bloqueado permanentemente.' });
            }

            // MODO ADMIN: ACTUALIZACIÓN EXPLICITA EN LA MISMA FILA (NUNCA DUPLICA)
            const targetId = existingRows[0].id;
            const folioExistente = existingRows[0].folio || folioFinal;

            await pool.query(
                `UPDATE citas SET
                    folio = ?,
                    estado = 'Ocupado',
                    servicio = ?,
                    nombre_cita = ?,
                    telefono = ?,
                    modelo = ?,
                    anio_vehiculo = ?,
                    no_cliente = ?,
                    placa = ?,
                    color = ?,
                    correo = ?,
                    no_serie = ?,
                    tipo_servicio = ?,
                    kilometraje = ?,
                    descripcion = ?,
                    adicionales = ?,
                    asistencia = ?,
                    no_orden = ?,
                    datos_encriptados = ?,
                    updated_at = NOW()
                 WHERE id = ?`,
                [
                    folioExistente, servFinal,
                    payload.nombre_cita, payload.telefono, payload.modelo, payload.anio_vehiculo,
                    payload.no_cliente, payload.placa, payload.color, payload.correo, payload.no_serie, servFinal, kmFinal, descFinal, adicFinal, asistFinal, ordenFinal,
                    encryptedPayload,
                    targetId
                ]
            );

            return res.status(200).json({ mensaje: 'Cita actualizada con éxito', folio: folioExistente, ocupada: true });
        } else {
            // REGISTRO DE NUEVA CITA
            await pool.query(
                `INSERT INTO citas (
                    fecha, hora, folio, estado, servicio,
                    nombre_cita, telefono, modelo, anio_vehiculo, no_cliente, placa, color, correo, no_serie, tipo_servicio, kilometraje, descripcion, adicionales, asistencia, no_orden,
                    datos_encriptados, updated_at
                 ) VALUES (?, ?, ?, 'Ocupado', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())`,
                [
                    fecha, hora, folioFinal, servFinal,
                    payload.nombre_cita, payload.telefono, payload.modelo, payload.anio_vehiculo,
                    payload.no_cliente, payload.placa, payload.color, payload.correo, payload.no_serie, servFinal, kmFinal, descFinal, adicFinal, asistFinal, ordenFinal,
                    encryptedPayload
                ]
            );

            return res.status(201).json({ mensaje: 'Cita registrada con éxito', folio: folioFinal, ocupada: true });
        }
    } catch (error) {
        console.error('Error al guardar cita:', error);
        return res.status(500).json({ error: error.message });
    }
});

router.post('/api/citas/asistencia', async (req, res) => {
    const { fecha, hora, asistencia } = req.body;
    if (!fecha || !hora || !asistencia) {
        return res.status(400).json({ error: 'La fecha, hora y estado de asistencia son obligatorios.' });
    }

    try {
        await ensureCitasTable();
        const [existing] = await pool.query('SELECT id, datos_encriptados FROM citas WHERE fecha = ? AND hora = ?', [fecha, hora]);
        if (existing.length === 0) {
            return res.status(404).json({ error: 'No se encontró la cita especificada.' });
        }

        let datos = {};
        if (existing[0].datos_encriptados) {
            try { datos = decryptPayload(existing[0].datos_encriptados); } catch (e) {}
        }
        datos.asistencia = asistencia;
        const encrypted = encryptPayload(datos);

        await pool.query(
            'UPDATE citas SET asistencia = ?, datos_encriptados = ?, updated_at = NOW() WHERE id = ?',
            [asistencia, encrypted, existing[0].id]
        );

        return res.json({ mensaje: 'Asistencia actualizada con éxito', asistencia });
    } catch (error) {
        console.error('Error al actualizar asistencia:', error);
        return res.status(500).json({ error: error.message });
    }
});

router.post('/api/citas/bloquear', async (req, res) => {
    const { fecha, hora, modo = 'cliente' } = req.body;
    if (!fecha || !hora) {
        return res.status(400).json({ error: 'La fecha y la hora son requeridas.' });
    }

    if (modo !== 'admin') {
        return res.status(403).json({ error: 'Solo el administrador puede bloquear horarios.' });
    }

    try {
        await ensureCitasTable();
        const [existing] = await pool.query('SELECT id FROM citas WHERE fecha = ? AND hora = ?', [fecha, hora]);

        const payload = {
            nombre_cita: 'Horario Bloqueado',
            telefono: '-',
            modelo: '-',
            anio_vehiculo: '-',
            no_cliente: '-',
            placa: '-',
            color: '-',
            correo: '-',
            no_serie: 'BLOQUEADOADMIN00',
            tipo_servicio: 'Otro',
            kilometraje: '',
            asistencia: 'Pendiente',
            no_orden: ''
        };
        const encrypted = encryptPayload(payload);
        const folioFinal = `MZ-BLK-${Math.floor(100000 + Math.random() * 900000)}`;

        if (existing.length > 0) {
            await pool.query(
                `UPDATE citas SET
                    folio = ?,
                    estado = 'Bloqueado',
                    nombre_cita = 'Horario Bloqueado',
                    no_serie = 'BLOQUEADOADMIN00',
                    tipo_servicio = 'Otro',
                    datos_encriptados = ?,
                    updated_at = NOW()
                 WHERE id = ?`,
                [folioFinal, encrypted, existing[0].id]
            );
            return res.json({ mensaje: 'Horario bloqueado con éxito por Administrador.', ocupada: true, estado: 'Bloqueado' });
        } else {
            await pool.query(
                `INSERT INTO citas (
                    fecha, hora, folio, estado, servicio,
                    nombre_cita, no_serie, tipo_servicio, datos_encriptados, updated_at
                 ) VALUES (?, ?, ?, 'Bloqueado', 'Otro', 'Horario Bloqueado', 'BLOQUEADOADMIN00', 'Otro', ?, NOW())`,
                [fecha, hora, folioFinal, encrypted]
            );
            return res.json({ mensaje: 'Horario bloqueado con éxito por Administrador.', ocupada: true, estado: 'Bloqueado' });
        }
    } catch (error) {
        console.error('Error al bloquear cita:', error);
        return res.status(500).json({ error: error.message });
    }
});

router.delete('/api/citas', async (req, res) => {
    const { fecha, hora, modo = 'cliente' } = req.body;
    if (!fecha || !hora) return res.status(400).json({ error: 'La fecha y la hora son obligatorias.' });

    if (modo !== 'admin') {
        return res.status(403).json({ error: 'Los horarios agendados están bloqueados permanentemente para clientes.' });
    }

    try {
        await ensureCitasTable();
        await pool.query('DELETE FROM citas WHERE fecha = ? AND hora = ?', [fecha, hora]);
        return res.json({ message: 'Horario liberado con éxito (Cita eliminada por Administrador)' });
    } catch (error) {
        console.error('Error al eliminar cita:', error);
        return res.status(500).json({ error: error.message });
    }
});

export { pool };
export default router;