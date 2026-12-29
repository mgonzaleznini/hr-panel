Cómo activar el apartado Novedades del panel HRnini. Última actualización: 29/12/2026.

# Novedades en HRnini

## Qué hace

| Quién | Qué hace |
|---|---|
| Jefe / Supervisor | Carga novedades de su sector (una persona o varias a la vez), ve todas las de su sector y corrige o anula las que todavía no se cargaron en el sistema. |
| Analista / Administrador | Ve lo cargado, descarga el Excel, carga en el sistema y marca **Cargado**. Si algo está mal, lo devuelve al sector con una observación. El analista con sucursal ve solo esa sucursal. |
| Dirección | Ve cantidades por sector, sin nombres. |

**Estados:** Pendiente → Cargado. Si RRHH la devuelve, pasa a "Novedad mal cargada" y, cuando el sector la corrige, vuelve a Pendiente. Franco adeudado, Enfermedad y Suspension quedan en "No se carga" y nunca figuran pendientes.

**Mail:** uno por día, entre las 18 y las 19, con cantidades por sector y sede. No lleva nombres ni tipos de novedad. Si no se cargó nada, no se manda.

**Controles:**
- El servidor revisa el rol, el sector y la sucursal en cada pedido. Un supervisor sin Sector en la hoja Usuarios no ve ni carga nada.
- Pide los datos que corresponden a cada tipo, no deja repetir la misma novedad y no acepta del supervisor fechas de más de 60 días.
- Si una novedad cambió después de descargar el Excel, no se marca como cargada: el panel avisa cuál es.
- Nada se borra. Cada cambio queda en la hoja `Novedades_Log`.

## Prueba con Línea de Cajas
Desde el 29/12/2026 usan Novedades RRHH y Línea de Cajas. Los demás sectores siguen con la planilla y no ven la pestaña, tampoco Dirección. Para sumar un sector, agregarlo en `PILOTO` (Novedades.gs, y publicar versión nueva) y en `NOV_PILOTO` (novedades.js). Con la lista vacía `[]` queda para todos.

## Pasos para activarlo (en este orden)

### 1. Apps Script
1. Base Nini → **Extensiones → Apps Script** (proyecto "Hr nini").
2. **Configuración del proyecto** (el engranaje) → **Propiedades de la secuencia de comandos → Agregar propiedad**. Propiedad: `NOV_MAILS`. Valor: los mails que reciben el resumen, separados por coma. Guardar. No van en el código, porque el repo es público.
3. **Editor → ＋ → Secuencia de comandos** → nombre `Novedades` → pegar todo `apps-script/Novedades.gs`.
4. En `Seguridad.gs`, dentro de `doPost`, justo antes de `// Acciones de Planificación Horaria`, agregar:
   ```js
   // Novedades del personal (Novedades.gs). Cada acción revisa el rol y el sector adentro.
   if (/^novedad/.test(accion)) return seg_json_(nov_accion_(usuario, accion, body));
   ```
5. Guardar. Elegir la función `novedadesInstalar` y tocar **▶ Ejecutar**. Google pide permiso para enviar mails y crear activadores: lo acepta Miguel. Crea las hojas `Novedades` y `Novedades_Log` y programa el mail diario.
6. **Implementar → Gestionar implementaciones** → la que termina en `...6sKeQF4vGg` → lápiz → **Nueva versión** → Implementar.

### 2. Panel
Pasar la rama `novedades` a `main`, recién después del paso 1.

### 3. Usuarios
Cada jefe o supervisor tiene que tener su **Sector** en la hoja Usuarios, escrito igual que en la nómina. Si tiene varios, van separados por coma.

## Cómo probar
1. Entrar como supervisor → Novedades → cargar una de prueba.
2. Entrar como analista → descargar el Excel → devolverla al sector con una observación.
3. Entrar como supervisor → corregirla.
4. Entrar como administrador → anularla con motivo, para que no cuente.
