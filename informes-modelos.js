// ═══════════════════════════════════════════════════════════════
// MODELOS DE INFORME (texto precargado por motivo)
// Última actualización: 29/12/2026
//  g = grupo del desplegable · m = motivo · cat = motivo del catálogo de sanciones de RRHH
//  c = datos a completar: [clave, etiqueta, ejemplo, opcional ('o'), tipo de campo]
//  t = texto. {clave} se reemplaza por el dato. Lo que está entre [[ ]] sale solo si ese dato se completó.
// El texto cuenta hechos: no califica la conducta ni menciona sanciones, eso lo define RRHH.
// La fecha, la hora, las fotos y el cierre se agregan solos (ver infTexto).
// ═══════════════════════════════════════════════════════════════
const INF_CLI = [['cli','Cliente','9324','o'], ['carro','Carro','10978','o']];
const INF_MODELOS = [
  // ── Mercadería y pedidos
  { g:'Mercadería y pedidos', m:'Mercadería en mal estado', cat:'Error operativo', c:[['cant','Cantidad','2 bultos'],['prod','Producto','harina leudante'],['pos','Posición','5-256-1','o'],...INF_CLI,['est','¿En qué estado estaba?','el bulto estaba roto y manchado']],
    t:'la persona mencionada tenía que cargar {cant} de {prod}[[, posición {pos}]][[, cliente {cli}]][[, carro {carro}]], y cargó mercadería no apta para la venta: {est}. El carro tiene que salir bien armado y con la mercadería en perfectas condiciones.' },
  { g:'Mercadería y pedidos', m:'Error en preparación', cat:'Error en preparación', c:[['corr','¿Qué correspondía preparar?','3 bultos de aceite 900 ml'],['enc','¿Qué se encontró?','3 bultos de aceite 1,5 l'],...INF_CLI,['quien','¿Quién lo detectó?','control de muelle','o']],
    t:'se detectó un error en un pedido preparado por la persona mencionada[[, cliente {cli}]][[, carro {carro}]]: correspondía {corr} y se encontró {enc}.[[ Lo detectó {quien}.]]' },
  { g:'Mercadería y pedidos', m:'Faltante de mercadería', cat:'Faltante de mercadería', c:[['falta','¿Qué faltó?','1 bulto de yerba 1 kg'],...INF_CLI,['quien','¿Quién lo detectó?','control de muelle','o']],
    t:'se detectó un faltante de {falta} en un pedido a cargo de la persona mencionada[[, cliente {cli}]][[, carro {carro}]].[[ Lo detectó {quien}.]]' },
  { g:'Mercadería y pedidos', m:'Sobrante de mercadería', cat:'Sobrante de mercadería', c:[['sobra','¿Qué sobró?','1 bulto de yerba 1 kg'],...INF_CLI,['quien','¿Quién lo detectó?','control de muelle','o']],
    t:'se detectó un sobrante de {sobra} en un pedido a cargo de la persona mencionada[[, cliente {cli}]][[, carro {carro}]].[[ Lo detectó {quien}.]]' },
  { g:'Mercadería y pedidos', m:'No corta carro', cat:'No corta carro', c:[...INF_CLI,['cons','¿Qué provocó?','demora en el control de salida','o']],
    t:'la persona mencionada no realizó el corte de carro[[, cliente {cli}]][[, carro {carro}]].[[ Esto provocó {cons}.]]' },
  { g:'Mercadería y pedidos', m:'Error operativo', cat:'Error operativo', c:[['lugar','Lugar','muelle 4'],['que','¿Cuál fue el error?','dejó la mercadería de frío fuera de cámara'],['cons','¿Qué provocó?','la pérdida de 6 bultos','o']],
    t:'en {lugar}, la persona mencionada cometió el siguiente error operativo: {que}.[[ Esto provocó {cons}.]]' },
  { g:'Mercadería y pedidos', m:'Bajo rendimiento', cat:'Rendimiento en depósito', c:[['per','Período','del 01/12 al 07/12'],['real','¿Cuánto hizo?','14 carros por turno'],['obj','Objetivo informado','21 carros por turno'],['adv','¿Cuándo se le avisó antes?','el 02/12','o']],
    t:'la persona mencionada registró en el período {per} un rendimiento de {real}, cuando el objetivo informado para su puesto es de {obj}.[[ Ya se le había avisado: {adv}.]]' },
  { g:'Mercadería y pedidos', m:'Tiempo muerto', cat:'Tiempo muerto', c:[['desde','Desde','','','time'],['hasta','Hasta','','','time'],['lugar','Lugar','pasillo 12'],['dijo','¿Qué dijo la persona?','que esperaba una máquina','o']],
    t:'la persona mencionada estuvo sin realizar sus tareas desde las {desde} hasta las {hasta} hs en {lugar}.[[ Consultada, dijo {dijo}.]]' },
  // ── Máquinas y seguridad
  { g:'Máquinas y seguridad', m:'Choque en depósito', cat:'Choque en depósito', c:[['maq','Máquina','autoelevadora 14'],['contra','¿Contra qué chocó?','la estantería del pasillo 8'],['danio','Daños','un parante doblado','o'],['her','¿Hubo personas lesionadas?','no']],
    t:'la persona mencionada, con la máquina {maq}, chocó contra {contra}.[[ Daños: {danio}.]] Personas lesionadas: {her}.' },
  { g:'Máquinas y seguridad', m:'Rotura de elemento de trabajo', cat:'Rotura de elemento de trabajo', c:[['elem','Elemento','lectora 22'],['como','¿Cómo se rompió?','se le cayó desde la máquina']],
    t:'se rompió un elemento de trabajo a cargo de la persona mencionada: {elem}. Cómo ocurrió: {como}.' },
  { g:'Máquinas y seguridad', m:'Máquina con batería baja', cat:'Máquina con batería baja', c:[['maq','Máquina','apiladora 7'],['carga','Nivel de batería','una línea'],['lugar','¿Dónde quedó?','pasillo 3','o']],
    t:'la persona mencionada dejó la máquina {maq} con la batería en {carga}[[, en {lugar}]], sin ponerla a cargar.' },
  { g:'Máquinas y seguridad', m:'Check list de máquina', cat:'Check list de máquina', c:[['maq','Máquina','apiladora 7'],['falta','¿Qué faltante o falla se encontró?','falta el espejo izquierdo']],
    t:'se detectó que la máquina {maq}, a cargo de la persona mencionada, tenía lo siguiente: {falta}. Eso no figura en el check list que se completa antes de empezar la jornada.' },
  { g:'Máquinas y seguridad', m:'Sin elementos de seguridad', cat:'Falta de elemento de seguridad', c:[['elem','¿Qué elemento no usaba?','casco'],['lugar','Lugar','depósito, pasillo 12'],['tarea','¿Qué estaba haciendo?','bajaba mercadería con la apiladora']],
    t:'se encontró a la persona mencionada en {lugar} sin {elem}. En ese momento, {tarea}.' },
  { g:'Máquinas y seguridad', m:'Falta de indumentaria', cat:'Falta de indumentaria', c:[['prenda','¿Qué prenda faltaba?','remera de trabajo'],['dijo','¿Qué dijo la persona?','que la tenía para lavar','o']],
    t:'la persona mencionada se presentó en su puesto sin la siguiente indumentaria de trabajo: {prenda}.[[ Consultada, dijo {dijo}.]]' },
  // ── Conducta
  { g:'Conducta', m:'Uso de celular', cat:'Uso de celular', c:[['lugar','Lugar','caja 14'],['tarea','¿Qué tarea tenía asignada?','atención de clientes'],['tiempo','¿Cuánto tiempo?','unos 10 minutos','o']],
    t:'se encontró a la persona mencionada en {lugar} usando su celular particular en horario de trabajo[[, durante {tiempo}]]. Tenía asignada la siguiente tarea: {tarea}.' },
  { g:'Conducta', m:'Uso de auriculares', cat:'Uso de auriculares', c:[['lugar','Lugar','pasillo 5'],['tarea','¿Qué tarea tenía asignada?','preparación de pedidos']],
    t:'se encontró a la persona mencionada en {lugar} usando auriculares en horario de trabajo. Tenía asignada la siguiente tarea: {tarea}.' },
  { g:'Conducta', m:'Se niega a realizar tareas', cat:'Se niega a realizar tareas', c:[['tarea','¿Qué se le pidió?','descargar el camión del muelle 3'],['quien','¿Quién se lo pidió?','el supervisor del turno'],['dijo','¿Qué respondió?','que no le correspondía'],['test','Testigos','','o']],
    t:'{quien} le pidió a la persona mencionada la siguiente tarea: {tarea}. La persona no la realizó y respondió {dijo}.[[ Testigos: {test}.]]' },
  { g:'Conducta', m:'Abandono de puesto', cat:'Abandona tareas', c:[['puesto','Puesto','caja 9'],['min','¿Cuántos minutos faltó?','25'],['donde','¿Dónde se la encontró?','el comedor','o']],
    t:'la persona mencionada se retiró de su puesto ({puesto}) sin avisar al supervisor de turno, y no se la encontró durante {min} minutos.[[ Luego se la encontró en {donde}.]]' },
  { g:'Conducta', m:'Durmiendo', cat:'Durmiendo', c:[['lugar','Sector','depósito'],['donde','¿Dónde exactamente?','arriba de unos pallets, pasillo 20'],['quien','¿Quién la encontró?','el supervisor del turno']],
    t:'{quien} encontró a la persona mencionada durmiendo en el sector {lugar}, en el siguiente lugar: {donde}.' },
  { g:'Conducta', m:'Fumar', cat:'Fumar', c:[['lugar','Lugar','vestuario'],['quien','¿Quién la vio?','personal de Seguridad']],
    t:'{quien} vio a la persona mencionada fumando en {lugar}, dentro del establecimiento, donde está prohibido.' },
  { g:'Conducta', m:'Falta de respeto o discusión', cat:'Multiuso (motivo a completar)', c:[['lugar','Lugar','línea de cajas'],['con','¿Con quién?','un cliente'],['que','¿Qué dijo o hizo? (textual, si se puede)','le contestó: "arreglate solo"'],['test','Testigos','','o']],
    t:'en {lugar} hubo una situación entre la persona mencionada y {con}. Lo que dijo o hizo la persona: {que}.[[ Testigos: {test}.]]' },
  { g:'Conducta', m:'Consumo de mercadería', cat:'Consumo de mercadería', c:[['lugar','Sector','salón, góndola de galletitas'],['prod','¿Qué producto?','un paquete de galletitas'],['quien','¿Quién lo vio?','el supervisor del turno'],['ticket','¿Mostró ticket?','no']],
    t:'{quien} vio a la persona mencionada consumiendo {prod} en el sector {lugar}. Mostró ticket de compra: {ticket}.' },
  { g:'Conducta', m:'Permanencia en vestuario', cat:'Vestuario', c:[['desde','Desde','','','time'],['hasta','Hasta','','','time'],['dijo','¿Qué dijo la persona?','','o']],
    t:'la persona mencionada permaneció en el vestuario desde las {desde} hasta las {hasta} hs, fuera de su puesto.[[ Consultada, dijo {dijo}.]]' },
  { g:'Conducta', m:'Circula con mochila', cat:'Circula con mochila', c:[['lugar','Lugar','depósito, pasillo 2'],['quien','¿Cómo se detectó?','por las cámaras de seguridad']],
    t:'se vio a la persona mencionada circulando con su mochila personal en {lugar}, donde no está permitido. Se detectó {quien}.' },
  { g:'Conducta', m:'No marca productos', cat:'No marca productos', c:[['prod','¿Qué productos?','una gaseosa de 500 ml'],['quien','¿Quién lo detectó?','Seguridad, en el puesto de salida']],
    t:'se detectó que la persona mencionada tenía entre sus pertenencias {prod}, sin haberlo marcado al ingresar. Lo detectó {quien}.' },
  // ── Cajas
  { g:'Cajas', m:'Error de facturación', cat:'Error de facturación', c:[['que','¿Cuál fue el error?','facturó 1 bulto en lugar de 10'],['comp','Comprobante','ticket 0012-00045678','o'],['imp','Diferencia','$ 45.000','o'],['cli','Cliente','9324','o']],
    t:'se detectó un error de facturación de la persona mencionada[[, cliente {cli}]][[, comprobante {comp}]]: {que}.[[ Diferencia: {imp}.]]' },
  { g:'Cajas', m:'Faltante de caja', cat:'Faltante de caja', c:[['caja','Caja','14'],['imp','Importe','$ 5.000'],['quien','¿Quién lo detectó?','Tesorería','o']],
    t:'la rendición de la caja {caja}, a cargo de la persona mencionada, tuvo un faltante de {imp}.[[ Lo detectó {quien}.]]' },
  { g:'Cajas', m:'Sobrante de caja', cat:'Sobrante de caja', c:[['caja','Caja','14'],['imp','Importe','$ 5.000'],['vale','¿Hizo el vale?','no']],
    t:'la rendición de la caja {caja}, a cargo de la persona mencionada, tuvo un sobrante de {imp}. Hizo el vale correspondiente: {vale}.' },
  { g:'Cajas', m:'No abre bultos', cat:'Apertura de bultos (cajero)', c:[['caja','Caja','14'],['prod','¿Qué bultos?','3 cajas cerradas de vino'],['cli','Cliente','9324','o']],
    t:'la persona mencionada, en la caja {caja}, facturó {prod}[[ al cliente {cli}]] sin hacer la apertura aleatoria de bultos cerrados para verificar el contenido.' },
  { g:'Cajas', m:'Factura desde el carro', cat:'Factura desde carro', c:[['caja','Caja','14'],['cli','Cliente','9324','o']],
    t:'la persona mencionada, en la caja {caja}, facturó la mercadería desde el carro[[ del cliente {cli}]], sin pasarla por la cinta.' },
  // ── Reparto
  { g:'Reparto', m:'Faltante de efectivo', cat:'Faltante de efectivo', c:[['imp','Importe','$ 20.000'],['hoja','Hoja de ruta o reparto','4587','o'],['dijo','¿Qué dijo la persona?','que un cliente le pagó de menos','o']],
    t:'la rendición de la persona mencionada[[, reparto {hoja}]] tuvo un faltante de efectivo de {imp}.[[ Consultada, dijo {dijo}.]]' },
  { g:'Reparto', m:'Desvío de recorrido', cat:'Desvío a domicilio (chofer)', c:[['dom','Dominio del camión','AB 123 CD'],['donde','¿Dónde estuvo?','calle 120 y 530, La Plata'],['desde','Desde','','','time'],['hasta','Hasta','','','time'],['como','¿Cómo se detectó?','por el seguimiento satelital']],
    t:'el camión dominio {dom}, a cargo de la persona mencionada, salió de la ruta asignada y estuvo en {donde} desde las {desde} hasta las {hasta} hs. Se detectó {como}.' },
  { g:'Reparto', m:'No termina el reparto', cat:'No termina el reparto', c:[['hoja','Hoja de ruta o reparto','4587'],['cant','¿Cuántos clientes quedaron sin entregar?','3'],['dijo','¿Qué motivo dio?','que no llegaba con el horario']],
    t:'la persona mencionada volvió a la empresa sin terminar el reparto {hoja}. Clientes sin entregar: {cant}. Motivo que dio: {dijo}.' },
  { g:'Reparto', m:'Rotura de elemento del camión', cat:'Rotura de elemento del camión', c:[['dom','Dominio del camión','AB 123 CD'],['danio','¿Qué se rompió?','el espejo derecho'],['dijo','¿Qué dijo la persona?','que lo rozó otro vehículo','o']],
    t:'el camión dominio {dom}, a cargo de la persona mencionada, volvió a la empresa con el siguiente daño: {danio}.[[ Consultada, dijo {dijo}.]]' },
  { g:'Reparto', m:'Exceso de velocidad', cat:'Exceso de velocidad', c:[['dom','Dominio del vehículo','AB 123 CD'],['vel','Velocidad registrada','98 km/h'],['max','Máxima permitida','80 km/h'],['lugar','Lugar','Autopista Buenos Aires - La Plata, km 30','o']],
    t:'se registró que la persona mencionada circulaba con el vehículo dominio {dom} a {vel}, cuando la máxima permitida era de {max}[[, en {lugar}]].' },
  // ── Horarios
  { g:'Horarios', m:'Llegada tarde', cat:'Llegada tarde', c:[['tenia','Horario de entrada','','','time'],['llego','Hora en que llegó','','','time'],['aviso','¿Avisó?','no'],['dijo','¿Qué motivo dio?','','o']],
    t:'la persona mencionada tenía que ingresar a las {tenia} hs y llegó a las {llego} hs. Avisó antes: {aviso}.[[ Motivo que dio: {dijo}.]]' },
  { g:'Horarios', m:'Salida anticipada', cat:'Salida anticipada', c:[['tenia','Horario de salida','','','time'],['salio','Hora en que se fue','','','time'],['aut','¿Alguien la autorizó?','no'],['dijo','¿Qué motivo dio?','','o']],
    t:'la persona mencionada tenía que retirarse a las {tenia} hs y se fue a las {salio} hs. Autorización: {aut}.[[ Motivo que dio: {dijo}.]]' },
  { g:'Horarios', m:'Exceso de descanso', cat:'Exceso de descanso', c:[['desde','Salió a las','','','time'],['hasta','Volvió a las','','','time'],['corr','Minutos que le corresponden','30']],
    t:'la persona mencionada tomó su descanso desde las {desde} hasta las {hasta} hs, cuando le corresponden {corr} minutos.' },
  { g:'Horarios', m:'No fichó', cat:'No fichó ingreso / egreso', c:[['que','¿Qué no fichó?','el ingreso'],['real','Horario real','06:00'],['dijo','¿Qué motivo dio?','','o']],
    t:'la persona mencionada no fichó {que}. Horario real informado: {real}.[[ Motivo que dio: {dijo}.]]' },
  // ── Otro
  { g:'Otro', m:'Otro', cat:'Multiuso (motivo a completar)', c:[['que','¿Qué pasó?','qué hizo la persona, dónde y quién lo vio','','area']],
    t:'ocurrió lo siguiente con la persona mencionada: {que}.' },
];
const INF_CIERRE = 'Se solicita a RR.HH. la intervención que considere.';

const infModelo = m => INF_MODELOS.find(x => x.m === m);
const infLimpio = v => String(v ?? '').replace(/\s+/g, ' ').trim().replace(/[.,;\s]+$/, '');

// Arma el texto. hueco(etiqueta) dice qué mostrar cuando falta un dato (en la vista previa).
function infTexto(mod, datos, { fecha, hora, extra, fotos }, hueco = () => '……'){
  const val = k => infLimpio(datos[k]), etq = k => (mod.c.find(c => c[0] === k) || [k, k])[1];
  const poner = (s, h) => s.replace(/\{(\w+)\}/g, (_, k) => val(k) || h(etq(k)));
  let t = mod.t.replace(/\[\[(.*?)\]\]/g, (_, s) => [...s.matchAll(/\{(\w+)\}/g)].every(x => val(x[1])) ? s : '');
  t = poner(t, hueco);
  const f = String(fecha || '').split('-').reverse().join('/'), mas = String(extra || '').trim();
  return `Se pasa a informar que el día ${f || hueco('Fecha')}${hora ? `, siendo las ${hora} hs` : ''}, ${t}${mas ? ' ' + mas.replace(/([^.!?])$/, '$1.') : ''}${fotos ? ' Se adjuntan imágenes.' : ''} ${INF_CIERRE}`;
}
