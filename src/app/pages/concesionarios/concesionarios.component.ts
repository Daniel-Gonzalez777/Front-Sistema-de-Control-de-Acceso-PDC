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
    <!-- PANEL DE ESTADO DEL ARL (solo Admin) -->
    <div class="card" *ngIf="esAdmin && concesionarios.length">
      <h2>Estado del ARL</h2>
      <div class="resumen-arl">
        <span class="badge" [class.no]="sinArl.length > 0" [class.ok]="sinArl.length === 0">
          {{ sinArl.length }} sin ARL activa
        </span>
        <span class="badge ok">{{ vigentes }} con ARL vigente</span>
      </div>

      <!-- Concesionarios que hoy no pueden ingresar, con botón para activarlos -->
      <ul class="alertas-arl" *ngIf="sinArl.length">
        <li *ngFor="let c of sinArl" class="alerta no">
          <span><strong>{{ c.nombre }}</strong> —
            {{ c.arlVigenteHasta ? 'ARL vencida el ' + formatearFecha(c.arlVigenteHasta) : 'ARL sin activar' }}</span>
          <button (click)="activarArl(c)"
                  [disabled]="procesandoId === c.id || !!motivoNoSePuedeActivar(c)"
                  [title]="motivoNoSePuedeActivar(c)">Activar ARL</button>
        </li>
      </ul>

      <!-- Próximos ARL en desactivarse, del más cercano al más lejano -->
      <h3 class="subtitulo-arl" *ngIf="proximosVencimientos.length">Próximos en vencer</h3>
      <ul class="alertas-arl" *ngIf="proximosVencimientos.length">
        <li *ngFor="let c of proximosVencimientos; let i = index"
            class="alerta"
            [class.aviso]="diasRestantes(c) <= DIAS_AVISO">
          <span><strong>{{ c.nombre }}</strong> — se desactiva el {{ formatearFecha(c.arlVigenteHasta) }}</span>
          <span class="dias-restantes">{{ textoDias(diasRestantes(c)) }}</span>
        </li>
      </ul>
      <p class="ayuda" *ngIf="masVencimientos > 0">… y {{ masVencimientos }} más con fechas posteriores.</p>
      <p class="ayuda" *ngIf="!proximosVencimientos.length && !sinArl.length">
        No hay ningún ARL activo todavía.
      </p>
      <p class="ayuda" *ngIf="proximosVencimientos.length">
        El ARL se vuelve a activar con el botón el día límite de pago, una vez pagado. Se marca en amarillo cuando
        faltan {{ DIAS_AVISO }} días o menos. (Solo se cuentan los concesionarios activos.)
      </p>
    </div>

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
        calendario de días hábiles de Colombia); ese día hay que volver a activarla.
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
    .resumen-arl { display: flex; gap: 10px; flex-wrap: wrap; margin-bottom: 10px; }
    .subtitulo-arl { margin: 14px 0 6px 0; font-size: 14px; }
    .dias-restantes { font-weight: 600; white-space: nowrap; }
    .alertas-arl { list-style: none; padding: 0; margin: 10px 0 0 0; }
    .alerta {
      display: flex; justify-content: space-between; align-items: center; gap: 12px;
      padding: 8px 12px; margin-bottom: 6px; border-radius: 6px; border-left: 4px solid #ccc;
    }
    .alerta.no { background: #FBE5E4; border-left-color: #A3201A; }
    .alerta.aviso { background: #FFF8E8; border-left-color: #C98A00; }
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

  // Panel de ARL: se avisa cuando faltan este número de días (o menos) para que se desactive.
  readonly DIAS_AVISO = 3;
  readonly MAX_VENCIMIENTOS_VISIBLES = 5;
  sinArl: Concesionario[] = [];                 // activos sin ARL vigente (nunca activada o vencida)
  proximosVencimientos: Concesionario[] = [];   // los que se desactivan primero (máx. 5), con fecha y días
  masVencimientos = 0;                          // cuántos más hay además de los mostrados
  vigentes = 0;                                 // activos con ARL vigente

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
    this.concesionarioService.listar().subscribe(data => {
      // Lo más urgente primero: sin ARL, luego por vencer, luego el resto y al final los inactivos.
      this.concesionarios = [...data].sort((a, b) =>
          this.prioridad(a) - this.prioridad(b) || a.nombre.localeCompare(b.nombre));
      this.recalcularPanel();
    });
  }

  private prioridad(c: Concesionario): number {
    if (!c.activo) return 3;
    if (!c.arlActiva) return 0;
    return this.diasRestantes(c) <= this.DIAS_AVISO ? 1 : 2;
  }

  private recalcularPanel(): void {
    const activos = this.concesionarios.filter(c => c.activo);
    this.sinArl = activos.filter(c => !c.arlActiva);

    const conArl = activos
        .filter(c => c.arlActiva)
        .sort((a, b) => this.diasRestantes(a) - this.diasRestantes(b) || a.nombre.localeCompare(b.nombre));
    this.vigentes = conArl.length;
    this.proximosVencimientos = conArl.slice(0, this.MAX_VENCIMIENTOS_VISIBLES);
    this.masVencimientos = Math.max(0, conArl.length - this.MAX_VENCIMIENTOS_VISIBLES);
  }

  // Días que faltan para que se desactive el ARL (0 = hoy, 1 = mañana...).
  diasRestantes(c: Concesionario): number {
    if (!c.arlVigenteHasta) return Number.MAX_SAFE_INTEGER;
    const [anio, mes, dia] = c.arlVigenteHasta.split('-').map(Number);
    const hoy = new Date();
    hoy.setHours(0, 0, 0, 0);
    return Math.round((new Date(anio, mes - 1, dia).getTime() - hoy.getTime()) / 86400000);
  }

  textoDias(n: number): string {
    if (n <= 0) return 'vence hoy';
    return n === 1 ? 'vence mañana' : `vence en ${n} días`;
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