# Entrada espectral por suelo estimado · Riobamba

Adaptación operacional del proyecto, 17 diciembre 2026. **Registros hipotéticos y respuesta estructural condicional, sin validación local.** No es propagación de ondas, respuesta de columna geotécnica, interacción suelo–estructura ni reproducción de un terremoto real.

## Cambio aplicado

El producto anterior conservaba una sola forma temporal normalizada para todos los suelos y escenarios, y escalaba movimientos y derivas por PGA. Se sustituye esa entrada, en el visor Cesium existente y en el piloto, por registros de contenido espectral condicionado para cada escenario y valor de Vs30 de cálculo presente en la malla: inicialmente 210, 250 y 270 m/s. El valor 250 m/s de las zonas indeterminadas sigue siendo **solo referencia computacional**, con clase y Vs30 geotécnico estimado nulos.

Se reutilizan OpenQuake BooreEtAl2014, los registros EW/NS existentes, `piloto3d/modelo.py:matrices/newmark`, la integración temporal existente, las tipologías hipotéticas y el cálculo condicional de daño previo. La nueva preparación de entradas no reemplaza ni modifica esos motores. No se modifican arquitectura de escena, texturas, UV, malla municipal, cartografía de suelo ni interfaz; solo los enlaces de los datos de movimiento necesarios y las versiones de caché.

La consulta dirigida al catálogo congelado `capabilities --only response_spectrum` devolvió `state=failed,error='response_spectrum'`. `knowledge-search "spectral matching site response Vs30" --limit 2` devolvió el fallo de integración `lab_modules`. No se ampliaron capacidades globales ni se cambió a otro Engine. La composición se mantiene en este proyecto; la entrada y el solucionador lineal ya existían. No se ejecutaron pruebas, `project-verify`, controles en navegador ni automatización de interfaz, conforme a la instrucción del usuario. El expediente no acredita cierre integral certificado.

## Método reproducible

1. Mantener fuente, magnitud, geometría de ruptura, distancia de referencia del catálogo, par temporal externo, reloj, amortiguamiento estructural y parámetros de los edificios. La PGA local de cada predio permanece igual a la calculada por la zonificación activa.
2. Calcular con el mismo GMPE el espectro de pseudoaceleración a 5 % de amortiguamiento en **25 períodos logarítmicos de 0,1 a 3 s**, para cada escenario y Vs30 de cálculo. Normalizar el objetivo por la PGA estimada por ese mismo GMPE en el punto de referencia de la malla.
3. Partir del par El Centro EW/NS previamente procesado. En cinco iteraciones, calcular su espectro de respuesta mediante el **Newmark existente**, ejecutando conjuntamente osciladores independientes. Usar la media geométrica de pseudo-SA de las dos componentes como aproximación del objetivo RotD50 del GMPE. Esta aproximación se declara; no se afirma equivalencia exacta.
4. Aplicar a ambas componentes la misma corrección de amplitudes de Fourier: razón objetivo/calculado limitada a [0,5;2] por iteración y relajada con exponente 0,65. Interpolar logarítmicamente la ganancia en frecuencia entre los períodos calculados. Es interpolación del espectro numérico, **no interpolación espacial de Vs30**. Se conservan las fases de Fourier durante la corrección; se aplica la restricción de línea base final existente y normalización a máximo de componente de 1 g. No se inventan fases de propagación ni profundidad de estratos.
5. Registrar espectro obtenido, objetivo y error logarítmico RMS después de cinco iteraciones en `manifest.json`. Es un acondicionamiento aproximado; no se proclama convergencia a una tolerancia normativa, cumplimiento de diseño ni compatibilidad espectral exacta.
6. Recalcular las 24 respuestas estructurales por cada grupo de suelo y escenario mediante el Newmark lineal existente, dt=0,02 s y cuatro subpasos (0,005 s), con salida de animación a 0,04 s. Recalcular la deriva media acumulada a partir de las respuestas completas y muestrear al reloj del visor. La matriz estructural no cambia: no se representa una rigidez del edificio distinta por cambiar la clase de suelo.
7. Multiplicar los registros/respuestas normalizados por la PGA local, recalcular probabilidades de daño, estados y tiempos de las lesiones ilustrativas de cada predio. Regenerar CSV, atlas y series del piloto. No se amplifican dos veces los resultados con Fa/Fd/Fs.

## Integración y respaldo

`preparar.py` genera datos; `adaptar_visor.py` conserva como registro reproducible el cambio mínimo de enlaces de Cesium. La textura de respuesta conserva la organización por perfil/piso/tiempo y añade un índice de grupo de suelo: inicialmente 72 perfiles y 648 filas, sin alterar la geometría ni los atributos de malla. El campo B libre de la textura de sitios transporta el índice de grupo; R sigue siendo PGA y G la fila de daño. Los desplazamientos de suelo, techo, gráficas, exportaciones y desprendimientos consultan el mismo grupo y escenario.

`anterior-amplitud/` conserva los archivos anteriores a esta adaptación, incluidos los resultados y el código del visor. El respaldo previo `../.. /zonificacion-version1-respaldo` (en la raíz del proyecto) sigue separado. `activo.json` activa la recomposición espectral al volver a ejecutar el adaptador sísmico existente, evitando volver inadvertidamente a una entrada que solo escala amplitudes.

## Límites que permanecen

- La zonificación y los Vs30 siguen siendo estimaciones secundarias. No se deducen espesores, densidades, curvas de degradación, amortiguamiento de materiales, profundidad de roca o frecuencia fundamental del terreno desde Vs30 solamente.
- El espectro objetivo comparte la distancia de referencia dentro de cada grupo. La PGA de cada predio es local; las diferencias espectrales dentro del grupo debidas a distancia no se resuelven individualmente.
- El par semilla externo no es un registro de Riobamba. Su media geométrica de componentes y el máximo de componente adoptado para PGA no equivalen exactamente a RotD50; los residuos y esta aproximación impiden tratarlo como registro de diseño validado.
- El acondicionamiento en frecuencia puede cambiar energía, envolvente y duración significativa de forma incidental. **No** se interpreta ese cambio como predicción de duración por el subsuelo. No se alarga deliberadamente el sismo, ni se introduce un retardo inventado entre barrios.
- La entrada está condicionada por el espectro mediano del GMPE, no por una respuesta estratificada. El método no calcula resonancia geotécnica real, amplificación topográfica, respuesta no lineal de estratos o interacción suelo–estructura.
- Estructuras, masas, períodos, amortiguamiento y fragilidad permanecen hipotéticos; grietas y escombros son ilustraciones condicionales. No se calculan rotura material, pérdida de rigidez, colapso ni seguridad de edificios reales.
- Los espectros de 0,1–3 s y la salida a 25 Hz no permiten interpretar vibración fuera de ese rango con la misma resolución. El solucionador integra a 200 Hz; la animación se muestrea a 25 Hz.

## Fuentes consultadas

- [OpenQuake, implementación BooreEtAl2014](https://docs.openquake.org/oq-engine/3.23/manual/_modules/openquake/hazardlib/gsim/boore_2014.html): términos de sitio dependientes del período y Vs30. Se ejecuta la copia ya instalada del proyecto, no código descargado de esta página.
- [CSI, Time History Matched to Response Spectrum](https://docs.csiamerica.com/help-files/etabs/Menus/Define/Functions/Time_History_Functions/Time_History_Matched_to_Response_Spectrum.htm): fundamento del ajuste de amplitudes de Fourier por razón espectral y sus efectos sobre energía y temporalidad. No se ejecuta ETABS ni se copia su implementación.
- [USACE EM 1110-2-6051](https://www.publications.usace.army.mil/Portals/76/Publications/EngineerManuals/EM_1110-2-6051.pdf): discusión de matching en frecuencia y diferencias temporales respecto del registro de referencia. Referencia metodológica, no norma adoptada para certificar este producto.
- [USGS, incertidumbre de respuesta de sitio basada en Vs30](https://www.usgs.gov/publications/uncertainty-vs30-based-site-response): diferencia entre proxy Vs30 y respuesta local medida.

Los tiempos y residuos de producción constan en `manifest.json` y `calculo.log`. No son una verificación independiente. Tokens y memoria máxima no disponibles. No se publicó el resultado ni se modificaron motores protegidos.
