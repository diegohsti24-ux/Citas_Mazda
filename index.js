import express from 'express';
import rutas from './rutas/rutas.js';
import apiWasapi from './api/server.js'; // 👈 AGREGAMOS ESTA IMPORTACIÓN

const app = express();

app.set('views', [
    'views',
    'views_cliente'
]);
app.set('view engine', 'ejs');
app.use(express.urlencoded({ extended: true }));
app.use(express.json({ limit: '1mb' }));

// Servir archivos estáticos
app.use('/css', express.static('css'));
app.use('/js', express.static('js'));
app.use('/prepick', express.static('prepick'));
app.use('/video_inicio', express.static('video_inicio'));
app.use('/img', express.static('img'));

// Conectar las rutas de tu API de Citas y WhatsApp 
app.use(apiWasapi); // 👈 AGREGAMOS ESTA LÍNEA AQUÍ

// Tus otras rutas de la interfaz web
app.use("/", rutas);

// Error 404 para rutas que no existan en ningún lado
app.use((req, res, next) => {
    res.status(404).send("Pagina no encontrada");
});

const port = process.env.PORT || 5000;

process.on('uncaughtException', (err) => {
    console.error('Error no capturado:', err);
});

process.on('unhandledRejection', (err) => {
    console.error('Promesa rechazada no manejada:', err);
});
    
app.listen(5000, () => {
    console.log(`Servidor iniciado en http://localhost:5000`);
});