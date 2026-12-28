# Especificación matemática y arquitectura previa

## 1. Interpretación del clinómetro

El clinómetro no entrega grados directos, sino un porcentaje relativo a la tangente del ángulo:

- Si la lectura del clinómetro es `p %`, entonces `tan(θ) = p / 100`.
- Por tanto, `θ = atan(p / 100)`.
- La lectura se interpreta como una pendiente vertical sobre una distancia horizontal.

Esto es esencial: un valor de `50 %` no representa `50°`, sino que equivale a `atan(0,5) ≈ 26,565°`.

## 2. Convención de signos

Se adoptan estas convenciones:

- Distancia horizontal: siempre positiva.
- Pendiente del terreno en %:
  - positiva: la base del árbol está por encima del observador.
  - negativa: la base del árbol está por debajo del observador.
- Lectura del clinómetro:
  - positiva: la copa está por encima del plano horizontal del observador.
  - negativa: la copa está por debajo del plano horizontal del observador.

Si el terreno es plano, la diferencia de elevación de la base es 0.

## 3. Distancia horizontal frente a distancia sobre el terreno

### Método A: distancia horizontal

La distancia introducida por el usuario coincide con la proyección horizontal:

`D_h = D`.

### Método B: distancia sobre el terreno

La distancia medida sigue la pendiente del terreno:

`D_t = distancia medida sobre el terreno`

`θ_t = atan(P_t / 100)`

`D_h = D_t × cos(θ_t)`

Esto es correcto porque la componente horizontal de la distancia inclinada es `cos(θ_t)`.

## 4. Desnivel del terreno

La diferencia de elevación de la base del árbol respecto al punto de observación es:

`Δh_base = D_h × (P_t / 100)`

El signo se conserva según la convención anterior:

- `P_t > 0`: base más alta → `Δh_base > 0`
- `P_t < 0`: base más baja → `Δh_base < 0`

## 5. Altura relativa hasta la copa

Si el clinómetro mide la copa con un porcentaje `P_c`:

`θ_c = atan(P_c / 100)`

`Δh_copa = D_h × tan(θ_c) = D_h × (P_c / 100)`

Esta es la diferencia vertical entre el plano horizontal del observador y la copa.

## 6. Altura total del árbol

El árbol se mide desde la base del suelo hasta la copa. La altura del instrumento representa la altura del ojo del observador sobre el terreno en el punto de observación. Por tanto:

`H = h_ojo + Δh_copa - Δh_base`

donde:

- `h_ojo`: altura del instrumento / ojos del usuario.
- `Δh_copa`: diferencia vertical entre la línea de visión horizontal y la copa.
- `Δh_base`: diferencia vertical entre la base del árbol y el punto de observación.

Si la base está por encima del observador, `Δh_base > 0`, y la altura total es menor que `h_ojo + Δh_copa`.
Si la base está por debajo, `Δh_base < 0`, y la altura total aumenta.

## 7. Casos de validación

Se validan los siguiente escenarios:

- Suelo plano (`P_t = 0`): `Δh_base = 0`
- Suelo ascendente (`P_t > 0`): la base está más alta
- Suelo descendente (`P_t < 0`): la base está más baja
- Clinómetro positivo: la copa está por encima del observador
- Clinómetro negativo: la copa está por debajo del observador
- Distancia sobre terreno: se reduce primero a horizontal con `cos` antes del cálculo de altura

## 8. Decisiones de diseño y arquitectura

### Estructura propuesta

```text
calcula-arboles/
├── index.html
├── README.md
├── docs/
│   └── METODOLOGIA.md
├── css/
│   └── styles.css
├── js/
│   ├── app.js
│   ├── calculator.js
│   ├── storage.js
│   └── excel.js
├── tests/
│   └── calculator.test.js
├── .github/
│   └── workflows/
│       └── deploy-pages.yml
├── package.json
└── LICENSE
```

### Lógica separada

La lógica matemática debe estar en un módulo independiente, puro y comprobable:

- `convertPercentToRadians()`
- `calculateHorizontalDistance()`
- `calculateTerrainElevationDifference()`
- `calculateCrownElevation()`
- `calculateTreeHeight()`
- `validateMeasurement()`

### Almacenamiento

- Se usará `localStorage` para conservar mediciones en el navegador durante la sesión y permitir edición.
- El dato se exportará a Excel desde la colección en memoria y no dependerá de backend.
- Cada medición puede guardar la especie asociada usando el código IFN del catálogo MITECO, junto con el nombre científico y el nombre común. Si el registro es antiguo o no tiene especie, estos campos quedan nulos y la visualización sigue funcionando sin migración destructiva.
- Cada medición puede guardar `phytosanitaryStatus` con uno de los valores `good`, `acceptable`, `deficient` o `critical`. El campo es opcional; los registros antiguos sin este dato permanecen sin evaluar, se muestran como "Sin evaluar" y se exportan con una celda vacía.
- Cada medición puede guardar `treeType` con uno de los valores `broadleaf`, `conifer` o `palm`. La opción inicial vacía se guarda como `""`; los registros antiguos sin esta propiedad siguen siendo compatibles y no reciben una categoría automática.
- Cada medición puede guardar `ontogeneticAge` como `young`, `adult`, `mature` o `senescent`, que se presentan como Joven, Adulto, Maduro o Senescente según el idioma. El campo no tiene valor inicial y se guarda como `null` si se deja vacío; la propiedad ausente en registros anteriores se mantiene compatible.
- Cada medición puede guardar `trunkDiameters` como una lista ordenada de diámetros DAP numéricos, en centímetros, y `trunkIds` como una lista paralela con el ID persistente de cada tronco. Una lista vacía o una propiedad ausente significa que no se ha medido; el orden conserva la relación con el número mostrado en el formulario.

### Catálogo de especies y selector

El catálogo de referencia se almacena en [assets/species.json](../assets/species.json) y se importa como dato independiente de la lógica de interfaz. El formulario expone un selector con opción vacía de "Selecciona una especie" y el texto `Nombre científico — Nombre común` para cada entrada, manteniendo la identidad del catálogo por su código IFN.

### Estado fitosanitario

El formulario dispone de un desplegable opcional con los estados Bueno, Aceptable, Deficiente y Crítico, además de la opción inicial "Sin evaluar". Esta última se almacena como `null`, se presenta como "Sin evaluar" en la parrilla y se exporta como celda vacía. Los registros anteriores sin propiedad `phytosanitaryStatus` se siguen leyendo sin migración.

### Tipo de arbolado

El formulario incorpora, después del identificador del árbol, un desplegable para seleccionar Frondosa, Conífera o Palmera. El modelo guarda `treeType` como `broadleaf`, `conifer` o `palm`; la opción inicial vacía permanece como `""`. Las etiquetas se traducen en la interfaz y la exportación, mientras que los valores guardados no dependen del idioma. La parrilla muestra el tipo en una columna propia; un valor ausente o vacío se muestra vacío y se exporta como celda vacía.

### Edad ontogénica

El formulario contiene un desplegable opcional con las opciones Joven, Adulto, Maduro y Senescente, en ese orden, y sin selección inicial. El modelo guarda los valores estables `young`, `adult`, `mature` y `senescent`; dejar el selector vacío guarda `null`. Los registros antiguos sin `ontogeneticAge` no requieren migración. La parrilla y el Excel dejan vacía la celda correspondiente cuando el valor está ausente o vacío. Las etiquetas se traducen en los seis idiomas de la interfaz.

### DAP y árboles multitronco

El formulario admite un diámetro positivo por tronco, medido a 1,30 m sobre el nivel del suelo y expresado en centímetros. Se pueden añadir y quitar campos sin un máximo artificial. Los campos vacíos no representan troncos ni diámetros de cero; si todos están vacíos, se almacena `trunkDiameters: []`. Los valores se conservan como números ordenados por tronco, sin sumarlos ni calcular un diámetro equivalente. La parrilla numera cada diámetro y muestra `—` cuando no existen datos. La ausencia de la propiedad en registros antiguos también se trata como no medido.

### Parrilla de inventario

La tabla de inventario muestra el ID descriptivo del árbol, datos de especie (excepto el código IFN), tipo, fecha, notas, estado fitosanitario, edad, altura, coordenadas y diámetros. Los grupos de cada plan asociado contienen los datos del árbol, la evaluación, responsable, trabajadores, trabajo, riesgos, material, reunión y validación. Se agrupan por `inventoryMeasurementId`; los planes sin vínculo válido se muestran en filas adicionales. No se muestran los IDs técnicos del registro, plan, vínculo o tronco, pero se mantienen internamente y en Excel.

La parrilla excluye el origen de altura (`measurementType`), `method`, `distance`, `clinometerPercent`, `terrainSlopePercent`, `observerHeight`, `speciesIfnCode`, `horizontalDistance`, `clinometerAngle`, `terrainAngle` y `terrainElevationDifference`, además de los IDs técnicos salvo `treeId`, el identificador descriptivo del árbol. Estos campos permanecen en el modelo y en el Excel.

`methodDescription` no se muestra en la parrilla, pero se conserva en la columna de fórmula del Excel y en el payload JSON del registro.

### Exportación Excel

ExcelJS 4.4.0, cargado mediante CDN en el navegador, genera un archivo `.xlsx` con una única hoja `Mediciones` para importarla como tabla en QGIS. Conserva las columnas de inventario y exporta los once campos que se omiten en la parrilla, además de los identificadores técnicos. Se mantienen columnas de diámetro dinámicas para cada posición de tronco presente, antes de latitud y longitud; sus encabezados se traducen con el idioma activo. Los diámetros se exportan como valores numéricos; los que faltan quedan vacíos, no como cero.

Cada plan asociado se exporta como un grupo dinámico localizado (`Evaluación 1`, `Evaluación 2`, etc.) en la misma fila de medición. El grupo incluye IDs y árbol asociado, `plan.assessment`, responsable, trabajadores, `plan.work`, chequeos y recursos de equipo, reunión, validación final y marcas de tiempo. Las listas se serializan en JSON para conservar sus valores y orden, y las anomalías se mantienen además como columnas booleanas. Se añade una columna JSON con cada objeto íntegro de medición y plan; la prueba vuelve a abrir el `.xlsx` y compara los JSON parseados con los objetos originales, incluidos campos opcionales, identificadores y valores `null`. Esto también conserva propiedades adicionales que el aplanado no conozca.

El modelo guarda una instantánea `plan.tree` junto con el resto del plan. La exportación asocia registros exclusivamente por `inventoryMeasurementId`, nunca por nombre. Si una medición tiene varios planes, conserva una sola fila de inventario y crea un grupo independiente por plan; un plan sin vínculo válido se conserva en una fila con los campos de inventario vacíos. Las fichas independientes de información de emergencia se mantienen fuera del libro de inventario y de su parrilla.

#### Causa raíz de la omisión de campos

La parrilla y Excel mantenían mapeos manuales independientes: la parrilla incluía campos técnicos y varios IDs, y omitía otros campos de los planes; Excel aplanaba mediciones y `plan.assessment`, pero no las secciones de responsable, trabajadores, trabajo, material, reunión o validación. Por tanto, la descarga funcionaba aunque la proyección no representase todos los objetos almacenados. No se detectó una pérdida en `localStorage` ni en la recuperación del borrador; `loadWorkPlansForExport` ya combina el borrador activo con los planes guardados.

La corrección separa los criterios de presentación: la parrilla mantiene las propiedades e IDs en el modelo, pero no crea celdas para los diez campos técnicos, el origen de altura ni los identificadores internos; Excel conserva sus columnas detalladas y añade una serialización íntegra de cada medición y plan. La relación se mantiene por el ID interno de la medición.

#### Causa raíz de la omisión de evaluaciones

El formulario captura y serializa los campos de evaluación en `treeWorkPlanDraft` en cada evento `input` o `change`, pero el manejador de exportación solo leía la colección persistida `treeWorkPlans`. Por tanto, un borrador activo (incluidos cambios aún no confirmados en un plan existente) no llegaba a `js/excel.js`, aunque sus valores siguieran visibles y almacenados localmente. La corrección centraliza la recuperación en `loadWorkPlansForExport`: combina los planes persistidos con el borrador actual; si comparten ID, usa la versión del borrador sin duplicar ni sobrescribir el almacenamiento principal. Los borradores nuevos se incluyen además de los registros guardados.

La auditoría verificó que los selectores de `readForm` coinciden con los nombres generados por `buildForm` y que las propiedades `tree`, `assessment.conditions`, `assessment.health`, `assessment.stability`, `assessment.anomalies` y `assessment.observations` se recuperan con las mismas claves que consume `js/excel.js`. Se añadió una prueba de integración que crea datos mediante el formulario real, recupera el borrador, exporta y vuelve a abrir el `.xlsx` para comprobar los encabezados y valores de sus celdas.

La hoja oculta las líneas de cuadrícula. Se añade una tabla estructurada nativa llamada `TablaMedicionesArbolado`, con encabezado, filtros en cada columna y el estilo `TableStyleLight11` (Olive Green, Table Style Light 11). Los nombres de encabezado vacíos se sustituyen por `Columna N` y los duplicados reciben un sufijo numérico para cumplir el requisito de unicidad sin perder el contenido de ninguna columna. Todas las celdas de la tabla activan `wrapText`. El ancho se calcula para mostrar el encabezado en una línea con dos caracteres de margen y un mínimo de 12 caracteres; los datos pueden ampliar la columna hasta 60 caracteres, mientras que los encabezados más largos prevalecen sobre ese máximo para no cortarse.

Los valores de `trunkDiameters` se corresponden por posición con los IDs persistentes en `trunkIds`. La posición en Excel determina qué columna `Tronco N` ocupa un diámetro, pero no reemplaza el ID del tronco en el modelo. Los registros antiguos sin datos de tronco se exportan sin error ni columnas con mediciones inventadas.

La columna de fórmula conserva `methodDescription` cuando el registro la incluye; para datos antiguos sin esa propiedad, se deriva una etiqueta localizada del método conocido. Las pruebas comprueban que el texto almacenado llega intacto a la celda del `.xlsx`.

Las coordenadas se exportan en grados decimales sin redondeo adicional. La Geolocation API del navegador proporciona coordenadas geográficas WGS 84, pero el modelo no almacena CRS y la aplicación no puede garantizar el datum de coordenadas introducidas manualmente.

### Testing

Las pruebas se ejecutan con `npm test` (`node --test`) y cubren la validación de diámetros, edición y visualización del formulario, los once campos ocultos y la ocultación de IDs técnicos en la parrilla, persistencia, hojas de exportación y columnas dinámicas. El test integral genera y vuelve a abrir el `.xlsx` con ExcelJS, compara los payloads JSON con los objetos originales de varios árboles y verifica que los campos técnicos, los IDs, las evaluaciones y los datos completos del plan permanecen intactos.

## 9. Ambigüedades resueltas

La única ambigüedad relevante es si el porcentaje del clinómetro debe interpretarse como tangente o como grado absoluto. La especificación exige que se interprete como tangente y por tanto se convierta a ángulo con `atan`; esa decisión se aplica en toda la implementación y en la documentación.

La convención del desnivel también se define explícitamente: signo positivo = base más alta; signo negativo = base más baja.
