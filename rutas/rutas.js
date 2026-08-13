import { Router } from 'express';
const router = Router();

const users = [
  { username: 'admin', password: 'Mazda123', role: 'admin' }
];

router.get('/', (req, res) => {
  res.render('menu', { titulo: 'inicio' });
});

router.get('/login', (req, res) => {
  res.render('seccion/filtro', { titulo: 'filtro', error: null });
});

router.get('/views/seccion/filtro', (req, res) => {
  res.redirect('/login');
});

router.get('/views/seccion/registro', (req, res) => {
  res.render('seccion/registro', { titulo: 'registro' });
});

router.post('/login', (req, res) => {
  const { username, password } = req.body;
  console.log('Intento de login:', { username });

  const user = users.find(
    (item) => item.username === username && item.password === password
  );

  if (!user) {
    return res.render('seccion/filtro', {
      titulo: 'filtro',
      error: 'Usuario o contraseña incorrectos'
    });
  }

  return res.redirect('/pagAdmin');
});

router.get('/pagAdmin', (req, res) => {
  res.render('citas/pagAdmin', { username: 'admin' });
});

router.get('/espacio_cli', (req, res) => {
  res.render('espacio_cli', { titulo: 'espacio_cli' });
});

export default router;