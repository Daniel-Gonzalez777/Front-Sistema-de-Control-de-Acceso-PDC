import { Component, ElementRef, ViewChild, AfterViewInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IngresoService } from '../../services/ingreso.service';
import { ResultadoValidacion } from '../../models/registro-ingreso.model';
import { ToastService } from '../../services/toast.service';

@Component({
  selector: 'app-validar-ingreso',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="card card-central">
      <h2>Validar cédula</h2>

      <p class="ayuda">
        Escanee el código de barras o digite el número de cédula.
      </p>

      <input
          #inputCedula
          type="text"
          placeholder="Número de cédula"
          [(ngModel)]="cedula"
          (keydown)="detectarEscaner($event)"
          (keyup.enter)="validar()"
          [disabled]="buscando"
          class="input-cedula"
          autocomplete="off">

      <div class="teclado-numerico">
        <button
            *ngFor="let numero of numeros"
            type="button"
            class="tecla"
            [disabled]="buscando"
            (click)="agregarNumero(numero)">
          {{ numero }}
        </button>

        <button
            type="button"
            class="tecla tecla-borrar"
            [disabled]="buscando"
            (click)="borrarTodo()">
          Borrar
        </button>

        <button
            type="button"
            class="tecla"
            [disabled]="buscando"
            (click)="agregarNumero('0')">
          0
        </button>

        <button
            type="button"
            class="tecla tecla-borrar"
            aria-label="Borrar último dígito"
            [disabled]="buscando"
            (click)="borrarUltimo()">
          ⌫
        </button>
      </div>

      <button
          type="button"
          (click)="validar()"
          [disabled]="buscando"
          class="btn-validar">
        {{ buscando ? 'Consultando...' : 'Validar ingreso' }}
      </button>

      <p *ngIf="buscando" class="ayuda">
        Consultando...
      </p>

      <div
          *ngIf="resultado"
          class="resultado"
          [ngClass]="claseResultado()">

        <h3>{{ tituloResultado() }}</h3>

        <p *ngIf="resultado.nombre">
          <strong>Nombre:</strong> {{ resultado.nombre }}
        </p>

        <p *ngIf="resultado.concesionario">
          <strong>Concesionario:</strong>
          {{ resultado.concesionario }}
        </p>

        <p>
          <strong>Motivo:</strong> {{ resultado.motivo }}
        </p>
      </div>
    </div>
  `,
  styles: [`
    .card-central {
      max-width: 480px;
      margin: 40px auto;
      text-align: center;
    }

    .input-cedula {
      font-size: 22px;
      padding: 14px;
      text-align: center;
      width: 100%;
      box-sizing: border-box;
      margin-bottom: 16px;
    }

    .teclado-numerico {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 10px;
      max-width: 330px;
      margin: 0 auto;
    }

    .tecla {
      min-height: 58px;
      border: 1px solid #d0d0d0;
      border-radius: 10px;
      background: #f5f5f5;
      color: #222;
      font-size: 24px;
      font-weight: 600;
      cursor: pointer;
      touch-action: manipulation;
    }

    .tecla:hover:not(:disabled) {
      background: #e5e5e5;
    }

    .tecla:active:not(:disabled) {
      transform: scale(0.97);
    }

    .tecla-borrar {
      font-size: 16px;
    }

    .btn-validar {
      margin-top: 16px;
      font-size: 18px;
      padding: 14px 24px;
      width: 100%;
      cursor: pointer;
    }

    .tecla:disabled,
    .btn-validar:disabled {
      opacity: 0.6;
      cursor: not-allowed;
    }

    @media (max-width: 400px) {
      .card-central {
        margin: 20px 10px;
      }

      .tecla {
        min-height: 52px;
      }
    }
  `]
})
export class ValidarIngresoComponent implements AfterViewInit, OnDestroy {

  cedula = '';
  resultado: ResultadoValidacion | null = null;
  buscando = false;

  // Detección de lectores que escriben como teclado, pero no envían Enter.
  private ultimaTecla = 0;
  private teclasRapidas = 0;
  private temporizadorEscaner: ReturnType<typeof setTimeout> | null = null;

  numeros = [
    '1', '2', '3',
    '4', '5', '6',
    '7', '8', '9'
  ];

  @ViewChild('inputCedula')
  inputCedula!: ElementRef<HTMLInputElement>;

  constructor(
      private ingresoService: IngresoService,
      private toastService: ToastService
  ) {}

  ngAfterViewInit(): void {
    this.enfocarInput();
  }

  ngOnDestroy(): void {
    this.cancelarTemporizadorEscaner();
  }

  /**
   * Los lectores tipo teclado envían los caracteres en muy poco tiempo.
   * Si detectamos una secuencia rápida, esperamos a que termine el escaneo
   * y validamos automáticamente, sin exigir que el lector envíe Enter.
   */
  detectarEscaner(evento: KeyboardEvent): void {
    if (this.buscando || evento.key.length !== 1 ||
        evento.ctrlKey || evento.altKey || evento.metaKey) {
      return;
    }

    const ahora = Date.now();
    const diferencia = ahora - this.ultimaTecla;

    // Cinco caracteres consecutivos con intervalos cortos indican un escáner.
    if (diferencia > 0 && diferencia <= 80) {
      this.teclasRapidas++;
    } else {
      this.teclasRapidas = 1;
    }

    this.ultimaTecla = ahora;

    if (this.teclasRapidas >= 5) {
      this.cancelarTemporizadorEscaner();

      // Se reinicia con cada carácter para esperar al final de la lectura.
      this.temporizadorEscaner = setTimeout(() => {
        this.temporizadorEscaner = null;

        // Solo valida si ya se pudo extraer una cédula completa y válida.
        // Así no se borra una lectura que todavía esté incompleta.
        if (!this.buscando && this.extraerCedula(this.cedula)) {
          this.validar();
        }

        this.teclasRapidas = 0;
        this.ultimaTecla = 0;
      }, 400);
    }
  }

  private cancelarTemporizadorEscaner(): void {
    if (this.temporizadorEscaner !== null) {
      clearTimeout(this.temporizadorEscaner);
      this.temporizadorEscaner = null;
    }
  }

  private quitarCeros(numero: string): string {
    return numero.replace(/^0+/, '');
  }

  // Una cédula nunca pasa de 10 dígitos. Si algo más largo llega hasta aquí,
  // es una lectura mal armada: se rechaza en vez de consultar un número raro.
  private validarLongitud(numero: string): string {
    return /^\d{1,10}$/.test(numero) ? numero : '';
  }

  private extraerCedula(texto: string): string {
    // Ignora al inicio espacios, caracteres de control (algunos lectores los
    // anteponen) y comillas/igual (cuando el texto pasa por una hoja de cálculo).
    const textoLimpio = texto.replace(/^[\s\u0000-\u001f\u007f="'“”]+/, '');

    // FORMATO 1: cédula de 10 dígitos entre paréntesis.
    // Ejemplo: (0066923587) -> 66923587
    const formatoUno = textoLimpio.match(/\((\d{10})\)/);

    if (formatoUno) {
      return this.validarLongitud(this.quitarCeros(formatoUno[1]));
    }

    // FORMATO 2: código 020341...B.
    // Busca la cédula después de 13341515 y toma todos los dígitos seguidos.
    // No exige qué letra viene después: un apellido que empiece con Á, Ñ o con
    // un carácter raro (el lector cambia LONDOÑO por LONDOO) no debe fallar.
    // Acepta cédulas de diferentes longitudes.
    // Ejemplo: 13341515785458MORENO -> 785458
    const formatoDos = textoLimpio.match(
        /^020341\d+B[\s\S]*?13341515(\d+)/
    );

    if (formatoDos) {
      return this.validarLongitud(this.quitarCeros(formatoDos[1]));
    }

    // FORMATO 3: código antiguo A010100.
    // Extrae las posiciones 9 a 18.
    if (textoLimpio.startsWith('A010100')) {
      const fragmento = textoLimpio.slice(8, 18);

      if (/^\d{10}$/.test(fragmento)) {
        return this.validarLongitud(this.quitarCeros(fragmento));
      }
    }

    // FORMATO 4: cero + 10 dígitos + B.
    // Ejemplo: 01031460915B -> 1031460915
    const formatoCuatro = textoLimpio.match(/^0(\d{10})B/);

    if (formatoCuatro) {
      return this.validarLongitud(this.quitarCeros(formatoCuatro[1]));
    }

    // DIGITACIÓN MANUAL: solo números, tolerando puntos y espacios
    // (por ejemplo 52.345.678).
    // No extraer números arbitrarios de un código desconocido.
    if (/^[\d.\s]+$/.test(textoLimpio)) {
      return this.validarLongitud(
          this.quitarCeros(textoLimpio.replace(/\D/g, ''))
      );
    }

    return '';
  }

  agregarNumero(numero: string): void {
    if (this.buscando) return;

    this.cedula += numero;
    this.resultado = null;
    this.enfocarInput();
  }

  borrarUltimo(): void {
    if (this.buscando) return;

    this.cedula = this.cedula.slice(0, -1);
    this.resultado = null;
    this.enfocarInput();
  }

  borrarTodo(): void {
    if (this.buscando) return;

    this.cedula = '';
    this.resultado = null;
    this.enfocarInput();
  }

  validar(): void {
    this.cancelarTemporizadorEscaner();
    this.teclasRapidas = 0;
    this.ultimaTecla = 0;

    if (this.buscando) return;

    const numeroCedula = this.extraerCedula(this.cedula);

    if (!numeroCedula) {
      this.toastService.error(
          'No se encontró una cédula válida. Verifique el escaneo o digite el número.'
      );

      this.cedula = '';
      this.enfocarInput();
      return;
    }

    this.buscando = true;
    this.resultado = null;

    this.ingresoService.validarCedula(numeroCedula).subscribe({
      next: (res) => {
        this.resultado = res;
        this.buscando = false;
        this.cedula = '';
        this.enfocarInput();
      },
      error: () => {
        this.toastService.error(
            'No se pudo consultar el sistema. Verifica que el backend esté disponible.'
        );

        this.buscando = false;
        this.enfocarInput();
      }
    });
  }

  tituloResultado(): string {
    if (!this.resultado) return '';

    if (this.resultado.tipoMovimiento === 'SALIDA') {
      return 'SALIDA REGISTRADA';
    }

    return this.resultado.autorizado
        ? 'INGRESO AUTORIZADO'
        : 'INGRESO NO PERMITIDO';
  }

  claseResultado(): string {
    if (!this.resultado) return '';

    if (this.resultado.tipoMovimiento === 'SALIDA') {
      return 'salida';
    }

    return this.resultado.autorizado
        ? 'autorizado'
        : 'no-autorizado';
  }

  private enfocarInput(): void {
    setTimeout(() => {
      this.inputCedula?.nativeElement.focus();
    }, 0);
  }
}