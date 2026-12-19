# Acabado fotográfico v6

La vista Cesium conserva el precálculo UV v5 y la geometría v4. Al enfocar un predio acerca la vista a 72 m con inclinación de −19°. Los sectores próximos y centrados tienen prioridad dentro del presupuesto de detalle. El filtro anisotrópico para las fotos llega a 8× cuando la GPU y la versión local de Cesium permiten acceder al muestreador. En otro caso se mantiene el filtrado del modelo.

Se ajustan los tonos medios de las fotos y la nitidez de la imagen renderizada según el contraste local. Este último paso también afecta al fondo en la vista urbana y se atenúa al alejarse. Puede aumentar el trabajo de la GPU. No se modifican las imágenes, los resultados sísmicos ni los datos originales. La resolución de la fuente sigue limitando las zonas borrosas u ocultas. No se abrió el visor ni se ejecutaron pruebas. Respaldo en antes-acabado-v6. Recursos de GPU y tokens sin medición. Sin cierre integral.

# Ajuste fotográfico activo v5

La vista Cesium usa los 3.775 modelos preparados en cache/uv-v5. Se mantienen las posiciones v4 y los JPEG locales. En 3.723 nodos cambió la correspondencia fotográfica. Para cada parche conectado se elige entre las UV originales y cuatro intensidades del ajuste v4. Se penalizan los cambios de escala y la distorsión direccional sobre la geometría corregida. Se descartan inversiones y cambios de área UV fuera de 0,80 a 1,25. La mayor parte del remapeo v4 se revierte. Las superficies conservan sus atributos sísmicos. El modo alto toma en cuenta la resolución del lienzo en la selección de detalle.

El lote se genera con uv_v5.py. Los resultados de producción están en ../cache/uv-v5/manifest.json. Se reutilizan el catálogo, NumPy, SciPy y el cargador Cesium. Respaldo en antes-uv-v5 junto con los binarios v4 existentes. Sin pruebas ni inspección visual por indicación del usuario. La corrección no reconstruye zonas sin fotografía ni elementos ausentes del levantamiento. Sin cambios del motor o cierre integral.

## Historial

# Revisión activa: superficies y texturas v4

[Corrección intensiva v4](TEXTURAS-V4.md), activa por defecto: regularización más fuerte, ajuste UV proyectivo por cartas fotográficas continuas y mayor detalle de dibujo. Los JPEG originales permanecen intactos. Sin revisión visual por instrucción del usuario.

La documentación que sigue es histórica: v3 conservaba las UV originales y no describe el ajuste fotográfico actual.

---

# Reparación de superficies y texturas

La revisión activa es [fachadas y carga estables v3](CARGA-ESTABLE-V3.md), `fachadas-estables-v3`, automática y pendiente de revisión del usuario. Sustituye el remapeo UV por correspondencia fotográfica original y conserva sectores recientes y recursos locales. La revisión [intensiva v2](AGRESIVA.md) y las cifras conservadoras que siguen son históricas; no acreditan la calidad de v3.

La vista principal carga siempre la derivación corregida, incluso si un enlace antiguo contiene `malla=original`. Se retiró el selector de corrección. Los originales se conservan como fuente y mediante sus rutas técnicas, sin opción de alternancia en el visor.

Revisión de carga posterior a la reparación: una única promesa por nodo comparte solicitudes concurrentes. La raíz termina de cargar antes de iniciar el selector de detalle. Los modelos entran ocultos en la escena y se muestran mediante un único corte de la jerarquía; los padres se sustituyen progresivamente cuando sus ramas tienen cobertura lista. Las referencias de desprendimientos se obtienen en segundo plano para no bloquear fotografías y geometría. La carga incompleta queda rotulada como provisional y dispone de dos reintentos. Se añadió versión a la URL del módulo para tomar el código nuevo al recargar. Esta revisión se dejó para inspección del usuario: no se abrió navegador, no se controló la interfaz, no se reinició el servidor y no se ejecutaron pruebas ni comprobaciones por instrucción expresa. La evidencia de verificación descrita más abajo corresponde a la revisión anterior y no valida estos cambios de carga.

Se reducen ondulaciones pequeñas mediante desplazamientos normales ponderados por distancia, orientación y separación de superficie. Se mantienen fijos bordes topológicos, discontinuidades catastrales y aristas marcadas. Se trabaja en ENU métrico ya georreferenciado. No se imponen planos arquitectónicos ni se enderezan curvas deliberadamente. Es una adaptación local inspirada en [Bilateral Mesh Denoising, Fleishman, Drori y Cohen-Or, 2003](https://www.cs.ucf.edu/courses/cap6412/2003/bmd03.pdf), no una implementación certificada del artículo. No se copiaron fragmentos de código externo.

Parámetros: seis iteraciones, paso máximo 8 cm, desplazamiento acumulado máximo 30 cm, escala espacial 1,2 m y normal 0,22 m. Son elecciones conservadoras del adaptador, no tolerancias topográficas validadas. Se admiten superficies verticales asignadas a predios, por encima de la base según la referencia visual existente; no se reconstruyen superficies sin asignación o sin soporte admisible. Se rechazan cambios que inviertan triángulos, alteren su normal más allá del umbral o cambien su área fuera de 0,70–1,35. No se garantiza ausencia de toda autointersección global ni una malla estanca.

Los JPEG originales permanecen intactos. Tras mover los vértices se reproyectan sus coordenadas UV sobre los triángulos incidentes de la superficie original, dentro de su mismo grupo de coordenadas de textura. Las copias que compartían posición y UV permanecen idénticas; se conservan las separaciones del atlas. Se rechazan inversiones y compresiones/expansiones de área UV fuera de 0,70–1,35. No se generan píxeles, ventanas o materiales ausentes. Las texturas borrosas y superficies faltantes no recuperan información nueva mediante este procedimiento.

Se prepararon y verificaron 111 nodos del sector de inspección y su raíz: 121.515 instancias de vértice modificadas y 120.292 coordenadas UV reajustadas. Los recuentos incluyen duplicados de triángulos y niveles de detalle; no equivalen a edificios únicos. El resto de la cobertura usa el mismo procedimiento determinista al solicitar cada nodo. No se afirma haber detectado o reparado todos los defectos de los 3.775 nodos geométricos. Las cachés separadas `n<ID>-facadas-v1.bin` conservan el binario original y permiten volver a él.

`verificacion.json` comprueba límites geométricos y UV sobre los 111 nodos, atributos sísmicos intactos, referencias a JPEG originales y continuidad de coordenadas compartidas. Un plano sintético con ruido conocido conserva bordes y reduce el error RMS de 4,44 a 3,73 cm; es una prueba del filtro, no validación de fachadas reales. En Chrome se comparó el mismo sector antes y después, en reposo, con 110 sectores y 3.165.978 vértices. También se comprobó el instante 5,12 s con movimiento y 160 fragmentos ilustrativos, sin errores de render. Véase `verificacion-navegador.json`. Las mejoras visuales son localizadas y no eliminan las deformaciones grandes del levantamiento.

Ejecución: `preparar.py` precalienta los nodos del estado de inspección; `verificar.py` comprueba los productos; el servidor aplica `servidor_reparacion.py` bajo demanda a los demás nodos. `api/model-repaired`, `api/binary-repaired` y `api/anchors-repaired` sirven la derivación corregida; las rutas originales no cambian. Los puntos de desprendimiento se obtienen de la geometría corregida. Se conservan perfiles, alturas de interpolación, banco de respuestas y probabilidades de daño. No se cambió la simulación física.

El catálogo congelado no ofrece `mesh_repair`; Knowledge conserva el fallo `lab_modules`. La admisión de esquema 2 y `project-verify` mantienen abstención de cierre integral. Esto se documenta como problema de integración, no se modifican motores ni capacidades globales. El código nuevo se limita al adaptador visual de este proyecto, ante la ausencia de una reparación existente compatible. Estado: `integral:false`, `scientific_approval:false`. Fuente SLPK intacta, sin entrenamiento ni publicación. Recursos, hashes, limitaciones y cortes de tokens se conservan en el expediente; memoria pico, FPS y energía no se midieron.
