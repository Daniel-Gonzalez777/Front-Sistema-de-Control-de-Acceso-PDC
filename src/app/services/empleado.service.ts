import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { Empleado } from '../models/empleado.model';
import { ResultadoCarga } from '../models/resultado-carga.model';
import { API_BASE } from './api-base';

@Injectable({ providedIn: 'root' })
export class EmpleadoService {
  private url = `${API_BASE}/empleados`;

  constructor(private http: HttpClient) {}

  listar(): Observable<Empleado[]> {
    return this.http.get<Empleado[]>(this.url);
  }

  // Trae solo los empleados del concesionario indicado.
  listarPorConcesionario(concesionarioId: number): Observable<Empleado[]> {
    const params = new HttpParams().set('concesionarioId', concesionarioId);
    return this.http.get<Empleado[]>(this.url, { params });
  }

  crear(e: Empleado): Observable<Empleado> {
    return this.http.post<Empleado>(this.url, e);
  }

  // Solo Admin puede llamar esto (el backend lo exige aparte, esto es
  // solo para que el frontend pueda editar).
  actualizar(id: number, e: Empleado): Observable<Empleado> {
    return this.http.put<Empleado>(`${this.url}/${id}`, e);
  }

  // Mueve al empleado a otro concesionario (solo Admin).
  cambiarConcesionario(id: number, concesionarioId: number): Observable<Empleado> {
    return this.http.post<Empleado>(`${this.url}/${id}/cambiar-concesionario`, { concesionarioId });
  }

  eliminar(id: number): Observable<void> {
    return this.http.delete<void>(`${this.url}/${id}`);
  }

  // Sube el Excel con la lista de empleados de un concesionario (multipart/form-data).
  cargarLista(concesionarioId: number, archivo: File): Observable<ResultadoCarga> {
    const formData = new FormData();
    formData.append('archivo', archivo);
    formData.append('concesionarioId', concesionarioId.toString());
    return this.http.post<ResultadoCarga>(`${this.url}/cargar-lista`, formData);
  }
}