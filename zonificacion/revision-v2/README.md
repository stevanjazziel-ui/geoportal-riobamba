# Riobamba: revisión geotécnica preliminar v2 · 17 diciembre 2026

**Actualización dinámica posterior:** véase [../dinamica/README.md](../dinamica/README.md). La zonificación y las comparaciones PGA de este expediente se conservan; las descripciones de forma temporal única documentan la fase anterior a esa adaptación espectral.

Resultado basado en información secundaria. **No constituye microzonificación oficial, clasificación geotécnica medida ni aprobación científica.** Todas las asignaciones Vs30 son estimaciones; no se ha hecho interpolación, suavizado geométrico ni entrenamiento. El usuario realizará la revisión del visor: no se abrió el navegador, no se controló la laptop ni se ejecutaron pruebas o `project-verify`.

## Productos y comparación territorial

- [Mapa de zonificación](mapa-zonificacion.pdf), también PNG y SVG.
- [Mapa de incertidumbre](mapa-incertidumbre.pdf), también PNG y SVG.
- [GeoPackage con fuentes, comparación y contexto](revision-geotecnica.gpkg).
- [Atributos](atributos.csv), [resumen de superficies](resumen.json), [cambios de simulación](comparacion-simulacion-v1-v2.json).
- Respaldo íntegro anterior: `../../zonificacion-version1-respaldo/`, incluidas las entradas y resultados anteriores de la integración sísmica en `integracion-v1/`.

Se empleó el objeto **OBJECTID 10**, `FIRST_clas=URBANO`, `FIRST_parr=Riobamba`, del archivo municipal reutilizado `D:/codex/_tmp_limites_urb_rur/LIMITES_URBANOS_RURALES/LIMITES_URBANO_RURAL_PUGS2025.shp`, EPSG:32717. Superficie geométrica: **30,945470 km²**. La copia PUGS2025 es la disponible en proyectos anteriores; no se certifica nuevamente su vigencia jurídica ni una actualización posterior. El portal municipal publica el Anexo 1 del límite urbano.

La división de cinco parroquias de `D:/codex/_tmp_division_urbana_rba/DIVISION_URBANA_RBA/DIVISION_URBANA_PUGS2025.shp` no sustituye el límite explícito: presenta pequeñas discrepancias geométricas y áreas atributivas. Se conserva el contorno de la capa de límites, sin reconstruirlo desde aquellas superficies.

| Perfil estimado | V1 sobre el mismo límite (km²) | V2 (km²) | V2 (%) |
|---|---:|---:|---:|
| C | 0,012632 | 0,012632 | 0,0408 |
| D | 16,363898 | 27,127928 | 87,6636 |
| E | 0,471090 | 0,471090 | 1,5223 |
| Indeterminado | 14,097855 | 3,333825 | 10,7732 |

V1 incluye como indeterminados 0,530508 km² del límite oficial sin clasificación previa. Su ámbito anterior completo, 77,23 km² de cobertura IGM, no era el límite urbano. No se comparan porcentajes con denominadores diferentes.

## Origen de límites artificiales

1. **USGS:** intervalos de una representación cartográfica de Vs30 global. Los escalones son soporte raster/clases, no contactos geológicos observados. La representación de teselas tiene píxeles de unos 152,874 m; ello no mejora el soporte efectivo del producto global, aproximadamente 30 segundos de arco, unos 900 m. Se retienen las geometrías originales en la capa `USGS_clases_resolucion_original`. No se dibujan en el mapa principal bordes internos entre fragmentos de igual perfil NEC.
2. **Figura histórica:** el rótulo y su flecha ocultan información en rectángulos de píxeles `[110:229,188:248]` y `[224:294,201:229]`. V1 los enmascaró explícitamente; no son límites naturales. Sus polígonos diagnósticos, que interceptan 2,028360 km² urbanos en la colocación condicionada, se conservan en `oclusiones_rectangulares_historico`. No se rellenó la clase S2/S3 oculta.
3. **Procesamiento:** el cruce de clases USGS, categorías históricas y unidades IGM fragmentó el resultado. Se preservan fragmentos para trazabilidad; sus líneas internas no representan necesariamente contactos. El recorte administrativo utiliza ahora el límite PUGS y no la cobertura de un proveedor.

## Reasignación sustentada en evidencia secundaria

V1 descartaba unidades con `UnidadGeologica=NO APLICABLE`, aunque la geomorfología sí identificase una **superficie, vertiente o unidad de lahar antiguo**. La ausencia de ese atributo litológico no elimina la observación geomorfológica.

V2 amplía la hipótesis D únicamente en unidades de lahar antiguo cartografiadas por IGM cuyo soporte utilizable de USGS está **completamente dentro de intervalos D (180–360 m/s)**: tolerancia numérica de área 0,0001 %. No se aplica una regla de mayoría, no se extiende un sondeo a toda la unidad y no se deduce Vs30 desde la textura pedológica. Se excluyen cauces, terrazas bajas, valles, rellenos, lagunas/pantanos y porciones con alertas explícitas de mal drenaje, nivel freático somero, saturación, inestabilidad o licuación en los campos disponibles. La ausencia de alerta cartográfica no acredita estabilidad ni ausencia de amenaza: se requiere investigación de sitio.

La regla produce **10,764030 km² de nuevas estimaciones D**. Se preservan C y E y las estimaciones previamente asignadas; las unidades discordantes, la información faltante y las condiciones especiales permanecen indeterminadas. `evaluacion-unidades-lahar.json` registra aceptación, soporte espacial y exclusiones por unidad. Los cambios geométricos y atributos están en `cambios_sustentados_secundarios`.

Vs30 nuevo = punto medio del intervalo cartográfico USGS correspondiente, usualmente 270 o 330 m/s en estas unidades; no es medición, raster continuo recuperado ni promedio físico de estratos. El soporte de sensibilidad nuevo es 120–760 m/s, con alternativas C/D/E: intervalo exploratorio deliberadamente amplio, **no intervalo de confianza ni probabilidad**. La capa conserva los mínimos/máximos originales USGS por separado. Las categorías históricas permanecen S2/S3; no existe equivalencia automática con NEC.

El mapa de incertidumbre distingue estimaciones secundarias de alta incertidumbre y zonas sin clasificación sustentable. No asigna probabilidades ni RMSE inexistentes. La complejidad de los barrios o predios no aumenta la resolución científica del modelo de suelo.

## Fuentes y búsquedas complementarias

- [Portal municipal: Nuevo Código Urbano y Anexo 1 del límite](https://www.gadmriobamba.gob.ec/index.php/transparencia/transparencia-activa/10-planes-y-programas/10-1-plan-de-desarrollo-y-ordenamiento-territorial/10-1-4-nuevo-codigo-urbano). Copias territoriales locales mencionadas arriba.
- [IGM, WFS de cartografía urbana](https://www.geoportaligm.gob.ec/p_afc/wfs): `fisiografia:u_geom_riobamba_a`, `suelo_riobamba_a`, `afc_riobamba_a`, edición disponible 2018, escala nominal 1:5000. Archivos y URL de adquisición en `../fuentes/igm-descargas.json`. Geología, geomorfología, geopedología y aptitud se cruzan espacialmente, sin convertir el detalle 1:5000 en precisión Vs30.
- [USGS: Vs30 Models and Data](https://earthquake.usgs.gov/data/vs30/). Se reutilizan intervalos del mapa público documentados en `../fuentes/usgs-clases-tiles.json` y `../fuentes/usgs-legend.json`. No se obtuvo el raster numérico ni su incertidumbre local; los fallos previos de descarga permanecen registrados.
- [UISEK, tesis Murillo, figura 25, página PDF 46](https://repositorio.uisek.edu.ec/bitstream/123456789/4763/3/Tesis%20Murillo%20Ru%C3%ADz%20Marco%20Javier.pdf): reproducción atribuida a Barahona. Georreferencia **condicionada**, un solo anclaje territorial, orientación y escala supuestas; sin puntos independientes ni RMSE. Borde histórico excluido 500 m en la regla V1, sensibilidad de escala 350/400/450 m. V2 no mejora ficticiamente esa georreferencia.
- [Ficha CEDIA 341644](https://redi.cedia.edu.ec/document/341644): pista bibliográfica, no fuente de polígonos adicionales; copia previa local disponible, acceso web de esta revisión falló.
- [UNACH, informe IG-007-24, Edificio de Salud](https://www.unach.edu.ec/wp-content/uploads/2025/08/edificiosalud_primera_etapa/Salud/GEOTE%CC%81CNICA/IG-007-24%20ED%20SALUD-signed.pdf), copia `../../suelos/fuentes/unach-geotecnia.pdf`: SPT y geofísica local. El texto reporta SG-2 794 m/s (795 en conclusiones), SG-3 734 m/s y adopta C para diseño; el primero supera el umbral Vs30 de C. Esa diferencia y la falta de coordenadas independientes recuperables impiden usarlo para clasificar una zona urbana. Se conserva como evidencia de heterogeneidad y prioridad de geolocalización, sin extrapolar sus valores. El intento de renderizar el anexo no fue posible con el entorno existente; no se instalaron herramientas.
- [NEC-SE-DS, parámetros de suelo y determinaciones complementarias](https://www.habitatyvivienda.gob.ec/wp-content/uploads/2023/03/5.-NEC-SE-DS-Peligro-Sismico-parte-4.pdf), secciones 10.6 y tabla 20 de esta edición. C: 360–760; D: 180–360; E: menor a 180 m/s como criterio Vs30, sujeto a los demás criterios y condiciones especiales. No se implementa un nuevo coeficiente normativo ni se certifica cumplimiento de diseño con esta capa. No se aplicaron correlaciones SPT–Vs30 sin profundidad completa, N60 y calibración compatible.

Se buscaron fuentes específicas para Riobamba con términos MASW, Vs30, SPT y coordenadas. No se recuperó en esta revisión una nueva base de ensayos georreferenciados utilizable para reducir las áreas restantes. Los intentos de obtener edificios desde Overpass fallaron (registros en `fuentes/osm-*.json`); no se sustituyeron por huellas inventadas.

## Referencias urbanas

Se reutilizan 188 barrios (`visor-poblacion-urbano-rural/barrios-referencia.geojson`), 422 segmentos de vías principales OSM del proyecto vial cantonal, río Chibunga de la entrega territorial V3, quebrada Las Abras referencial, y 22 equipamientos de `levantamiento_entorno_mup_limpio_final_v3`. Los mapas rotulan una selección por legibilidad; el GeoPackage conserva todos los registros recortados. El archivo `D:/codex/BARRIOS URBANOS/BARRIOS_URBANOS.shp` se excluyó porque sus registros corresponden a otro territorio.

Se incluyen 6.921 polígonos prediales disponibles y posiciones aproximadas de 1.917 predios con edificaciones caracterizadas en el visor. **No son huellas levantadas de edificios**: los puntos se sitúan en el centro del predio del catálogo existente y se exportan como `edificaciones_referencia`. Los edificios y la malla texturizada del visor permanecen disponibles en su cobertura original. Estas referencias son contexto territorial, no observaciones geotécnicas ni extensión de la malla.

## Integración en la simulación existente

Se reutilizó `../integrar.py`, que compone el cálculo OpenQuake/BooreEtAl2014 y el banco de respuestas ya existente. Se recalcularon bajo, medio y fuerte manteniendo magnitudes, fuente, geometría de ruptura, registros temporales y parámetros estructurales. No se desarrolló un simulador, propagación de ondas ni arquitectura nuevos. El ajuste mínimo del adaptador conserva V1 **fuera** del límite urbano para que un cambio de ámbito estadístico no cambie las condiciones físicas anteriores.

Cambian 22 de 725 celdas de cálculo; no cambian Vs30 ni PGA de los 4.719 predios de la malla actual, porque las nuevas áreas D no los interceptan. Se regeneraron los productos existentes de simulación y respuesta. Los cambios regionales no justifican fingir movimientos nuevos en esos edificios. La comparación numérica de PGA mediana y sus diferencias está en `comparacion-simulacion-v1-v2.json`.

En los predios aún indeterminados se conserva `Vs30 estimado=null` y una referencia computacional D250 explícita, sin convertirla en clasificación D. No se agregó física de propagación o respuesta estratificada 1D. Solo se actualizaron versiones de las URL de datos para cargar los resultados nuevos; la interfaz y los componentes visuales no se modificaron.

## Expediente operacional y limitaciones

Se consultaron las capacidades y Knowledge del lanzador congelado de GeoRaga 0.4.1. La evaluación integral `project` no fue admitida: «Contrato integral inválido o controles modificados» (`evaluacion-georaga.txt`); las consultas previas a Knowledge presentaron el fallo de integración `lab_modules` y no se encontró un contrato operativo de microzonificación o respuesta sísmica local. No se forzaron esos controles, cambiaron núcleos, ampliaron capacidades ni promovieron versiones. El expediente queda **sin cierre integral certificado**. La revisión se ejecuta como composición operacional local de recortes/cruces deterministas convencionales, permitidos por las instrucciones del proyecto, y del adaptador sísmico ya disponible.

| Limitación | Clasificación | Efecto / alternativa adoptada |
|---|---|---|
| Georreferencia histórica sin control independiente | Falta de datos | S2/S3 condicionados, sin precisión inventada ni reconstrucción bajo rótulos |
| USGS numérico y dispersión local no recuperados | Limitación externa | Intervalos públicos y soporte ~900 m; no interpolación |
| Sondeos sin coordenadas independientes y discrepancia SG-2 | Falta de datos / incompatibilidad científica pendiente | No extrapolación; solicitar posteriormente localización y revisión especializada |
| Geología NO APLICABLE en lahares cartografiados | Problema de integración semántica | Regla secundaria explícita basada en geomorfología + USGS + exclusiones |
| Project/Knowledge no admitidos por instalación congelada | Problema de integración | Registrar abstención; no reparar ni ampliar el núcleo |
| Huellas de edificios no disponibles para toda la ciudad | Falta de datos / limitación externa | Contexto de equipamientos y predios caracterizados, sin inventar huellas |

Módulos reutilizados: GeoRaga CLI (consulta/evaluación fallida), Python local del Engine, GeoPandas/Shapely (recorte, intersección y áreas), Rasterio Affine (diagnóstico del mapa fuente), Matplotlib (PDF/PNG/SVG), adaptador existente OpenQuake y banco lineal existente. Recursos: tiempo de ejecución de cartografía en `resumen.json`; registros del recálculo en `recalculo-sismico.txt`. Tokens y memoria máxima no disponibles. Este código pertenece al proyecto y no modifica motores protegidos. No se publicaron resultados.

## Aclaración: comparación con roca original

La ausencia de cambios en los edificios entre V1 y V2 no significa ausencia del efecto de suelo. V1 ya aplicaba suelo espacial en la malla. La comparación correcta con el origen rocoso, en la misma celda 565, está en `comparacion-roca-suelo-visible.json`: PGA bajo 0,128149 → 0,196041 g; medio 0,311480 → 0,371906 g; fuerte 0,455097 → 0,479151 g. Se usan valores locales por predio para movimiento y daño condicional. La etiqueta heredada «PGA uniforme» se corrigió a «PGA de referencia». La forma temporal se conserva: el método actual no calcula cambios de frecuencia o duración por propagación estratificada. Eso necesitaría perfiles de profundidad y datos dinámicos adicionales; no se inventaron.
