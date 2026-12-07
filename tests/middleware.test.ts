import { describe, it, expect } from 'vitest';
import { NextRequest } from 'next/server';
import { middleware } from '@/middleware';
import { crearSesion, COOKIE_SESION } from '@/backend/sesion';

async function pedir(ruta: string, { cookie = '', method = 'GET' } = {}) {
  const req = new NextRequest(`http://localhost${ruta}`, { method, headers: cookie ? { cookie } : {} });
  return middleware(req);
}
const conSesion = async (rol: 'Admin' | 'Cliente') => `${COOKIE_SESION}=${await crearSesion(7, rol)}`;
const destino = (res: Response) => res.headers.get('location');

describe('middleware: API de administracion', () => {
  it('sin sesion responde 401', async () => {
    expect((await pedir('/api/admin/usuarios')).status).toBe(401);
  });

  it('con cookies inventadas del esquema anterior responde 401', async () => {
    const res = await pedir('/api/admin/usuarios', { cookie: 'sesion_activa=1; user_role=Admin' });
    expect(res.status).toBe(401);
  });

  it('con una sesion de Cliente alterada a Admin responde 401', async () => {
    const token = (await crearSesion(7, 'Cliente')).replace('.Cliente.', '.Admin.');
    expect((await pedir('/api/admin/usuarios', { cookie: `${COOKIE_SESION}=${token}` })).status).toBe(401);
  });

  it('un Cliente no puede usar la API de admin', async () => {
    expect((await pedir('/api/admin/usuarios', { cookie: await conSesion('Cliente') })).status).toBe(401);
  });

  it('un Cliente si puede consultar GET /api/admin/obras', async () => {
    const res = await pedir('/api/admin/obras', { cookie: await conSesion('Cliente') });
    expect(res.status).toBe(200);
  });

  it('un Admin con sesion firmada pasa', async () => {
    const res = await pedir('/api/admin/usuarios', { cookie: await conSesion('Admin') });
    expect(res.status).toBe(200);
    expect(destino(res)).toBeNull();
  });
});

describe('middleware: paginas', () => {
  it('/admin sin sesion redirige a /login', async () => {
    expect(destino(await pedir('/admin/miembros'))).toBe('http://localhost/login');
  });

  it('/comprar-boletos con sesion de Admin redirige a /login', async () => {
    expect(destino(await pedir('/comprar-boletos', { cookie: await conSesion('Admin') }))).toBe('http://localhost/login');
  });

  it('/login con sesion de Cliente redirige a /comprar-boletos', async () => {
    expect(destino(await pedir('/login', { cookie: await conSesion('Cliente') }))).toBe('http://localhost/comprar-boletos');
  });

  it('/ con sesion de Admin redirige al panel', async () => {
    expect(destino(await pedir('/', { cookie: await conSesion('Admin') }))).toBe('http://localhost/admin/miembros');
  });

  it('una sesion expirada cuenta como sin sesion', async () => {
    const vieja = await crearSesion(7, 'Admin', Date.now() - 2 * 60 * 60 * 1000);
    expect(destino(await pedir('/admin/miembros', { cookie: `${COOKIE_SESION}=${vieja}` }))).toBe('http://localhost/login');
  });
});
