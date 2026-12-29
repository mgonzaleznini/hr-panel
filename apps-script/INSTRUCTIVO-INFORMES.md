Cómo activar el apartado Informes del panel HRnini. Última actualización: 29/12/2026.

# Informes de empleados en HRnini

## Qué hace

| Quién | Qué hace |
|---|---|
| Supervisor | Carga el informe de una persona de su sector (con hasta 4 fotos). El panel lo imprime con el formato de siempre: firma el jefe, el empleado escribe el descargo y se lleva a RRHH. Después el supervisor solo ve que se generó (no ve el estado ni la medida). |
| Analista / Administrador | Bandeja con filtros, alertas de plazo y reincidencia. Adjunta el papel firmado escaneado, decide la medida y cierra. Analista con sucursal: solo ve esa sucursal. |
| Dirección | Ve la bandeja, sin modificar. |
| Ficha 360 | Bloque "Informes de supervisores" con los antecedentes de la persona (no lo ven los supervisores). |

**Modelos:** el supervisor elige el motivo y completa los datos que pide; el texto se arma solo. Los textos están en `informes-modelos.js` (40 motivos). Para cambiar uno alcanza con editar ese archivo: no hace falta tocar el servidor.

**Pedido de sanción:** en el detalle del informe, RRHH copia un texto listo para pedir la notificación. Lleva el hecho, la sede, el sector, el modelo sugerido y las sanciones de los últimos 12 meses. No lleva nombre ni legajo.

**Inicio:** RRHH y Dirección ven cuántos informes hay sin resolver.

**Circuito:** Generado → Recibido (al adjuntar el papel firmado) → Resuelto (al elegir la medida) → Cerrado (sanción firmada archivada, o sin medida). También se puede Anular (con motivo).

**Numeración:** `INF-LP-2026-0001` / `INF-MO-2026-0001`, correlativa por sucursal y año.

**Controles:**
- El supervisor solo puede cargar informes de su gente. El servidor lo revisa.
- Para cerrar hace falta el papel firmado. Para anular o reabrir hay que escribir el motivo. Solo el administrador reabre.
- Cada cambio queda en la hoja `Informes_Log`: quién lo hizo, cuándo y qué cambió.
- Las fotos y los escaneos van a una carpeta privada de Drive ("HR Nini - Informes (no compartir)"), con una subcarpeta por legajo. El panel nunca recibe links de Drive: pide el archivo al servidor, que primero revisa el permiso.
- Alertas: más de 7 días desde el hecho sin resolver, más de 3 días sin el papel firmado, y 3 o más informes de la misma persona en 90 días. Se cambian en `informes.js` (INF_PLAZO_DIAS, INF_PLAZO_PAPEL, INF_REINC).

## Pasos para activarlo (en este orden)

### 1. Apps Script
1. Base Nini → **Extensiones → Apps Script** (proyecto "Hr nini").
2. **＋ → Secuencia de comandos** → nombre `Informes` → pegá todo `apps-script/Informes.gs`.
3. En `Seguridad.gs`, dentro de `doPost`, justo antes de `// Acciones de Planificación Horaria`, agregá:
   ```js
   // Informes de empleados (Informes.gs). Cada acción revisa el rol adentro.
   if (/^informe/.test(accion)) return seg_json_(inf_accion_(usuario, accion, body));
   ```
4. Guardá. Elegí la función `informesInstalar` y tocá **▶ Ejecutar**. Google va a pedir permiso para usar **Drive**: lo acepta Miguel. Esto crea las hojas `Informes` e `Informes_Log` y la carpeta de Drive.
5. **Implementar → Gestionar implementaciones** → la que termina en `...6sKeQF4vGg` → lápiz → **Nueva versión** → Implementar.

### 2. Panel
Pasar la rama `informes` a `main`, recién después del paso 1.

### 3. Usuarios
Cada supervisor tiene que tener cargado el **Sector** en la hoja Usuarios. Si no lo tiene, el panel no lo deja cargar informes.

## Cómo probar
1. Entrar como supervisor → Informes → cargar uno de prueba con una foto → tiene que salir la hoja para imprimir.
2. Entrar como admin → Informes → abrirlo → adjuntar un PDF → tiene que pasar a "Recibido".
3. Elegir una medida → "Resuelto". Cerrar → "Cerrado". Revisar la hoja `Informes_Log`.
4. Anular el informe de prueba (con motivo) para que no cuente.
