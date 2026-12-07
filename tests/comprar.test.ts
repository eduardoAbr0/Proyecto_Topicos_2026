import { describe, it, expect, vi, beforeEach } from 'vitest';
import { POST } from '@/app/api/boletos/comprar/route';
import { crearSesion, COOKIE_SESION } from '@/backend/sesion';
import { agregarBoleto } from '@/backend/models/ModelBoletos';
import { cookies } from 'next/headers';

vi.mock('@/backend/models/ModelBoletos', () => ({ agregarBoleto: vi.fn() }));
vi.mock('next/headers', () => ({ cookies: vi.fn() }));
const guardar = vi.mocked(agregarBoleto);

function conCookies(valores: Record<string, string>) {
  vi.mocked(cookies).mockResolvedValue({
    get: (nombre: string) => (nombre in valores ? { name: nombre, value: valores[nombre] } : undefined),
    has: (nombre: string) => nombre in valores,
  } as never);
}
const comprar = (body: object) =>
  POST(new Request('http://localhost/api/boletos/comprar', { method: 'POST', body: JSON.stringify(body) }));
const boleto = { id_asiento: 10, id_obra: 2, precio: '150.00', estado: 'Pagado' };

beforeEach(() => {
  guardar.mockReset();
});

describe('POST /api/boletos/comprar', () => {
  it('sin sesion: 401', async () => {
    conCookies({});
    expect((await comprar(boleto)).status).toBe(401);
    expect(guardar).not.toHaveBeenCalled();
  });

  it('con la cookie vieja sin firma (sesion_activa=otro id): 401', async () => {
    conCookies({ sesion_activa: '1' });
    expect((await comprar(boleto)).status).toBe(401);
    expect(guardar).not.toHaveBeenCalled();
  });

  it('compra correcta: 201 y el id sale de la sesion, no del cuerpo', async () => {
    conCookies({ [COOKIE_SESION]: await crearSesion(7, 'Cliente') });
    guardar.mockResolvedValue(99);

    const res = await comprar({ ...boleto, id_usuario: 1 });
    expect(res.status).toBe(201);
    expect((await res.json()).id).toBe(99);
    expect(guardar).toHaveBeenCalledWith(expect.objectContaining({ id_usuario: '7', id_asiento: '10' }));
  });

  it('datos invalidos: 400 sin guardar', async () => {
    conCookies({ [COOKIE_SESION]: await crearSesion(7, 'Cliente') });
    const res = await comprar({ ...boleto, precio: 'gratis' });
    expect(res.status).toBe(400);
    expect(guardar).not.toHaveBeenCalled();
  });

  it('asiento ya vendido (error de la base): 500 con el mensaje', async () => {
    conCookies({ [COOKIE_SESION]: await crearSesion(7, 'Cliente') });
    guardar.mockImplementation(async () => { throw new Error("Duplicate entry '10-2' for key 'asiento_obra'"); });
    const res = await comprar(boleto);
    expect(res.status).toBe(500);
    expect((await res.json()).message).toMatch(/Duplicate entry/);
  });
});
