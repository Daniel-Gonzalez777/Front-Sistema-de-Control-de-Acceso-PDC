import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ConcesionarioService } from '../../services/concesionario.service';
import { Concesionario } from '../../models/concesionario.model';
import { ToastService } from '../../services/toast.service';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-concesionarios',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="card">
      <h2>{{ editandoId ? 'Editar concesionario' : 'Nuevo concesionario' }}</h2>
      <form class="inline-form" (ngSubmit)="guardar()" #f="ngForm">
        <div>
          <label>Nombre</label>
          <input type="text" name="nombre" [(ngModel)]="form.nombre" required>
        </div>
        <div>
          <label>NIT</label>
          <input type="text" name="nit" [(ngModel)]="form.nit" required>
        </div>
        <div>
          <label>Estado</label>
          <select name="activo" [(ngModel)]="form.activo">
            <option [ngValue]="true">Activo</option>
            <option [ngValue]="false">Inactivo</option>
          </select>
        </div>
        <div>
          <button type="submit" [disabled]="!f.valid">{{ editandoId ? 'Guardar cambios' : 'Crear' }}</button>
          <button type="button" class="secondary" *ngIf="editandoId" (click)="cancelarEdicion()">Cancelar</button>
        </div>
      </form>
      <p class="ayuda" *ngIf="editandoId">
        Si cambias el NIT, el ARL de este concesionario se apaga y hay que activarlo de nuevo
        (el día de pago depende del NIT).
      </p>
    </div>

    <div class="card">
      <h2>Concesionarios registrados</h2>
      <p class="ayuda">
        El ARL se activa con el botón de cada concesionario: mientras esté vigente, todos sus empleados activos
        pueden ingresar. Se desactiva sola el día límite de pago (según los dos últimos dígitos del NIT y el
        calendario de días hábiles de Colombia, donde el sábado cuenta como día hábil); ese día hay que volver a activarla.
      </p>
      <table>
        <thead>
        <tr><th>Nombre</th><th>NIT</th><th>Estado</th><th>ARL</th><th>Acciones</th></tr>
        </thead>
        <tbody>
        <tr *ngFor="let c of concesionarios">
          <td>{{ c.nombre }}</td>
          <td>{{ c.nit }}</td>
          <td><span class="badge" [class.ok]="c.activo" [class.no]="!c.activo">{{ c.activo ? 'Activo' : 'Inactivo' }}</span></td>
          <td>
            <span class="badge"
                  [class.ok]="c.arlActiva"
                  [class.no]="!c.arlActiva && !!c.arlVigenteHasta"
                  [class.info]="!c.arlActiva && !c.arlVigenteHasta">{{ textoEstadoArl(c) }}</span>
            <div class="detalle-arl" *ngIf="c.nitValidoParaArl !== false && c.proximoDiaLimite">
              Pago: {{ c.diaHabilLimite }}.º día hábil · próximo {{ formatearFecha(c.proximoDiaLimite) }}
            </div>
            <div class="detalle-arl" *ngIf="c.nitValidoParaArl === false">
              El NIT no permite calcular el día de pago
            </div>
          </td>
          <td class="acciones">
            <ng-container *ngIf="esAdmin">
              <button (click)="editar(c)">Editar</button>
              <button *ngIf="!c.arlActiva"
                      (click)="activarArl(c)"
                      [disabled]="procesandoId === c.id || !!motivoNoSePuedeActivar(c)"
                      [title]="motivoNoSePuedeActivar(c)">Activar ARL</button>
              <button *ngIf="c.arlActiva"
                      class="secondary"
                      (click)="desactivarArl(c)"
                      [disabled]="procesandoId === c.id">Desactivar ARL</button>
            </ng-container>
            <span *ngIf="!esAdmin">—</span>
          </td>
        </tr>
        <tr *ngIf="!concesionarios.length"><td colspan="5">No hay concesionarios registrados todavía.</td></tr>
        </tbody>
      </table>
    </div>
  `,
  styles: [`
    .detalle-arl {
      margin-top: 4px;
      font-size: 12px;
      color: var(--pdc-texto-suave, #7a6a58);
    }
  `]
})
export class ConcesionariosComponent implements OnInit {
  concesionarios: Concesionario[] = [];
  form: Concesionario = { nombre: '', nit: '', activo: true };
  editandoId: number | null = null;

  // Id del concesionario al que se le está activando/desactivando el ARL (evita doble clic).
  procesandoId: number | null = null;

  private readonly MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

  constructor(
      private concesionarioService: ConcesionarioService,
      private toastService: ToastService,
      private authService: AuthService
  ) {}

  // Solo Admin puede editar concesionarios y manejar su ARL.
  get esAdmin(): boolean {
    return this.authService.tieneRol('ADMIN');
  }

  ngOnInit(): void {
    this.cargar();
  }

  cargar(): void {
    this.concesionarioService.listar().subscribe(data => this.concesionarios = data);
  }

  guardar(): void {
    const esEdicion = !!this.editandoId;
    const accion = this.editandoId
        ? this.concesionarioService.actualizar(this.editandoId, this.form)
        : this.concesionarioService.crear(this.form);

    accion.subscribe({
      next: () => {
        this.toastService.exito(esEdicion ? 'Concesionario actualizado.' : 'Concesionario creado.');
        this.cancelarEdicion();
        this.cargar();
      },
      error: (err) => this.toastService.error('No se pudo guardar: ' + (err.error?.message || err.message))
    });
  }

  editar(c: Concesionario): void {
    this.editandoId = c.id ?? null;
    // Solo los campos editables: el estado del ARL lo calcula el backend.
    this.form = { nombre: c.nombre, nit: c.nit, activo: c.activo };
  }

  cancelarEdicion(): void {
    this.editandoId = null;
    this.form = { nombre: '', nit: '', activo: true };
  }

  eliminar(c: Concesionario): void {
    if (!c.id) return;
    if (!confirm(`¿Eliminar el concesionario "${c.nombre}"? Esto puede fallar si ya tiene empleados asociados.`)) return;

    this.concesionarioService.eliminar(c.id).subscribe({
      next: () => {
        this.toastService.exito('Concesionario eliminado.');
        this.cargar();
      },
      error: (err) => this.toastService.error('No se pudo eliminar: ' + (err.error?.message || err.message))
    });
  }

  // ---------------- ARL ----------------

  // "2027-01-05" -> "5 ene 2027" (sin depender del idioma configurado en Angular).
  formatearFecha(iso?: string | null): string {
    if (!iso) return '';
    const [anio, mes, dia] = iso.split('-').map(Number);
    return `${dia} ${this.MESES[mes - 1]} ${anio}`;
  }

  textoEstadoArl(c: Concesionario): string {
    if (c.arlActiva) return `Activa · se desactiva el ${this.formatearFecha(c.arlVigenteHasta)}`;
    if (c.arlVigenteHasta) return `Vencida el ${this.formatearFecha(c.arlVigenteHasta)}`;
    return 'Sin activar';
  }

  // Texto vacío = sí se puede activar.
  motivoNoSePuedeActivar(c: Concesionario): string {
    if (!c.activo) return 'El concesionario está inactivo';
    if (c.nitValidoParaArl === false) return 'El NIT no es válido para calcular el día de pago';
    return '';
  }

  activarArl(c: Concesionario): void {
    if (!c.id) return;
    const hasta = c.proximoDiaLimite
        ? ` Sus empleados activos podrán ingresar hasta que llegue el ${this.formatearFecha(c.proximoDiaLimite)} (ese día se desactiva sola).`
        : '';
    if (!confirm(`¿Activar el ARL de "${c.nombre}"?${hasta}`)) return;

    this.procesandoId = c.id;
    this.concesionarioService.activarArl(c.id).subscribe({
      next: (actualizado) => {
        this.procesandoId = null;
        this.toastService.exito(`ARL de ${c.nombre} activado. Se desactiva el ${this.formatearFecha(actualizado.arlVigenteHasta)}.`);
        this.cargar();
      },
      error: (err) => {
        this.procesandoId = null;
        this.toastService.error('No se pudo activar el ARL: ' + (err.error?.message || err.message));
      }
    });
  }

  desactivarArl(c: Concesionario): void {
    if (!c.id) return;
    if (!confirm(`¿Desactivar el ARL de "${c.nombre}"? Sus empleados no podrán ingresar hasta que se active de nuevo.`)) return;

    this.procesandoId = c.id;
    this.concesionarioService.desactivarArl(c.id).subscribe({
      next: () => {
        this.procesandoId = null;
        this.toastService.exito(`ARL de ${c.nombre} desactivado.`);
        this.cargar();
      },
      error: (err) => {
        this.procesandoId = null;
        this.toastService.error('No se pudo desactivar el ARL: ' + (err.error?.message || err.message));
      }
    });
  }
}