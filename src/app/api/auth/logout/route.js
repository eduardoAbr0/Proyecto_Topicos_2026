import { NextResponse } from 'next/server';
import { COOKIE_SESION } from '@/backend/sesion';

export async function POST() {
    try {
        const response = NextResponse.json({ 
            status: "exito", 
            message: "Sesión cerrada correctamente" 
        });

        response.cookies.delete(COOKIE_SESION);
        response.cookies.delete('sesion_activa');
        response.cookies.delete('user_role');

        return response;
    } catch (error) {
        return NextResponse.json({ 
            status: "error", 
            message: "No se pudo cerrar la sesión" 
        }, { status: 500 });
    }
}