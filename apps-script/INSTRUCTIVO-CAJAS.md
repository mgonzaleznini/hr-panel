Cómo activar el tablero de la línea de cajas en el panel HRnini. Última actualización: 31/12/2026.

# Tablero de cajas en HRnini

## Qué hace
- Es el tablero con Línea, Horarios y VenDo. Se abre desde el menú **Gestión** del panel, con el mismo usuario.
- Lo ven el administrador y los supervisores con sector `LINEA DE CAJAS` (sin sucursal cargada, o La Plata). El servidor lo revisa en cada pedido.
- Guarda en una planilla nueva y privada, **Línea de Cajas - datos del tablero**. No toca las hojas de Base Nini. La hoja `Cambios` dice quién cambió qué y cuándo.
- El botón **Excel** del tablero baja todo: horarios, cajas, crédito y débito, ventas y demanda (últimas 26 semanas y las que siguen).

## Pasos para activarlo

### 1. Apps Script
1. Base Nini → **Extensiones → Apps Script** (proyecto "Hr nini").
2. **Editor → ＋ → Secuencia de comandos** → nombre `Cajas` → borrar lo que trae y pegar todo `apps-script/Cajas.gs`.
3. En `Seguridad.gs`, buscar `// Acciones de Planificación Horaria` y pegar justo arriba:
   ```js
   // Tablero de la línea de cajas (Cajas.gs). El rol y el sector se revisan adentro.
   if (/^cajas/.test(accion)) return seg_json_(caj_accion_(usuario, accion, body));
   ```
4. Guardar.
5. **Implementar → Gestionar implementaciones** → la que termina en `...6sKeQF4vGg` → lápiz → **Nueva versión** → Implementar.

6. En `Seguridad.gs`, dentro de `doPost`, justo arriba de `// De acá en adelante, todo requiere una sesión válida.`:
   ```js
   if (accion === 'cajasRecibirDemanda') return seg_json_(caj_recibirDemanda_(body));
   ```
   Es la entrada del envío automático de la demanda horaria. Usa su propia clave y sólo permite cargar esos datos. Si se agrega después, repetir el paso 5.

### 2. Datos iniciales (una sola vez)
1. Entrar al panel como administrador. En **Gestión** aparece **Tablero de cajas**. Antes del paso 1 no aparece.
2. Abrirlo y elegir el archivo `planilla-inicial-cajas.json`. Tiene legajos y licencias: **no subirlo nunca a este repo, que es público**.
3. Se crea la planilla y se abre el tablero. Recién ahí lo empieza a ver Línea de Cajas.

### 3. Usuarios
El supervisor de Cajas tiene que tener `LINEA DE CAJAS` en la columna **Sector** de la hoja Usuarios.

## Demanda horaria (VenDo)
- Son los cajeros sugeridos por hora que calcula la empresa. VenDo los compara con los planificados. Si no hay demanda cargada, usa las ventas.
- Se carga a mano con **Cargar archivo** (.csv o .json), o sola con el programa de envío. Se toma sólo La Plata, y nunca legajos ni nombres.
- La clave del envío la crea el administrador en VenDo. Crear otra anula la anterior.
- El archivo original trae legajos y nombres: **no subirlo nunca a este repo**.

## Cuidado
- No cambiar a mano las hojas de la planilla de datos: el tablero las lee con ese formato exacto. Para trabajar los datos, usar el Excel.
- El acceso a los datos está en un solo archivo, `cajas/conexion.js`. Si se mudan a otro servidor, se cambia ahí.
