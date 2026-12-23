import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { EmpleadoService } from '../../services/empleado.service';
import { ConcesionarioService } from '../../services/concesionario.service';
import { ToastService } from '../../services/toast.service';
import { AuthService } from '../../services/auth.service';
import { Empleado } from '../../models/empleado.model';
import { Concesionario } from '../../models/concesionario.model';
import { ResultadoCarga } from '../../models/resultado-carga.model';

@Component({
  selector: 'app-empleados',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="card">
      <h2>{{ editandoId ? 'Editar empleado' : 'Nuevo empleado' }}</h2>
      <form class="inline-form" (ngSubmit)="guardar()" #f="ngForm">
        <div>
          <label>Cédula</label>
          <input type="text" name="cedula" [(ngModel)]="form.cedula" required>
        </div>
        <div>
          <label>Nombre</label>
          <input type="text" name="nombre" [(ngModel)]="form.nombre" required>
        </div>
        <div>
          <label>Concesionario</label>
          <select name="concesionarioId" [(ngModel)]="concesionarioId" [disabled]="!!editandoId" required>
            <option [ngValue]="null" disabled>Seleccione...</option>
            <option *ngFor="let c of concesionarios" [ngValue]="c.id">{{ c.nombre }}</option>
          </select>
        </div>
        <div *ngIf="editandoId">
          <label>Estado</label>
          <select name="activo" [(ngModel)]="form.activo">
            <option [ngValue]="true">Activo</option>
            <option [ngValue]="false">Inactivo</option>
          </select>
        </div>
        <div>
          <button type="submit" [disabled]="!f.valid || !concesionarioId">{{ editandoId ? 'Guardar cambios' : 'Crear' }}</button>
          <button type="button" class="secondary" *ngIf="editandoId" (click)="cancelarEdicion()">Cancelar</button>
        </div>
      </form>
      <p class="ayuda" *ngIf="editandoId">
        Para pasar al empleado a otro concesionario usa el botón «Cambiar de concesionario» de la tabla.
      </p>
    </div>

    <!-- CARGA MASIVA: lista de empleados de un concesionario -->
    <div class="card">
      <h2>Cargar lista de empleados (Excel)</h2>
      <p class="ayuda">
        Sube el archivo <code>.xlsx</code> con los empleados de un concesionario. Columnas:
        <code>cedula</code>, <code>nombre</code> y <code>concesionario_nit</code> (el NIT debe coincidir con el
        concesionario elegido).
        <a href="assets/plantilla-empleados.xlsx" download>Descargar plantilla</a>
      </p>

      <form class="inline-form" (ngSubmit)="subirLista()">
        <div>
          <label>Concesionario</label>
          <select name="concesionarioIdCarga" [(ngModel)]="concesionarioIdCarga" required>
            <option [ngValue]="null" disabled>Seleccione...</option>
            <option *ngFor="let c of concesionarios" [ngValue]="c.id">{{ c.nombre }} ({{ c.nit }})</option>
          </select>
        </div>
        <div>
          <label>Archivo Excel (.xlsx)</label>
          <input
              type="file"
              id="archivoExcel"
              accept=".xlsx"
              (change)="onArchivoSeleccionado($event)"
              hidden>
          <label for="archivoExcel" class="btn-archivo">
            📎 {{ archivoSeleccionado ? archivoSeleccionado.name : 'Elegir archivo' }}
          </label>
        </div>
        <div>
          <button type="submit" [disabled]="!concesionarioIdCarga || !archivoSeleccionado || subiendo">
            {{ subiendo ? 'Procesando...' : 'Subir y procesar' }}
          </button>
        </div>
      </form>

      <div *ngIf="errorCarga" class="error-msg">{{ errorCarga }}</div>

      <div *ngIf="resultadoCarga" class="resumen-carga">
        <div class="resumen-badges">
          <span class="badge ok">{{ resultadoCarga.filasExitosas }} filas OK</span>
          <span class="badge" [class.no]="resultadoCarga.filasConError > 0">{{ resultadoCarga.filasConError }} con error</span>
          <span class="badge info">{{ resultadoCarga.empleadosCreados }} empleados nuevos</span>
          <span class="badge info">{{ resultadoCarga.empleadosActualizados }} actualizados</span>
        </div>
        <table *ngIf="resultadoCarga.errores.length">
          <thead><tr><th>Fila</th><th>Cédula</th><th>Problema</th></tr></thead>
          <tbody>
          <tr *ngFor="let e of resultadoCarga.errores">
            <td>{{ e.fila }}</td><td>{{ e.cedula || '(vacía)' }}</td><td>{{ e.mensaje }}</td>
          </tr>
          </tbody>
        </table>
      </div>
    </div>

    <div class="card">
      <h2>Empleados por concesionario</h2>

      <div style="max-width:320px; margin-bottom:16px;">
        <label>Ver empleados de</label>
        <select [(ngModel)]="filtroConcesionarioId" (ngModelChange)="onFiltroChange()" name="filtroConcesionarioId">
          <option [ngValue]="null">Seleccione un concesionario...</option>
          <option *ngFor="let c of concesionarios" [ngValue]="c.id">{{ c.nombre }}</option>
        </select>
      </div>

      <div *ngIf="!filtroConcesionarioId" class="ayuda">
        Selecciona un concesionario para ver su lista de empleados.
      </div>

      <!-- CAMBIAR DE CONCESIONARIO -->
      <div *ngIf="empleadoACambiar" class="panel-cambio">
        <h3>Cambiar de concesionario</h3>
        <p class="ayuda">
          <strong>{{ empleadoACambiar.nombre }}</strong> ({{ empleadoACambiar.cedula }}) pertenece hoy a
          <strong>{{ nombreConcesionario(empleadoACambiar) }}</strong>. Al moverlo, podrá ingresar según el ARL de su
          nuevo concesionario, y sus ingresos recientes quedarán en el calendario del nuevo.
        </p>
        <form class="inline-form" (ngSubmit)="confirmarCambio()">
          <div>
            <label>Nuevo concesionario</label>
            <select name="destinoConcesionarioId" [(ngModel)]="destinoConcesionarioId" required>
              <option [ngValue]="null" disabled>Seleccione...</option>
              <option *ngFor="let c of destinosPosibles()" [ngValue]="c.id">
                {{ c.nombre }}{{ c.activo ? '' : ' (inactivo)' }}
              </option>
            </select>
          </div>
          <div>
            <button type="submit" [disabled]="!destinoConcesionarioId || cambiando">
              {{ cambiando ? 'Moviendo...' : 'Confirmar cambio' }}
            </button>
            <button type="button" class="secondary" (click)="cancelarCambio()">Cancelar</button>
          </div>
        </form>
      </div>

      <table *ngIf="filtroConcesionarioId">
        <thead>
        <tr><th>Cédula</th><th>Nombre</th><th>Estado</th><th>Acciones</th></tr>
        </thead>
        <tbody>
        <tr *ngFor="let e of empleados">
          <td>{{ e.cedula }}</td>
          <td>{{ e.nombre }}</td>
          <td>
            <span class="badge" [class.ok]="e.activo !== false" [class.no]="e.activo === false">
              {{ e.activo === false ? 'Inactivo' : 'Activo' }}
            </span>
          </td>
          <td class="acciones">
            <ng-container *ngIf="esAdmin">
              <button (click)="editar(e)">Editar</button>
              <button class="secondary" (click)="abrirCambio(e)">Cambiar de concesionario</button>
            </ng-container>
            <span *ngIf="!esAdmin">—</span>
          </td>
        </tr>
        <tr *ngIf="!empleados.length"><td colspan="4">Este concesionario no tiene empleados registrados todavía.</td></tr>
        </tbody>
      </table>
    </div>
  `,
  styles: [`
    .panel-cambio {
      border: 1px solid #e3d9cc;
      border-left: 4px solid #D3131C;
      border-radius: 6px;
      padding: 14px 16px;
      margin: 14px 0;
      background: #fffaf5;
    }
    .panel-cambio h3 { margin: 0 0 6px 0; font-size: 16px; }
    .resumen-carga { margin-top: 16px; }
    .resumen-badges { display: flex; gap: 10px; flex-wrap: wrap; margin-bottom: 12px; }

    .btn-archivo {
      display: block;
      background: white;
      color: #D3131C;
      border: 1.5px dashed #D3131C;
      padding: 8px 14px;
      border-radius: 5px;
      cursor: pointer;
      font-size: 14px;
      text-align: center;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      transition: background 0.15s ease, color 0.15s ease;
    }
    .btn-archivo:hover {
      background: #D3131C;
      color: white;
    }
  `]
})
export class EmpleadosComponent implements OnInit {
  empleados: Empleado[] = [];
  concesionarios: Concesionario[] = [];
  concesionarioId: number | null = null;
  filtroConcesionarioId: number | null = null;
  editandoId: number | null = null;

  form: { cedula: string; nombre: string; activo: boolean } = {
    cedula: '', nombre: '', activo: true
  };

  // Cambio de concesionario
  empleadoACambiar: Empleado | null = null;
  destinoConcesionarioId: number | null = null;
  cambiando = false;

  // Carga masiva por Excel
  concesionarioIdCarga: number | null = null;
  archivoSeleccionado: File | null = null;
  subiendo = false;
  resultadoCarga: ResultadoCarga | null = null;
  errorCarga = '';

  constructor(
      private empleadoService: EmpleadoService,
      private concesionarioService: ConcesionarioService,
      private toastService: ToastService,
      private authService: AuthService
  ) {}

  // Solo Admin puede editar o eliminar empleados. Concesionario sigue
  // pudiendo crear uno nuevo desde el formulario de arriba.
  get esAdmin(): boolean {
    return this.authService.tieneRol('ADMIN');
  }

  ngOnInit(): void {
    this.concesionarioService.listar().subscribe(data => this.concesionarios = data);
  }

  onFiltroChange(): void {
    this.cargar();
  }

  cargar(): void {
    if (!this.filtroConcesionarioId) {
      this.empleados = [];
      return;
    }
    this.empleadoService.listarPorConcesionario(this.filtroConcesionarioId)
        .subscribe(data => this.empleados = data);
  }

  guardar(): void {
    if (!this.concesionarioId) return;

    const datos: Empleado = {
      cedula: this.form.cedula,
      nombre: this.form.nombre,
      concesionario: { id: this.concesionarioId },
      activo: this.form.activo
    };

    const esEdicion = !!this.editandoId;
    const accion = this.editandoId
        ? this.empleadoService.actualizar(this.editandoId, datos)
        : this.empleadoService.crear(datos);

    accion.subscribe({
      next: () => {
        this.toastService.exito(esEdicion ? 'Empleado actualizado.' : 'Empleado creado.');
        this.cancelarEdicion();
        this.cargar();
      },
      error: (err) => this.toastService.error(
          (esEdicion ? 'No se pudo actualizar: ' : 'No se pudo crear (¿cédula duplicada?): ')
          + (err.error?.message || err.message)
      )
    });
  }

  editar(e: Empleado): void {
    this.editandoId = e.id ?? null;
    this.concesionarioId = e.concesionario?.id ?? null;
    this.form = {
      cedula: e.cedula,
      nombre: e.nombre,
      activo: e.activo !== false
    };
  }

  cancelarEdicion(): void {
    this.editandoId = null;
    this.concesionarioId = null;
    this.form = { cedula: '', nombre: '', activo: true };
  }

  // ---------------- Cambiar de concesionario ----------------

  private idConcesionarioDe(e: Empleado): number | null {
    return (e.concesionario as { id?: number })?.id ?? null;
  }

  nombreConcesionario(e: Empleado): string {
    const id = this.idConcesionarioDe(e);
    return this.concesionarios.find(c => c.id === id)?.nombre ?? '—';
  }

  // Todos los concesionarios menos el actual del empleado.
  destinosPosibles(): Concesionario[] {
    const actual = this.empleadoACambiar ? this.idConcesionarioDe(this.empleadoACambiar) : null;
    return this.concesionarios.filter(c => c.id !== actual);
  }

  abrirCambio(e: Empleado): void {
    this.empleadoACambiar = e;
    this.destinoConcesionarioId = null;
  }

  cancelarCambio(): void {
    this.empleadoACambiar = null;
    this.destinoConcesionarioId = null;
  }

  confirmarCambio(): void {
    const empleado = this.empleadoACambiar;
    if (!empleado?.id || !this.destinoConcesionarioId) return;

    const destino = this.concesionarios.find(c => c.id === this.destinoConcesionarioId);
    const origen = this.nombreConcesionario(empleado);
    if (!confirm(`¿Mover a "${empleado.nombre}" de "${origen}" a "${destino?.nombre}"?`)) return;

    this.cambiando = true;
    this.empleadoService.cambiarConcesionario(empleado.id, this.destinoConcesionarioId).subscribe({
      next: () => {
        this.cambiando = false;
        this.toastService.exito(`${empleado.nombre} ahora pertenece a ${destino?.nombre}.`);
        this.cancelarCambio();
        this.cargar();   // el empleado sale de la lista del concesionario anterior
      },
      error: (err) => {
        this.cambiando = false;
        this.toastService.error('No se pudo cambiar de concesionario: ' + (err.error?.message || err.message));
      }
    });
  }

  onArchivoSeleccionado(evento: Event): void {
    const input = evento.target as HTMLInputElement;
    this.archivoSeleccionado = input.files?.length ? input.files[0] : null;
    input.value = ''; // permite volver a elegir el mismo archivo después de corregirlo
  }

  subirLista(): void {
    if (!this.concesionarioIdCarga || !this.archivoSeleccionado) return;

    this.subiendo = true;
    this.errorCarga = '';
    this.resultadoCarga = null;

    this.empleadoService.cargarLista(this.concesionarioIdCarga, this.archivoSeleccionado).subscribe({
      next: (res) => {
        this.resultadoCarga = res;
        this.subiendo = false;
        this.archivoSeleccionado = null;
        // Muestra de una vez la lista del concesionario al que se acaba de cargar.
        this.filtroConcesionarioId = this.concesionarioIdCarga;
        this.cargar();
        this.toastService.exito(`Carga terminada: ${res.empleadosCreados} nuevos, ${res.empleadosActualizados} actualizados, ${res.filasConError} con error.`);
      },
      error: (err) => {
        this.errorCarga = 'No se pudo procesar el archivo: ' + (err.error?.message || err.message);
        this.subiendo = false;
      }
    });
  }

  eliminar(e: Empleado): void {
    if (!e.id) return;
    if (!confirm(`¿Eliminar a "${e.nombre}"? Esto puede fallar si ya tiene visitas o historial de ingresos asociados.`)) return;

    this.empleadoService.eliminar(e.id).subscribe({
      next: () => {
        this.toastService.exito('Empleado eliminado.');
        this.cargar();
      },
      error: (err) => this.toastService.error('No se pudo eliminar: ' + (err.error?.message || err.message))
    });
  }
}