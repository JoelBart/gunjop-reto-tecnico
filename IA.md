# Uso de IA

## Qué aportó

- Ayudó a reconstruir el diagnóstico de conexión a partir del traspaso de la laptop de trabajo y a revisar los dos CSV completos. Escribió los scripts que normalizan el identificador del camión, cruzan las marcas de tiempo y comparan las etapas de acarreo.
- Propuso comprobar qué representaba `fin` mediante el siguiente `llega_carguio` del mismo camión. Calculó la concordancia y documentó las excepciones.
- Generó el mapa a partir de celdas agregadas de GPS, comparó distintos radios alrededor de los puntos de referencia y comprobó si la concentración se conservaba con un criterio más estricto de velocidad y continuidad.
- Estimó el tiempo observado de parada y calculó escenarios de capacidad con ciclos comparables. También preparó una primera redacción de la entrega.

## Qué pedí comprobar y qué se corrigió

- Pedí seguir el intervalo entre `sale_vacio` y `fin` con telemetría. Eso permitió pasar de una hipótesis sobre demoras en el retorno a una verificación de cuánto tiempo se registraba a velocidad cero y cuánto en movimiento.
- Pedí ubicar las paradas y contrastarlas con carguío, descarga y el trayecto. La interpretación de que el punto podría ser una espera se mantuvo como hipótesis. El dato disponible confirma la concentración de paradas; su función requiere el plano o la bitácora de despacho.
- Pedí cuantificar el efecto por turno. Se corrigió el uso de «tiempo perdido» como sinónimo de tiempo observado. La estimación separa el tiempo detenido de la parte que podría recuperarse, y expresa la oportunidad en equivalentes de carga.
- La primera comparación espacial se acotó a dos camiones, al retorno al mismo carguío y a intervalos con cobertura suficiente. Así quedó explícito cuáles resultados corresponden a la tabla de ciclos y cuáles se sostienen con el GPS disponible.
- Pedí comprobar si la celda podía ubicarse en Google Maps y si la geografía explicaba la demora. Se verificó el rango de las coordenadas y la ausencia de cota en las lecturas de CA13 y CA23. Se aclaró la referencia del mapa y quedó pendiente contrastar el punto con un plano georreferenciado y con despacho.
- Pedí investigar la cobertura como segundo hallazgo. La IA comparó separaciones de 10, 30 y 60 segundos entre lecturas y distinguió la captura espaciada de los intervalos que carecen de muestras. Conservé el límite de 10 segundos para medir paradas y añadí un caso de CA03 para cotejar con la tabla original.
- Pedí interpretar los dos campos de tonelaje. La IA cuantificó la diferencia por ciclo y propuso posibles orígenes. Las definiciones quedaron pendientes de confirmar con despacho y las proyecciones siguieron expresadas en equivalentes de carga.
