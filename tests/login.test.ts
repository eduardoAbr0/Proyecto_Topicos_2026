import { describe, it, expect, vi, beforeEach } from 'vitest';
import bcrypt from 'bcryptjs';
import { POST } from '@/app/api/auth/login/route';
import { verificarSesion, COOKIE_SESION } from '@/backend/sesion';
import { obtenerUsuarioPorUsername } from '@/backend/models/ModelUsuarios';

vi.mock('@/backend/models/ModelUsuarios', () => ({ obtenerUsuarioPorUsername: vi.fn() }));
const buscarUsuario = vi.mocked(obtenerUsuarioPorUsername);

const hash = bcrypt.hashSync('secreta', 4);
const captcha = (success: boolean) =>
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ json: async () => ({ success }) }));

const login = (body: object, url = 'http://localhost/api/auth/login') =>
  POST(new Request(url, { method: 'POST', body: JSON.stringify(body) }));
const cookieSesion = (res: Response) =>
  res.headers.getSetCookie().find((c) => c.startsWith(`${COOKIE_SESION}=`));

beforeEach(() => {
  vi.unstubAllGlobals();
  buscarUsuario.mockReset();
});

describe('POST /api/auth/login', () => {
  it('captcha rechazado: 400 y no consulta la base', async () => {
    captcha(false);
    const res = await login({ username: 'ana', password: 'secreta', turnstileToken: 'x' });
    expect(res.status).toBe(400);
    expect(buscarUsuario).not.toHaveBeenCalled();
  });

  it('usuario inexistente: 401 sin cookie', async () => {
    captcha(true);
    buscarUsuario.mockResolvedValue(undefined);
    const res = await login({ username: 'nadie', password: 'x', turnstileToken: 'x' });
    expect(res.status).toBe(401);
    expect(cookieSesion(res)).toBeUndefined();
  });

  it('contrasena incorrecta: 401 sin cookie', async () => {
    captcha(true);
    buscarUsuario.mockResolvedValue({ id_usuario: 3, passw: hash, rol: 'Admin' });
    const res = await login({ username: 'ana', password: 'otra', turnstileToken: 'x' });
    expect(res.status).toBe(401);
    expect(cookieSesion(res)).toBeUndefined();
  });

  it('login correcto: cookie de sesion firmada, httpOnly y sin Secure por HTTP', async () => {
    captcha(true);
    buscarUsuario.mockResolvedValue({ id_usuario: 3, passw: hash, rol: 'Admin', nombre: 'Ana', email: 'a@x.com' });
    const res = await login({ username: 'ana', password: 'secreta', turnstileToken: 'x' });

    expect(res.status).toBe(200);
    const cookie = cookieSesion(res)!;
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).not.toMatch(/Secure/i);

    const token = decodeURIComponent(cookie.split(';')[0].split('=')[1]);
    expect(await verificarSesion(token)).toEqual({ id: 3, rol: 'Admin' });
  });

  it('por HTTPS la cookie lleva Secure', async () => {
    captcha(true);
    buscarUsuario.mockResolvedValue({ id_usuario: 3, passw: hash, rol: 'Admin' });
    const res = await login({ username: 'ana', password: 'secreta', turnstileToken: 'x' }, 'https://teatro.example/api/auth/login');
    expect(cookieSesion(res)).toMatch(/Secure/i);
  });

  it.each([null, 'cliente'])('rol %s en la base se trata como Cliente', async (rol) => {
    captcha(true);
    buscarUsuario.mockResolvedValue({ id_usuario: 5, passw: hash, rol });
    const res = await login({ username: 'juan', password: 'secreta', turnstileToken: 'x' });
    const token = decodeURIComponent(cookieSesion(res)!.split(';')[0].split('=')[1]);
    expect(await verificarSesion(token)).toEqual({ id: 5, rol: 'Cliente' });
  });
});
