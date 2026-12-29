// Arma un archivo Excel (.xlsx) sin librerías externas: los datos no salen del navegador.
// Las fechas usan el formato integrado "Fecha corta" (14): con uno personalizado, Payroll las leía vacías.
// Uso: EXCEL.descargar('archivo.xlsx', 'Hoja', columnas, filas)
//   columnas: [{ titulo, campo, ancho, tipo }]   tipo: 'texto' (por defecto) | 'numero' | 'fecha' (AAAA-MM-DD)
const EXCEL = (() => {
  const enc = new TextEncoder();
  const xml = s => String(s ?? '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const CAB = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
  const letra = n => { let s = ''; for(n++; n; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + (n - 1) % 26) + s; return s; };

  function celda(ref, valor, tipo, estilo){
    if(valor === '' || valor === null || valor === undefined) return '';
    if(tipo === 'numero' && /^\d{1,12}(\.\d{1,4})?$/.test(String(valor))) return `<c r="${ref}"><v>${Number(valor)}</v></c>`;
    if(tipo === 'fecha' && /^\d{4}-\d{2}-\d{2}$/.test(valor)){
      const [a, m, d] = valor.split('-').map(Number);
      return `<c r="${ref}" s="2"><v>${Date.UTC(a, m - 1, d) / 86400000 + 25569}</v></c>`;
    }
    return `<c r="${ref}" t="inlineStr"${estilo ? ` s="${estilo}"` : ''}><is><t xml:space="preserve">${xml(valor)}</t></is></c>`;
  }

  function hojaXml(cols, filas){
    const cab = `<row r="1">${cols.map((c, i) => celda(letra(i) + 1, c.titulo, 'texto', 1)).join('')}</row>`;
    const cuerpo = filas.map((f, n) => `<row r="${n + 2}">${cols.map((c, i) => celda(letra(i) + (n + 2), f[c.campo], c.tipo)).join('')}</row>`).join('');
    return CAB + '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
      + '<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>'
      + `<cols>${cols.map((c, i) => `<col min="${i + 1}" max="${i + 1}" width="${c.ancho || 14}" customWidth="1"/>`).join('')}</cols>`
      + `<sheetData>${cab}${cuerpo}</sheetData><autoFilter ref="A1:${letra(cols.length - 1)}${filas.length + 1}"/></worksheet>`;
  }

  const TABLA = Array.from({ length: 256 }, (_, n) => { for(let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
  const crc32 = b => { let c = 0xFFFFFFFF; for(const x of b) c = TABLA[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };

  // Un .xlsx es un .zip con archivos XML adentro (acá, sin comprimir).
  function zip(archivos){
    const partes = [], indice = []; let pos = 0;
    const num = (v, n) => Array.from({ length: n }, (_, i) => (v >>> (8 * i)) & 255);
    archivos.forEach(([nombre, texto]) => {
      const nom = enc.encode(nombre), dat = enc.encode(texto);
      const comun = [...num(20, 2), ...num(0x0800, 2), ...num(0, 2), ...num(0, 2), ...num(0x21, 2), ...num(crc32(dat), 4), ...num(dat.length, 4), ...num(dat.length, 4), ...num(nom.length, 2), ...num(0, 2)];
      const local = Uint8Array.from([...num(0x04034B50, 4), ...comun, ...nom]);
      indice.push(Uint8Array.from([...num(0x02014B50, 4), ...num(20, 2), ...comun, ...num(0, 2), ...num(0, 2), ...num(0, 2), ...num(0, 4), ...num(pos, 4), ...nom]));
      partes.push(local, dat); pos += local.length + dat.length;
    });
    const largo = indice.reduce((s, b) => s + b.length, 0);
    return new Blob([...partes, ...indice, Uint8Array.from([...num(0x06054B50, 4), ...num(0, 4), ...num(archivos.length, 2), ...num(archivos.length, 2), ...num(largo, 4), ...num(pos, 4), ...num(0, 2)])],
      { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  }

  function crear(hoja, cols, filas){
    const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', PKG = 'http://schemas.openxmlformats.org/package/2006/';
    const MAIN = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main', CT = 'application/vnd.openxmlformats-officedocument.spreadsheetml.';
    return zip([
      ['[Content_Types].xml', CAB + `<Types xmlns="${PKG}content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${CT}sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="${CT}worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="${CT}styles+xml"/></Types>`],
      ['_rels/.rels', CAB + `<Relationships xmlns="${PKG}relationships"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
      ['xl/workbook.xml', CAB + `<workbook xmlns="${MAIN}" xmlns:r="${REL}"><sheets><sheet name="${xml(hoja)}" sheetId="1" r:id="rId1"/></sheets></workbook>`],
      ['xl/_rels/workbook.xml.rels', CAB + `<Relationships xmlns="${PKG}relationships"><Relationship Id="rId1" Type="${REL}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${REL}/styles" Target="styles.xml"/></Relationships>`],
      ['xl/styles.xml', CAB + `<styleSheet xmlns="${MAIN}"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="3"><xf xfId="0"/><xf xfId="0" fontId="1" applyFont="1"/><xf xfId="0" numFmtId="14" applyNumberFormat="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`],
      ['xl/worksheets/sheet1.xml', hojaXml(cols, filas)],
    ]);
  }

  function descargar(nombre, hoja, cols, filas){
    const url = URL.createObjectURL(crear(hoja, cols, filas));
    const a = document.createElement('a');
    a.href = url; a.download = nombre; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }
  return { crear, descargar };
})();
