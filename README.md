# Inventario de arbolado

Aplicación web de campo para recoger y registrar datos de inventarios de arboricultura, sin backend ni base de datos. Incluye la medición de altura con clinómetro y permite consultar y exportar los registros para su uso posterior.

## Qué hace la aplicación

- Registra especies y nombres científicos, coordenadas GPS, tipo de arbolado, estado fitosanitario y edad ontogénica.
- Permite medir el diámetro de cada tronco a 1,30 m (DAP), incluidos árboles multitronco.
- Calcula la altura de los árboles mediante clinómetro o permite guardar una altura conocida.
- Muestra las mediciones y sus datos asociados en una parrilla editable.
- Exporta los registros a Excel para su revisión y uso posterior en herramientas SIG como QGIS; no existe integración directa con QGIS.
- Permite introducir datos de campo: identificación del árbol, fecha, observaciones, distancia, pendiente del terreno y altura del instrumento.
- Admite dos métodos de distancia: distancia horizontal o distancia medida sobre el terreno.
- Guarda mediciones localmente con `localStorage` para editar o revisar datos sin depender de un servidor.
- Captura opcionalmente las coordenadas GPS de cada árbol y las incluye en la exportación; permite elegir mapa estándar, satélite o topográfico y seleccionar la ubicación con un clic o ajustando el marcador.
- Está pensada para funcionar en escritorio, tablet y móvil.
- Incluye una firma discreta con enlace al perfil del desarrollador.
- Permite cambiar la interfaz entre español, inglés, catalán, euskera, gallego y valenciano; el idioma elegido se guarda localmente y también se aplica a la exportación Excel.

## Navegación entre secciones

La barra de navegación cambia entre `inventory`, `work-plan` y `emergency-info` sin recargar la página. El inventario agrupa el formulario y la tabla, ambos marcados con `data-workspace="inventory"`; las otras vistas son `#workPlanView` y `#emergencyInfoView`. Al iniciar se activa el inventario.

`activateWorkspace()` actualiza `hidden` en todos los contenedores, y mantiene una sola opción con `is-active` y `aria-current="page"`. La regla `[data-workspace][hidden]` también fuerza `display: none`, por lo que las vistas inactivas no ocupan espacio ni quedan disponibles a tecnologías de asistencia. Los botones nativos conservan la navegación por teclado y el foco visible; si el foco estuviera dentro de una sección que se oculta, pasa al botón de la sección seleccionada.

Los formularios y componentes se crean una sola vez y permanecen en el DOM al cambiar de sección: no se reinician los campos, coordenadas ni vistas previas. Se mantienen los borradores y el almacenamiento existentes; al volver a mostrar la vista de emergencia se recalcula el tamaño de sus mapas Leaflet. En pantallas de hasta 560 px, la navegación usa tres columnas compactas para mantener accesibles las opciones sin apilarlas a todo lo ancho. Las etiquetas siguen usando las claves `data-i18n` existentes. `npm test` comprueba la exclusividad de vistas, el estado accesible y la conservación de valores durante la navegación.

## Registrar una altura conocida

Además del cálculo con clinómetro, puedes seleccionar **Introducir altura conocida** y guardar directamente la altura del árbol en metros. Se aceptan punto o coma decimal; el valor debe ser finito y mayor que cero, sin un límite máximo arbitrario. El registro aparece en la misma tabla, identificado por su origen, y se puede editar como cualquier otra medición. En la exportación Excel se conserva la altura como valor numérico y las columnas de medición con clinómetro quedan vacías, ya que no se aplican a este tipo de registro. Los registros antiguos que no tengan un origen guardado siguen considerándose mediciones con clinómetro.

## Catálogo de especies MITECO

La aplicación incluye el catálogo de especies del [Ministerio para la Transición Ecológica y el Reto Demográfico (MITECO)](https://www.miteco.gob.es/es/biodiversidad/temas/inventarios-nacionales/mapa-forestal-espana/especies_arboreas.html) en [assets/species.json](./assets/species.json). El archivo contiene la lista oficial de especies con su código IFN, nombre científico y nombre común en español, y se usa como fuente única para el selector del formulario. La selección se conserva en cada medición con estos campos:

- `speciesIfnCode`: identificador estable del catálogo IFN.
- `speciesScientificName`: nombre científico original del catálogo.
- `speciesCommonName`: nombre común del catálogo, cuando existe.

El selector muestra la opción con formato `Quercus ilex — Encina` y, si no hay nombre común, solo el nombre científico. No se localiza ni se traduce el catálogo y el idioma activo solo cambia la interfaz, no la identidad de la especie.

Los registros antiguos siguen siendo compatibles porque el modelo acepta valores nulos para estas propiedades y la lectura desde `localStorage` rellena el estado sin romper mediciones ya guardadas.

## Plan de trabajo y ficha de emergencia

La navegación incluye dos formularios independientes:

- **Plan de trabajo y de emergencia**: permite registrar hasta cinco trabajadores y los datos del responsable, asociar el plan con un árbol del inventario y conservar una instantánea independiente de su identificador, especie y coordenadas. Incluye la evaluación de copa, base/fuste, raíces y entorno; anomalías, tareas, riesgos, material, reunión previa, validación final y nombres escritos en los campos de firma.
- **Información de emergencia**: genera un guion de llamada que sustituye automáticamente el nombre, la ubicación y la situación por los datos introducidos. También conserva la ubicación (provincia, localidad, coordenadas, dirección, pedanía y polígono), la descripción del acceso y un mapa ajustable. Se puede asociar una ficha a un plan o crearla de forma independiente.

Ambos formularios validan los datos obligatorios, permiten editar y eliminar registros y guardan automáticamente los borradores para que cambiar de sección o recargar la página no descarte lo escrito. Los planes, las fichas y sus borradores se conservan en claves `localStorage` separadas (`treeWorkPlans`, `treeEmergencySheets`, `treeWorkPlanDraft` y `treeEmergencySheetDraft`); no se envían a un servidor ni se sincronizan entre dispositivos. Los datos personales de contacto quedan en el almacenamiento local de ese navegador.

### Estructura de los datos guardados

`treeWorkPlans` y `treeEmergencySheets` contienen listas JSON de registros. Cada registro tiene `id`, `createdAt` y `updatedAt`; las fechas de auditoría y las fechas del plan se guardan en formato ISO. Las fechas visibles en listas y reportes se muestran con el formato regional del idioma activo. Los borradores son estados del formulario separados, no fichas publicadas.

Un plan contiene `title`, `date`, `tree`, `manager`, `workers`, `assessment`, `work`, `equipment`, `meeting`, `finalSafe` y `completionDate`. `tree` es una instantánea con `inventoryMeasurementId`, `treeId`, `genus`, `scientificName`, `commonName`, `latitude` y `longitude`; si se vincula un árbol, el selector toma su medición más reciente y guarda su ID junto a esos datos. `manager` y cada elemento de `workers` contienen `name`, `dni`, `familyPhone` y `signature` (nombre escrito). `assessment` agrupa `conditions` —copa, base/fuste y raíces/entorno, cada una con estado y observaciones—, `health`, `stability`, `anomalies` y observaciones generales. `work` guarda tareas, motivos para no usar plataforma, riesgos, objetivos y otros riesgos; `equipment` guarda las comprobaciones y los recursos disponibles; `meeting` guarda temas, disponibilidad de al menos tres personas y punto de reunión.

Una ficha de emergencia contiene `title`, `associatedWorkPlanId`, `associatedWorkPlanTitle`, `callerName`, `situation`, `province`, `locality`, `latitude`, `longitude`, `address`, `hamlet`, `polygon` y `accessPoint`. La asociación al plan es opcional; se conserva su ID y una etiqueta del árbol asociado. Las coordenadas guardadas se validan y normalizan como números, o quedan vacías cuando no se especifican. Las referencias a mediciones y planes son identificadores locales, no relaciones sincronizadas con un servidor.

Al guardar se muestra una vista previa completa. **Imprimir o guardar como PDF** abre el diálogo de impresión del navegador; selecciona **Guardar como PDF**. Los estilos de impresión fijan A4, márgenes y numeración de páginas y mantienen juntas las secciones cuando caben. La ficha de emergencia destaca el 112, las coordenadas y el mapa. El mapa reutiliza Leaflet, ya incluido en la aplicación, y los proveedores de teselas pueden recibir solicitudes de la zona mostrada, igual que en el mapa del inventario.

Las firmas se capturan como nombres escritos, no como firmas electrónicas verificadas. El PDF se puede imprimir para que el equipo añada las firmas manuscritas. Sin coordenadas válidas, la ficha de emergencia sigue siendo consultable, pero el mapa no puede marcar la ubicación. Los textos de estas funciones están en los archivos `locales/<idioma>.js`, junto al resto de las traducciones.

## Tipo de arbolado

El formulario permite seleccionar **Frondosa**, **Conífera** o **Palmera**. La selección se guarda en cada medición como `treeType` (`broadleaf`, `conifer` o `palm`); la opción inicial está vacía y se guarda como `""`, sin asignar una categoría. Los registros antiguos sin `treeType` siguen siendo compatibles y se muestran sin valor de tipo. La parrilla muestra la categoría en su propia columna y Excel la incluye en una columna localizada; los valores vacíos o ausentes quedan en blanco en ambas vistas.

## Edad ontogénica

El formulario permite seleccionar **Joven**, **Adulto**, **Maduro** o **Senescente**. No hay un valor preseleccionado: la edad es opcional y se guarda como `ontogeneticAge` (`young`, `adult`, `mature` o `senescent`), o como `null` si se deja vacía. La parrilla muestra una celda vacía cuando no hay una categoría; la exportación Excel incluye la columna «Edad ontogénica» (localizada según el idioma activo) y deja la celda vacía si no se seleccionó ninguna. Los registros anteriores sin esta propiedad siguen siendo compatibles.

## Estado fitosanitario

El formulario permite asignar de forma opcional uno de estos estados a cada árbol: **Bueno**, **Aceptable**, **Deficiente** o **Crítico**. La opción inicial es **Sin evaluar** y se guarda como `null`; no asigna automáticamente un estado. El estado se conserva en `phytosanitaryStatus`, se muestra en su propia columna de la parrilla y se incluye en la exportación Excel. Los registros anteriores sin este campo, así como los valores vacíos o nulos, se muestran como «Sin evaluar» y se exportan con la celda vacía.

## DAP y árboles multitronco

El formulario permite añadir un campo por cada tronco para registrar su diámetro a **1,30 m sobre el nivel del suelo** (diámetro a la altura del pecho, DAP), en centímetros. Los diámetros deben ser numéricos y mayores que cero; se pueden añadir o quitar tantos troncos como se necesiten. Los campos vacíos se ignoran y no se convierten en ceros. Un registro sin diámetros representa un árbol aún no medido; uno con un valor representa un tronco y uno con varios valores, un árbol multitronco.

Los valores se guardan como números en `trunkDiameters` y sus identificadores estables se guardan en la posición correspondiente de `trunkIds`, por ejemplo `[28.5, 19.25]` y `["trunk-a", "trunk-b"]`. No se suman ni se calcula un diámetro equivalente. La parrilla muestra cada valor con el número de tronco y la unidad; si no hay datos, muestra `—`. Los registros antiguos sin `trunkDiameters` siguen siendo válidos y se muestran como no medidos. Se aceptan decimales con punto o coma; la coma se convierte a punto al guardar. Los inputs admiten solo dígitos y un separador decimal, y el guardado exige un valor finito mayor que cero. Los campos vacíos se omiten, no se convierten en cero.

## Datos de la parrilla de inventario

La parrilla muestra el ID descriptivo del árbol, datos de especie (excepto el código IFN), tipo, fecha, notas, estado fitosanitario, edad, altura, coordenadas y diámetros. Los grupos de cada plan asociado muestran los datos del árbol, su evaluación, responsable, trabajadores, tareas, riesgos, material, reunión y validación. Los grupos se asocian por ID de medición; los planes sin vínculo válido se muestran en filas adicionales y no se asocian por nombre. Los IDs técnicos del registro, el plan, el vínculo y los troncos no se muestran; permanecen en el modelo.

La parrilla excluye también el origen de la altura (`measurementType`) y los campos `method`, `distance`, `clinometerPercent`, `terrainSlopePercent`, `observerHeight`, `speciesIfnCode`, `horizontalDistance`, `clinometerAngle`, `terrainAngle` y `terrainElevationDifference`, además de los IDs técnicos salvo el ID descriptivo `treeId`. La exclusión afecta solo a la visualización: todos esos valores siguen en el modelo y en Excel.

La fórmula de cálculo tampoco se muestra en la parrilla; permanece en la exportación Excel.

El archivo Excel contiene una sola hoja, `Mediciones`, para mantener una tabla de atributos importable en SIG/QGIS. Conserva una fila por medición de inventario y añade grupos de columnas `Evaluación 1`, `Evaluación 2`, etc. para las evaluaciones asociadas a esa medición. Los planes sin un ID de medición válido se conservan en filas adicionales de la misma hoja, con las columnas de inventario vacías. La hoja incluye columnas dinámicas para cada tronco hasta la cantidad máxima presente en los registros exportados; cada columna contiene el diámetro numérico de esa posición y las posiciones ausentes quedan vacías. Los encabezados de atributos y troncos se localizan según el idioma activo. Los IDs estables continúan asociados a los diámetros en `trunkIds` y `trunkDiameters` en los datos almacenados. La tabla oculta las líneas de cuadrícula, usa el estilo **Table Style Light 11 (Olive Green)**, filtros y ajuste de texto. Las columnas se dimensionan según el encabezado y el contenido; los nombres localizados vacíos o repetidos se normalizan sin descartar datos.

## Idiomas

La aplicación detecta el idioma del navegador al iniciarse y permite elegir español, inglés, catalán, euskera, gallego o valenciano desde el selector de la cabecera. La preferencia se guarda en el navegador. La guía para mantener las traducciones está en [docs/INTERNATIONALIZATION.md](./docs/INTERNATIONALIZATION.md).

## Cómo instalarla

No requiere instalación de dependencias para usar la aplicación en un navegador.

1. Descarga o clona este repositorio.
2. Abre la carpeta del proyecto en un editor.
3. Ejecuta la aplicación desde un servidor local o directamente con GitHub Pages.

## Cómo ejecutarla localmente

Puedes abrir `index.html` directamente en el navegador, o bien arrancar un servidor estático local:

```bash
cd tree-height-calculator
python -m http.server 8000
```

Después visita:

```text
http://localhost:8000
```

`localhost` es un contexto seguro reconocido por los navegadores y permite probar la geolocalización. Para probar desde un móvil, utiliza un sitio de pruebas independiente servido mediante HTTPS; no cambies la publicación de GitHub Pages de producción.

## Localización GPS

Al abrir la aplicación, se solicita una captura puntual de GPS para centrar el mapa en tu ubicación; el navegador puede pedir permiso. No se mantiene el GPS activo. Si la captura automática falla, puedes reintentarlo con «Obtener ubicación GPS». El mapa interactivo permite colocar el punto con un clic y ajustarlo arrastrando el marcador. También puedes introducir o corregir manualmente la latitud y la longitud en grados decimales, con punto o coma decimal; el mapa se centra en el punto al confirmar los campos. Si modificas las coordenadas o guardas antes de que termine la captura inicial, la posición automática tardía no sobrescribirá tu selección.

Las coordenadas son opcionales: denegar el permiso, no disponer de señal o usar un navegador sin geolocalización no impide calcular ni guardar una medición. Si se introduce una coordenada, ambas son obligatorias. La latitud debe estar entre -90 y 90 y la longitud entre -180 y 180; `0, 0` es una posición válida. Los registros anteriores, que no incluyen estos campos, siguen siendo compatibles y se exportan con las celdas de ubicación vacías.

La posición representa la ubicación estimada por el dispositivo al capturarla, no una garantía de que sea exactamente la base del árbol. La precisión depende del equipo y de las condiciones de recepción y puede empeorar bajo la cubierta forestal. La aplicación requiere un contexto seguro (HTTPS o `localhost`) y el permiso del usuario. El mapa permite elegir entre cartografía estándar de OpenStreetMap, imágenes satelitales de Esri y mapa topográfico de OpenTopoMap. Leaflet muestra la atribución correspondiente a la capa seleccionada. Estos proveedores reciben solicitudes para las áreas visibles del mapa y pueden inferir aproximadamente la zona consultada. Las coordenadas no se envían como datos de la medición; la carga de teselas puede revelar la zona mostrada. Se necesita conexión a Internet para ver el mapa.

### Comprobación de permisos

En Chrome, abre los controles de información del sitio junto a la dirección y permite la ubicación para el sitio de pruebas. Si ya se denegó, cambia ese permiso y vuelve a cargar la página. La aplicación solicita la ubicación una vez al abrirse y permite repetir la captura con el botón GPS; nunca usa seguimiento continuo. Si se deniega o no hay señal, el mapa y la entrada manual siguen disponibles.

### Prueba segura en móvil

La geolocalización necesita HTTPS en el móvil. Para evitar publicar una rama experimental sobre el sitio de producción, despliega la rama en un sitio GitHub Pages de pruebas separado (por ejemplo, en un repositorio de staging con su propio dominio) o en otro alojamiento HTTPS de pruebas. Este repositorio no configura un despliegue de previsualización: su workflow actual publica desde `main`. No cambies esa configuración ni apuntes Pages a `feature/coordinates-import`. Al terminar la validación, integra los cambios mediante una pull request a `main`; el despliegue de producción seguirá el flujo existente.

## Cómo desplegarla en GitHub Pages

1. Haz push del proyecto a un repositorio de GitHub.
2. En GitHub, entra a `Settings` → `Pages`.
3. Selecciona la rama `main` y la carpeta raíz. Si prefieres un flujo más explícito, puedes usar GitHub Actions con el fichero `.github/workflows/deploy-pages.yml` incluido.
4. Guarda la configuración y espera a que GitHub publique la URL.
5. La aplicación usa rutas relativas para las hojas de estilo y los scripts, por lo que es compatible con GitHub Pages.

### Vista previa al compartir

La página pública de este repositorio-proyecto es `https://agomezmartin.github.io/tree-height-calculator/`. Las URL canónica y de la imagen social se mantienen estables para GitHub Pages. El workflow publica la raíz del repositorio sin compilación, por lo que [assets/social-preview.png](./assets/social-preview.png) se incluye directamente en el artefacto. El SVG fuente editable está en [assets/social-preview.svg](./assets/social-preview.svg); ambos archivos tienen una composición de 1200 × 630 píxeles y no incluyen texto dependiente del idioma.

Los textos SEO se traducen en `locales/<idioma>.js` mediante las claves `app.title`, `app.description`, `seo.socialImageAlt` y `seo.ogLocale`; la descripción resume el inventario, los planes de trabajo y las fichas de emergencia con mapas e informes PDF. No escribas valores traducibles en el HTML salvo los fallbacks españoles del `<head>`. El selector de idioma actualiza el título, la descripción, Open Graph, Twitter Cards y `html lang`. Ejecuta `npm test` para comprobar las traducciones, las URL y la imagen. No hay un paso de compilación de producción separado.

La aplicación tiene una única ruta pública: el idioma se detecta en el navegador o se recupera del almacenamiento local, no de la URL. Por eso conserva una única URL canonical y no publica etiquetas `hreflang` ni locales alternativos: no existen páginas lingüísticas independientes a las que puedan apuntar. El HTML proporciona metadatos completos en español desde el inicio; si JavaScript se ejecuta, el sistema de internacionalización los actualiza al idioma activo. Si JavaScript no se ejecuta, siguen disponibles los metadatos base en español. Esto no equivale al prerenderizado: los rastreadores que no ejecutan JavaScript solo reciben la versión base, no las seis versiones lingüísticas.

Después de publicar, comprueba la URL en [Facebook Sharing Debugger](https://developers.facebook.com/tools/debug/) o [LinkedIn Post Inspector](https://www.linkedin.com/post-inspector/); en otros servicios, vuelve a compartir la URL pública tras verificar que la imagen HTTPS ya se puede abrir. WhatsApp, Telegram y otras plataformas pueden conservar las tarjetas en caché, así que el cambio puede tardar o requerir volver a solicitar la inspección. Las pruebas locales no confirman cómo cada plataforma presenta la tarjeta en producción.

## Qué significa la lectura porcentual del clinómetro

Un clinómetro puede dar lecturas en porcentaje porque se está midiendo la tangente del ángulo de elevación:

`tan(θ) = P / 100`

Por tanto:

`θ = atan(P / 100)`

Ejemplo: una lectura de `50 %` significa que la tangente del ángulo es 0,50, es decir, `θ ≈ 26,565°`.

## Diferencia entre distancia horizontal y distancia sobre el terreno

### Distancia horizontal

La distancia introducida coincide con la proyección del segmento sobre la horizontal:

`D_h = D`

### Distancia sobre el terreno

Cuando se mide siguiendo la pendiente del suelo:

`θ_t = atan(P_t / 100)`

`D_h = D_t × cos(θ_t)`

Esta corrección es necesaria para que el cálculo geométrico no sobreestime la distancia real proyectada.

## Fórmulas utilizadas

### 1. Distancia horizontal

`D_h = D` para distancia horizontal.

`D_h = D_t × cos(atan(P_t / 100))` para distancia sobre terreno.

### 2. Desnivel del terreno

`Δh_base = D_h × (P_t / 100)`

- `P_t > 0`: la base del árbol está por encima del observador.
- `P_t < 0`: la base del árbol está por debajo del observador.

### 3. Diferencia vertical hasta la copa

`Δh_copa = D_h × tan(atan(P_c / 100)) = D_h × (P_c / 100)`

### 4. Altura total del árbol

`H = h_ojo + Δh_copa - Δh_base`

donde `h_ojo` es la altura del instrumento o de los ojos del observador sobre el suelo.

## Convenciones de signos

- La pendiente del terreno es positiva cuando la base del árbol está por encima del observador.
- La pendiente del terreno es negativa cuando la base del árbol está por debajo del observador.
- La lectura del clinómetro es positiva cuando la copa está por encima del nivel del ojo del observador.
- La lectura del clinómetro es negativa cuando la copa está por debajo del nivel del ojo.

## Ejemplos de cálculo

### Caso 1: terreno plano

- Distancia horizontal: `20 m`
- Clinómetro: `80 %`
- Pendiente: `0 %`
- Altura del instrumento: `1,70 m`

`H = 1,70 + 20 × 0,80 = 17,70 m`

### Caso 2: terreno ascendente

- Distancia horizontal: `20 m`
- Clinómetro: `80 %`
- Pendiente: `10 %`
- Altura del instrumento: `1,70 m`

`Δh_base = 20 × 0,10 = 2 m`

`H = 1,70 + 16 - 2 = 15,70 m`

## Exportación Excel

La aplicación genera un archivo `.xlsx` con todas las columnas útiles para auditar la medición:

- ID del árbol
- Tipo de arbolado
- Estado fitosanitario
- Origen de la altura (clinómetro o altura conocida)
- Fecha
- Observaciones
- Método de medición
- Distancia introducida
- Distancia horizontal calculada
- Clinómetro (%)
- Ángulo del clinómetro en grados
- Pendiente del terreno (%)
- Ángulo del terreno en grados
- Desnivel calculado
- Altura del instrumento
- Altura estimada
- Fórmula / método utilizado

La exportación usa ExcelJS en el navegador mediante CDN y no requiere backend. El libro contiene una única hoja `Mediciones`; ExcelJS crea una tabla estructurada filtrable, no solo colores aplicados a celdas.

También se incluye el borrador activo del formulario de Plan de trabajo, ya que el formulario guarda los cambios en el almacenamiento de borradores antes de que se confirme el plan. Si ese borrador corresponde a un plan guardado que se está editando, sus valores actuales sustituyen a los guardados solo para la exportación, sin duplicar la evaluación ni modificar el registro persistido.

`Mediciones` conserva una fila por medición de árbol y sus columnas existentes, incluida la columna localizada `Tipo de arbolado`. Los diámetros se añaden como números en columnas independientes para cada tronco; sus encabezados se localizan según el idioma activo. Estas columnas aparecen antes de las coordenadas y se generan hasta la posición de tronco máxima presente en el conjunto exportado; no se crean columnas innecesarias. Los campos ausentes quedan vacíos, sin convertirse en cero. El nombre de la hoja permanece fijo como `Mediciones`.

La evaluación y el resto del plan se incorporan en grupos dinámicos dentro de `Mediciones`, bajo encabezados localizados `Evaluación 1`, `Evaluación 2`, etc. Cada grupo conserva sus IDs, datos del árbol, evaluación, responsable, trabajadores, trabajo, riesgos, material, reunión, validación y marcas de tiempo. Las listas se guardan como JSON cuando se necesita preservar orden y valores de origen; las anomalías se mantienen además en columnas booleanas. También se escribe un campo JSON con el objeto completo original de cada medición y plan, para conservar cualquier propiedad adicional o futura sin pérdida ni alteración. Hay un grupo por plan asociado y los planes sin vínculo válido se conservan en filas adicionales. La aplicación enlaza por `inventoryMeasurementId`, nunca por el nombre del árbol.

Las fichas independientes de «Información de emergencia» no se incluyen en esta hoja de inventario: no son registros de árbol ni forman parte del plan de trabajo. Se mantienen en su almacenamiento separado.

La tabla de registros muestra las columnas `Latitud` y `Longitud` en grados decimales antes de exportar. La hoja Excel también incluye ambas columnas numéricas y conserva la precisión almacenada; si un registro no tiene ubicación, la tabla muestra `—` y las celdas quedan vacías. Las demás columnas y los registros antiguos se mantienen.

## Limitaciones del método

- El método asume una medición razonablemente aproximada y una visión clara de la copa.
- Si el árbol está muy inclinado o si se observa desde un ángulo muy extremo, el cálculo puede volverse menos fiable.
- Las lecturas del clinómetro deben ser correctas y el usuario debe mantenerse en un punto fijo para evitar errores.

## Precisión esperada

La aplicación mantiene precisión interna y muestra resultados con dos decimales en metros. Las mediciones se redondean únicamente para su presentación, no para los cálculos internos.

## Estructura del proyecto

```text
tree-height-calculator/
├── index.html
├── README.md
├── docs/
│   ├── ANALISIS.md
│   └── METODOLOGIA.md
├── css/
│   └── styles.css
├── js/
│   ├── app.js
│   ├── emergency-info.js
│   ├── operation-storage.js
│   ├── operation-ui.js
│   ├── work-plan.js
│   ├── calculator.js
│   ├── coordinates.js
│   ├── storage.js
│   └── excel.js
├── locales/
│   ├── es.js
│   ├── en.js
│   ├── ca.js
│   ├── eu.js
│   ├── gl.js
│   └── ca-val.js
├── tests/
│   ├── calculator.test.js
│   ├── coordinates.test.js
│   ├── operations.test.js
│   ├── storage.test.js
│   └── excel.test.js
├── .github/
│   └── workflows/
│       └── deploy-pages.yml
├── package.json
└── LICENSE
```

## Cómo ejecutar los tests

```bash
npm test
```

Los tests usan `node:test` y mocks de la API GPS y almacenamiento; las pruebas de exportación escriben y vuelven a abrir archivos `.xlsx` con ExcelJS. Verifican los campos excluidos de la parrilla, la ocultación de IDs internos, la conservación de acciones sobre registros y la igualdad de los payloads JSON exportados con los objetos originales de varios árboles y planes. También cubren evaluaciones, diámetros dinámicos, formato filtrable, coordenadas, captura GPS y localización. `npm test` ejecuta la suite completa; no verifica la precisión real del GPS de un dispositivo.

## Consideraciones de accesibilidad y responsive

- Los campos tienen etiquetas y puntos de clic suficientemente grandes.
- El diseño se adapta a móvil, tablet y escritorio.
- Los resultados tienen contraste suficiente y se leen claramente.
- El formulario y la tabla mantienen un flujo simple para uso en campo.

## License

El código y la documentación originales de este proyecto se distribuyen bajo la licencia [MIT](./LICENSE). Esta licencia no sustituye ni amplía los derechos sobre recursos de terceros: el catálogo de especies MITECO, las bibliotecas externas y los datos o imágenes de los proveedores cartográficos conservan sus propios avisos y condiciones. Revisa especialmente las condiciones de uso y redistribución del catálogo y de los servicios de mapas.
