import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap } from 'rxjs';
import { API_BASE } from './api-base';

export type Rol = 'ADMIN' | 'PORTERIA' | 'CONCESIONARIO';

export interface SesionUsuario {
  token: string;
  rol: Rol;
  nombreMostrar: string;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly CLAVE_STORAGE = 'pdc_sesion';

  constructor(private http: HttpClient) {}

  login(username: string, password: string): Observable<SesionUsuario> {
    return this.http.post<SesionUsuario>(`${API_BASE}/auth/login`, { username, password })
        .pipe(tap(sesion => this.guardarSesion(sesion)));
  }

  logout(): void {
    sessionStorage.removeItem(this.CLAVE_STORAGE);
  }

  estaAutenticado(): boolean {
    return !!this.obtenerSesion();
  }

  obtenerSesion(): SesionUsuario | null {
    // sessionStorage (no localStorage) a propósito: el navegador la borra
    // solo al cerrar la pestaña/ventana, así la sesión no queda guardada
    // para siempre.
    const raw = sessionStorage.getItem(this.CLAVE_STORAGE);
    return raw ? JSON.parse(raw) : null;
  }

  obtenerToken(): string | null {
    return this.obtenerSesion()?.token ?? null;
  }

  obtenerRol(): Rol | null {
    return this.obtenerSesion()?.rol ?? null;
  }

  obtenerNombreMostrar(): string | null {
    return this.obtenerSesion()?.nombreMostrar ?? null;
  }

  tieneRol(...roles: Rol[]): boolean {
    const rol = this.obtenerRol();
    return !!rol && roles.includes(rol);
  }

  // Ya solo existe el rol ADMIN como login -- las 4 pantallas de portería
  // son públicas y no requieren sesión. Al iniciar sesión, se entra
  // directo a una pantalla exclusiva de Admin para confirmar que sí quedó
  // autenticado.
  rutaInicioSegunRol(): string {
    return '/concesionarios';
  }

  private guardarSesion(sesion: SesionUsuario): void {
    sessionStorage.setItem(this.CLAVE_STORAGE, JSON.stringify(sesion));
  }
}