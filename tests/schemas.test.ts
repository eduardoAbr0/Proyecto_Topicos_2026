import { describe, it, expect } from 'vitest';
import { boletoSchema } from '@/schemas/boletoSchema';

const valido = {
  id_usuario: 1,
  id_asiento: 10,
  id_obra: 2,
  precio: '150.50',
  fecha_compra: '2026-12-06',
  estado: 'Pagado',
};
const errores = (datos: object) => {
  const r = boletoSchema.safeParse(datos);
  return r.success ? [] : r.error.issues.map((i) => i.message);
};

describe('boletoSchema', () => {
  it('acepta un boleto valido y convierte los ids a texto', () => {
    const r = boletoSchema.safeParse(valido);
    expect(r.success).toBe(true);
    expect(r.data?.id_asiento).toBe('10');
  });

  it.each(['150', '150.5', '150.55'])('acepta el precio %s', (precio) => {
    expect(errores({ ...valido, precio })).toEqual([]);
  });

  it.each(['150.555', '-10', 'abc', ''])('rechaza el precio "%s"', (precio) => {
    expect(errores({ ...valido, precio }).length).toBeGreaterThan(0);
  });

  it('rechaza un id de asiento negativo', () => {
    expect(errores({ ...valido, id_asiento: -1 })).toContain('El ID de asiento debe ser un número positivo');
  });

  it('rechaza una fecha invalida', () => {
    expect(errores({ ...valido, fecha_compra: 'no-es-fecha' })).toContain('La fecha de compra no es válida');
  });

  it('rechaza un estado fuera de la lista', () => {
    expect(errores({ ...valido, estado: 'Regalado' })).toContain('El estado del boleto no es válido');
  });

  it('el estado es opcional', () => {
    const { estado, ...sinEstado } = valido;
    expect(errores(sinEstado)).toEqual([]);
    expect(errores({ ...valido, estado: null })).toEqual([]);
  });
});
