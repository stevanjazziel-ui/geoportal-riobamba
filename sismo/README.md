# Riobamba en 3D

[Mapa y escenarios](./) · [Piloto por pisos](./piloto3d/) · [Ciudad con malla corregida](./area3d/)

El piloto abre en línea con las 18 respuestas calculadas para la manzana de estudio. Las posiciones y plantas son esquemáticas. La curva muestra el desplazamiento del techo respecto al suelo. La opción de color muestra el estado de daño más probable a cada instante según la hipótesis estructural. La ausencia de color puede coincidir con movimiento.

La malla, las fotografías corregidas, las series sísmicas, las capas de suelo y los informes se sirven desde la rama pública de recursos del geoportal, con autorización de redistribución confirmada por el responsable de la publicación. El visor solicita sectores conforme a la vista. El daño mostrado es hipotético.

La página consulta la [escena pública del GADM Riobamba](https://www.arcgis.com/home/item.html?id=1d170e8adbba4e40896a916f2940be42) y presenta tres campos de aceleración máxima calculados con OpenQuake, Boore et al. (2014) y WC1994. Cada escenario abarca 30,945 km² del límite urbano PUGS con 3.342 celdas o fragmentos de borde. La grilla de 100 m es el paso de cálculo, sujeto a la resolución de las fuentes del modelo de suelo. La respuesta por pisos se presenta en la malla del piloto. El suelo se estima con información secundaria. No es una microzonificación oficial ni una predicción de daños.

La animación de cámara ilustra una referencia externa escalada de [El Centro 1940](https://vibrationdata.com/elcentro.htm). Las fotografías, la malla municipal corregida y la simulación estructural individual se conservan en el proyecto local. La escena en línea depende del servicio de origen.

## Edificios en toda el área urbana

La [vista urbana de edificios](./edificios/) muestra 70.685 huellas de [Google Open Buildings v3](https://sites.research.google/open-buildings/) bajo [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). El recorte selecciona huellas cuyo punto representativo cae dentro del límite urbano PUGS. Se incluyeron polígonos válidos de al menos 8 m² con confianza del proveedor igual o superior a 0,70. Ese valor es un filtro de detección y la cobertura puede omitir edificios.

Se usan volúmenes de 1 a 8 pisos, de 3 m por piso. En 2.287 huellas se vinculan pisos registrados en parcelas con solape mínimo del 70 % y sin conflicto de número de pisos. En 17.391 se asignan prototipos de la distribución de alturas de huellas vinculadas cercanas. Las 51.007 restantes usan un prototipo según la superficie de huella. Las alturas de los volúmenes son aproximadas incluso donde se reutiliza el número de pisos.

Cada edificio usa un perfil intermedio para su número de pisos y las series de la banda Vs30 más cercana de las tres disponibles. La PGA se toma de la celda urbana. Los umbrales de deriva dependen del perfil de fragilidad existente. La malla de terreno y el apoyo de los edificios provienen de [Mapzen Terrain Tiles](https://registry.opendata.aws/terrain-tiles/), remuestreados en UTM cada 40 m. La imagen [Esri World Imagery](https://www.arcgis.com/home/item.html?id=50c23e4987a44de4ab163e1baeab4a46) se solicita en línea y se proyecta sobre terreno y cubiertas según su posición horizontal. La imagen de cubiertas puede tener oclusiones y desplazamiento fotográfico. Las fachadas fuera del piloto son ilustrativas. El fondo sombreado usa calles de [OpenStreetMap](https://www.openstreetmap.org/copyright), ODbL 1.0. El piloto conserva la geometría fotogramétrica.

## Fotografía y comparación estructural del piloto

En la [manzana del piloto](./manzana/) se reutilizan 25 imágenes municipales y 72 fragmentos. Se ajustan las superficies y la correspondencia UV con los criterios v4/v5 del proyecto, se realza la luminancia de las fotografías con un filtro suave y se abre la cámara en vista cercana. La proyección no recupera fachadas sin imágenes.

La comparación del predio seleccionado conserva su PGA, entrada de suelo, pisos y geometría. Los perfiles intermedio, flexible y rígido del banco lineal previo sirven como hipótesis comparativas para hormigón con bloque, pórtico metálico y mampostería portante baja, respectivamente. La pantalla muestra el período, el pico de techo y la deriva máxima entre pisos. La opción de mampostería se limita a uno o dos pisos. Las curvas son comparaciones de demanda elástica y conservan 5 % de amortiguamiento. El modelo no resuelve la interacción bloque-pórtico ni la rotura fuera del plano. El registro municipal usado indica presencia de construcción y número de pisos, sin clasificación fiable de estructura por parcela.

El [levantamiento de la EPN de 2023](https://bibdigital.epn.edu.ec/bitstream/15000/24339/1/CD%2013258.pdf#page=71) incluyó 503 estructuras: 325 de hormigón armado, 170 de mampostería y 8 de acero. Son recuentos de la muestra, no porcentajes asignados al catastro. La mampostería de adobe y de ladrillo sin refuerzo se documenta entre sus tipologías. La condición patrimonial requiere inventario y reconocimiento por inmueble.

## Tipologías y patrimonio del área urbana

Se cruzó la [capa de inmuebles declarados del GAD](https://www.arcgis.com/home/item.html?id=0963023c8fc94a63a3b207b12c07a18e) con las huellas mediante solape mínimo del 70 % del área de cada huella. Coincidieron 527 huellas con 275 de 497 registros. El color patrimonial indica la vinculación espacial, no confirma un material. En huellas patrimoniales de hasta dos pisos se explora mampostería portante. Para las de mayor altura se conserva el prototipo de referencia de hormigón, sin atribución material.

El [levantamiento de la EPN](https://bibdigital.epn.edu.ec/bitstream/15000/24339/1/CD%2013258.pdf#page=71) orienta la mezcla reproducible hipotética fuera de la capa patrimonial. El acero se asigna como muestra de comparación, la mampostería se limita a dos pisos y el resto usa hormigón. Estos porcentajes no describen la distribución real de sistemas por barrio. La referencia metálica de Carabobo y Esmeraldas se muestra en el cruce, separada de la asignación hipotética. Su material está documentado en el [estudio arquitectónico](https://es.scribd.com/document/537069685/8-2-TESIS-ARIANA-ARREGUI).

Se conservan las PGA y las entradas por grupo de suelo. Para cada huella se reproduce el perfil rígido, intermedio o flexible del banco lineal según la hipótesis y el número de pisos. La deriva es la máxima acumulada entre niveles. Los límites de color usan medianas orientativas de [FEMA Hazus 4.2](https://www.fema.gov/sites/default/files/2020-10/fema_hazus_earthquake_technical_manual_4-2.pdf#page=109): URML Pre-Code, C1 Low-Code y S1 Low-Code por altura. Se usan como umbrales de visualización, sin calibración local, cálculo de probabilidad, daño observado o colapso. La hipótesis de hormigón toma C1 como referencia y no simula la interacción con rellenos de bloque.
