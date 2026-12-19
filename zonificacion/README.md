# Zonificación geotécnica preliminar de Riobamba · versión activa v2

Revisión del 17 de diciembre de 2026, basada en información secundaria.

**Dinámica activa:** [registros de contenido espectral condicionado por suelo y respuesta estructural recalculada](dinamica/README.md). [Retención de texturas y sectores](dinamica/RETENCION-TEXTURAS.md). Esta adaptación posterior sustituye la entrada de forma temporal única; conserva la zonificación, los PGA locales y la fuente sísmica. No es microzonificación oficial ni clasificación medida.

La documentación vigente está en [revision-v2/README.md](revision-v2/README.md). Incluye fuentes, reglas, limitaciones, comparación y expediente operacional.

- [Mapa de zonificación](mapa-zonificacion.pdf).
- [Mapa de incertidumbre](mapa-incertidumbre.pdf).
- [GeoPackage de revisión y contexto urbano](revision-v2/revision-geotecnica.gpkg).
- [Superficies dentro del límite urbano PUGS2025 disponible](revision-v2/resumen.json).
- [Comparación sísmica V1/V2](revision-v2/comparacion-simulacion-v1-v2.json).
- [Respaldo completo V1 y documentación histórica](../zonificacion-version1-respaldo/README.md).

Ámbito urbano: 30,945470 km². D estimado: 87,6636 %; C: 0,0408 %; E: 1,5223 %; indeterminado: 10,7732 %. La reducción de indeterminación usa unidades cartografiadas de lahar antiguo con soporte USGS D compatible completo, sin suavizado ni interpolación. Las asignaciones permanecen de baja confianza.

Se recalcularon los tres escenarios con el motor existente y fuente constante: cambian 22 de 725 celdas y la reclasificación espacial no cambió las condiciones de los 4.719 predios de la malla actual. La adaptación espectral posterior sí recalcula sus historias de respuesta y daño condicional. Fuera del límite urbano se conserva la estimación V1 para el cálculo. La capa activa `zonificacion.gpkg`, capa `zonificacion_preliminar`, y su GeoJSON cubren el límite oficial de reporte; la condición exterior conservada se compone únicamente en el adaptador existente.

No se abrió el visor, no se realizaron pruebas ni se ejecutó project-verify. La evaluación integral del catálogo congelado no fue admitida y queda registrada; no se modificaron motores, Knowledge ni la arquitectura. El expediente no acredita cierre integral o aprobación científica.
