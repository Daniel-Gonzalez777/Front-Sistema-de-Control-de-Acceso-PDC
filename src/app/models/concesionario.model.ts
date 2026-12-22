export interface Concesionario {
  id?: number;
  nombre: string;
  nit: string;
  activo: boolean;

  // Estado del ARL. Lo calcula el backend y solo llega al LEER concesionarios;
  // no se envía al guardar (por eso todos son opcionales).
  arlVigenteHasta?: string | null;   // 'yyyy-MM-dd'; null = nunca activado o desactivado a mano
  arlActiva?: boolean;               // true si está vigente hoy
  proximoDiaLimite?: string | null;  // próximo día límite de pago según el NIT
  diaHabilLimite?: number | null;    // 2 a 16: qué día hábil del mes vence el pago
  nitValidoParaArl?: boolean;        // false si el NIT no permite calcular el día de pago
}