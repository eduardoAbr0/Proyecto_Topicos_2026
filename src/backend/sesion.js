export const COOKIE_SESION = 'sesion';
export const DURACION_SESION_SEG = 60 * 50;

const ROLES = ['Admin', 'Cliente'];
const encoder = new TextEncoder();

async function clave() {
    const secreto = process.env.SESSION_SECRET;
    if (!secreto || secreto.length < 32) {
        throw new Error('SESSION_SECRET no configurado (minimo 32 caracteres)');
    }
    return crypto.subtle.importKey('raw', encoder.encode(secreto), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}

const aBase64Url = (buffer) =>
    btoa(String.fromCharCode(...new Uint8Array(buffer))).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');

const desdeBase64Url = (texto) =>
    Uint8Array.from(atob(texto.replaceAll('-', '+').replaceAll('_', '/')), (c) => c.charCodeAt(0));

// Token: "<id>.<rol>.<expira en segundos epoch>.<firma>"
export async function crearSesion(idUsuario, rol, ahoraMs = Date.now()) {
    if (!/^\d+$/.test(String(idUsuario)) || !ROLES.includes(rol)) {
        throw new Error('Datos de sesion invalidos');
    }
    const datos = `${idUsuario}.${rol}.${Math.floor(ahoraMs / 1000) + DURACION_SESION_SEG}`;
    const firma = await crypto.subtle.sign('HMAC', await clave(), encoder.encode(datos));
    return `${datos}.${aBase64Url(firma)}`;
}

export async function verificarSesion(token, ahoraMs = Date.now()) {
    const llave = await clave();
    if (typeof token !== 'string') return null;

    const partes = token.split('.');
    if (partes.length !== 4) return null;
    const [id, rol, expira, firma] = partes;

    let valida = false;
    try {
        valida = await crypto.subtle.verify('HMAC', llave, desdeBase64Url(firma), encoder.encode(`${id}.${rol}.${expira}`));
    } catch {
        return null; 
    }

    if (!valida || !/^\d+$/.test(id) || !ROLES.includes(rol)) return null;
    if (Number(expira) * 1000 <= ahoraMs) return null;
    return { id: Number(id), rol };
}
