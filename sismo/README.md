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
