import { Concesionario } from './concesionario.model';

export interface Empleado {
  id?: number;
  cedula: string;
  nombre: string;
  concesionario: { id: number } | Concesionario;
  activo?: boolean;
}