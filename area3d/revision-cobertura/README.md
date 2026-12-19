# Revisión de cobertura de movimiento · 17 diciembre 2026

Se ejecutó **después de terminar el precálculo de los 3.775 nodos geométricos**. Es un análisis de datos y de asignación, sin abrir el navegador, controlar la interfaz o ejecutar pruebas visuales. No acredita que se haya observado el resultado en pantalla.

## Resultado

| Situación en los nodos detallados de la malla | Predios |
|---|---:|
| Con geometría y respuesta estructural asignada por pisos | 1.747 |
| Con geometría, sin pisos utilizables: solo acompañan al suelo | 2.375 |
| Del catálogo de selección, sin geometría en nodos detallados | 597 |
| Catálogo total en el recuadro | 4.719 |

Los recuentos corresponden a **particiones prediales**, no a edificios individualizados y validados. Hay 4.122 predios con geometría detallada. El catálogo tenía 1.917 perfiles con pisos válidos y respuesta calculada; 170 de ellos no tienen geometría en ese nivel detallado. Por eso el total de respuestas calculadas tampoco equivale al de construcciones visibles.

La malla renderizada recibe la traslación del suelo. La respuesta **relativa** por pisos requiere `profile>=0` y vértices con altura relativa `floor_q>0`. Si faltan pisos utilizables, el catálogo deja `profile=-1`: esos fragmentos acompañan al suelo, pero no se les atribuyen oscilación estructural, fragilidad o grietas independientes. No se completaron pisos ni tipologías con valores inventados.

Se analizaron los 2.750 nodos geométricos hoja, con 21.558.437 triángulos. No se encontraron discrepancias entre los perfiles escritos en sus atributos y los del catálogo. No aparecieron copias entre K/Ñ con más del 95 % de solape mutuo que permitiesen recuperar pisos explícitos para los casos sin perfil.

Se identificaron 1.335 centroides de triángulos sin asignación a menos de 2 mm de un predio con pisos, distribuidos entre 597 nodos hoja. Son candidatos de borde numérico, no edificios confirmados ni prueba de una asignación errónea. Su inventario se conserva en `bordes-numericos-candidatos.json`; no se ampliaron límites prediales ni se extrapoló la clasificación con una tolerancia arbitraria. No explican la mayoría de las exclusiones, que corresponden a ausencia de pisos utilizables.

## Movimiento y daño son variables diferentes

Las 1.917 respuestas calculadas del catálogo tienen desplazamiento de techo distinto de cero en los tres escenarios. Sus máximos relativos al suelo, sin amplificación visual, tienen estas magnitudes:

| Escenario | Mediana del pico de techo | Máximo del catálogo |
|---|---:|---:|
| Bajo | 1,09 cm | 3,96 cm |
| Medio | 3,80 cm | 23,00 cm |
| Fuerte | 5,04 cm | 36,98 cm |

Los valores incluyen respuestas calculadas para predios del catálogo que no tienen malla detallada disponible. No son mediciones de edificios reales ni predicciones de seguridad. La ausencia de grietas o de un estado modal de daño distinto de cero no demuestra ausencia de movimiento: el escenario bajo tiene movimiento calculado y estado modal sin daño para los perfiles considerados. A escala de ciudad, desplazamientos de centímetros pueden resultar poco perceptibles; la escala visual no modifica los valores físicos exportados.

## Cobertura espacial

La envolvente rectangular de la malla mide aproximadamente **5,196 km²**; no es un polígono medido de cobertura ni una huella de construcción. El límite urbano de reporte tiene 30,945 km². Las construcciones que se distinguen en la imagen satelital fuera de la malla municipal son contexto cartográfico: no hay allí geometría 3D de edificios proporcionada por este paquete para aplicarles deformación estructural.

## Integración de los hallazgos

Se añadió el alcance geométrico a los metadatos de sitio y al CSV predial, sin cambiar la física ni las texturas. El visor distingue ahora los predios con respuesta por pisos, los que solo acompañan al suelo y los que no tienen geometría detallada. Su resumen de daño cuenta los perfiles que sí disponen de geometría para mostrar respuesta relativa. Las respuestas calculadas fuera de esa cobertura se conservan y se identifican en la descarga.

`zonificacion/cobertura.py` compone esos campos con los resultados existentes. El preparador dinámico lo reutiliza en ejecuciones posteriores si la secuencia de predios del catálogo coincide con la del informe. No se interpretan automáticamente resultados de una auditoría antigua sobre un catálogo diferente.

Productos: [informe numérico](cobertura.json), [detalle por predio](cobertura-predios.csv), [candidatos numéricos de borde](bordes-numericos-candidatos.json). Se conserva respaldo del código y datos anteriores al ajuste de recuentos en `respaldo-antes-recuentos/`.

Para extender la respuesta independiente a los predios restantes se necesita completar sus datos estructurales, o definir separadamente hipótesis visuales de altura y estructura con su incertidumbre. Eso no se presenta aquí como información catastral medida ni como simulación estructural validada. No se construyó otro simulador ni se modificó GeoRaga, Knowledge o la arquitectura.

Limitaciones registradas: **falta de datos** (pisos y geometría ausentes), **representación territorial** (la imagen de fondo no es malla de edificios) y **candidatura de integración numérica** (bordes cercanos, sin confirmación). Recursos de análisis: 72,66 segundos; tokens y memoria máxima no disponibles. No se ejecutó `project-verify`; `integral:false`, `scientific_approval:false`.
