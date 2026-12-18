# Reto técnico GUNJOP · Acarreo

**En la ruta más transitada, cerca de nueve de cada diez minutos adicionales de los ciclos más largos ocurren después de salir vacío.** El GPS mostró un punto de parada recurrente que despacho puede identificar y revisar.

## Obtención y validación de los datos

1. **Diagnóstico desde la laptop de trabajo.** El correo del reto incluía los datos de acceso, pero omitía el motor y el puerto de base de datos. En DBeaver Community probé MySQL en el puerto 3306 y PostgreSQL en el 5432. Ambas conexiones directas agotaron el tiempo de espera. El puerto 22 respondía como SSH. Al usarlo inicialmente con el controlador de MySQL, DBeaver reportó un error de tamaño de paquete porque esperaba el protocolo de MySQL.
2. **Confirmación del motor.** El túnel integrado de DBeaver agotó el tiempo de espera. Inicié sesión con OpenSSH de Windows usando las credenciales del reto. En el servidor, `ss -ltn` mostró un servicio escuchando en `127.0.0.1:5432`. Abrí un túnel SSH que reenviaba el puerto local 15432 de la laptop a ese puerto del servidor. DBeaver se conectó al extremo local con el controlador de PostgreSQL y confirmó la versión **15.20**.
3. **Exportación y revisión local.** Exporté `public.ciclos` y `public.telemetria` a CSV desde DBeaver en la laptop de trabajo. Después copié ambas exportaciones a la laptop personal y ejecuté el análisis con Node.js sobre los CSV originales. Así pude leer el archivo de telemetría completo, que supera el límite de filas de una hoja de Excel.

| Exportación | Filas de datos leídas | Columnas | Tamaño |
|---|---:|---:|---:|
| `ciclos` | 8.747 | 15 | 1.885.842 bytes |
| `telemetria` | 2.261.686 | 9 | 166.309.396 bytes |

Una segunda lectura recorrió ambos archivos hasta el final y verificó que cada registro tuviera el número esperado de campos. Los conteos corresponden a los CSV locales. Queda pendiente cotejarlos con `COUNT(*)` en la base del reto. La dirección remota, las credenciales y los archivos exportados se conservan fuera del repositorio.

## Dónde se alargan los ciclos

Analicé 8.747 ciclos de seis camiones del 15 de agosto al 14 de septiembre de 2026. En la ruta **TAJO JUSTA → BOT-700-DES_RAM_S**, comparé el 10 % de ciclos más largos con el resto dentro de cada turno.

| Turno | Ciclos largos / resto | Ciclo medio, largos / resto | Minutos adicionales entre `sale_vacio` y `fin` | Parte del tiempo adicional |
|---|---:|---:|---:|---:|
| A | 190 / 1.709 | 43,8 / 18,9 min | 22,3 min | 89 % |
| B | 222 / 1.993 | 44,3 / 19,4 min | 23,1 min | 93 % |

Para interpretar `fin`, ordené los ciclos por camión. En **8.655 de 8.741** ciclos con un registro siguiente, `fin` coincidió al milisegundo con el siguiente `llega_carguio`. El patrón respalda leerlo como llegada al siguiente carguío en la mayoría de los casos. La definición formal del campo queda por confirmar.

## Qué mostró el GPS

El script procesó las **2.261.686 lecturas de los seis camiones** y las ordenó para cruzarlas con los ciclos por camión y hora. Para estimar duración, traté como observados los intervalos entre lecturas separadas por hasta 10 segundos. Solo **65 de los 412 ciclos largos** tuvieron al menos 90 % de cobertura entre `sale_vacio` y `fin`, todos de CA13 y CA23. En ese subconjunto, los ciclos largos registraron **10,5 a 12,0 min a velocidad cero** por turno, frente a **0,6 a 0,9 min** en el resto con cobertura comparable. También registraron más tiempo en movimiento.

El mapa se limita a **54 ciclos largos** de esos dos camiones que regresaron a TAJO JUSTA. Su referencia son **919 ciclos** de la misma ruta, de los mismos dos camiones y con el mismo destino de retorno y umbral de cobertura. Los centros de carguío y descarga se estimaron con lecturas cercanas a los eventos registrados.

![Mapa de paradas tras la salida en vacío. La concentración principal acumula 138 minutos y aparece fuera de los recorridos del grupo de comparación.](figuras/mapa-paradas.svg)

El **68 %** del tiempo a velocidad cero de esos 54 ciclos quedó a más de 500 unidades de ambos centros estimados, medidas en la cuadrícula del archivo. El **29 %** quedó cerca de la descarga y el **3 %** cerca del carguío. La celda con mayor concentración reunió **138 minutos en 11 ciclos**, de ambos camiones y en nueve fechas. Los seis camiones tuvieron lecturas a velocidad cero en esa celda. La cobertura disponible para los otros cuatro es insuficiente para estimar la duración de sus paradas con el mismo criterio.

### Qué se puede ubicar con el mapa

La celda principal tiene centro en **X = 1.525, Y = 25** dentro de la cuadrícula de la exportación. Los valores `x` e `y` del CSV están fuera del rango de un par de latitud y longitud en grados decimales. La exportación no identifica el sistema de referencia de coordenadas ni documenta cómo convertir la cuadrícula a latitud y longitud. Para ubicar la celda en Google Maps se necesita el sistema de referencia y, si la cuadrícula es propia de la mina, su transformación o puntos de control equivalentes en un plano georreferenciado. [Consulta por coordenadas en Google Maps](https://support.google.com/maps/answer/18539) · [Georreferenciación con puntos de control en QGIS](https://docs.qgis.org/4.4/en/docs/user_manual/managing_data_source/georeferencer.html)

El mapa permite comparar la posición de la parada con los recorridos y con los centros estimados de carguío y descarga. La evidencia disponible no identifica un cruce, un punto de servicio, un comercio ni otra causa física. El campo `cota` está vacío en las **1.451.262 lecturas de CA13 y CA23**, por lo que la pendiente en sus trayectorias de entrada y salida queda sin comprobar. Un plano vial de mina con su referencia de coordenadas permitiría comprobar si la celda coincide con un desvío, una zona de espera o un acceso de servicio. La bitácora de despacho permitiría contrastar si esa característica explica las paradas.

## Impacto operativo y verificación en despacho

Al revisar la celda en todos los recorridos, observé **64 tramos de al menos un minuto a velocidad cero después de la salida en vacío**, que sumaron **407 min (6 h 47 min)** en **35 ciclos y 31 turnos afectados**. El promedio fue de **13 minutos-camión por turno afectado**. Otros 31 minutos ocurrieron fuera de los ciclos registrados y quedaron fuera de la estimación.

Convertí el tiempo en equivalentes de carga usando la mediana de duración de otros ciclos del mismo camión, ruta y turno. Algunos grupos de referencia tenían solo dos ciclos. El equivalente expresa tiempo disponible en relación con la duración de un ciclo típico.

| Fracción del tiempo que se recuperaría | Tiempo del mes | Equivalentes de carga en el mes | Por turno afectado |
|---|---:|---:|---:|
| 25 % | 1 h 42 min | 4,7 | 0,15 |
| 50 % | 3 h 24 min | 9,3 | 0,30 |
| 100 % | 6 h 47 min | 18,6 | 0,60 |

El 50 % es un escenario para dimensionar la oportunidad. Las cargas adicionales dependerían de la proporción de paradas evitables, de la disponibilidad del carguío y del tiempo restante en el turno.

**Caso para validar con despacho.** El 23 de agosto, CA13 registró 17,3 minutos consecutivos a velocidad cero desde las 21:29, hora de la exportación, durante el ciclo **2305185**. La siguiente llegada a carguío ocurrió 9,4 minutos después de terminar la parada. Conviene ubicar ese punto en el plano de mina y cruzar el intervalo con el código de demora o la bitácora de despacho. Con ese dato, operaciones puede distinguir una espera necesaria de una demora gestionable y medir los minutos recuperables por turno.

## Qué contrasté y qué queda abierto

- **Mezcla de rutas y turnos.** La concentración del tiempo adicional apareció en ambos turnos al comparar la misma ruta. El patrón de paradas también apareció al comparar por camión dentro del mismo turno y restringir el siguiente carguío a TAJO JUSTA.
- **Carga o descarga como explicación principal.** Los tiempos registrados en esas etapas explicaron una parte menor de la diferencia. La mayor parte quedó entre la salida en vacío y el cierre del ciclo.
- **GPS discontinuo o umbral de velocidad.** Al contar solo pares de lecturas con velocidad exactamente cero y un máximo de cinco segundos entre ellas, la concentración principal se mantuvo. La cobertura limita la inferencia para los demás camiones.
- **Motivo de la parada.** El caudal positivo durante buena parte de las paradas es compatible con un motor en marcha. Las diferencias de escala entre los campos de combustible impiden estimar un volumen confiable. Los archivos del reto disponibles para el análisis no incluyen códigos de demora ni un plano oficial. La función del punto y la fracción recuperable siguen abiertas.

## Reproducir

Con Node.js 24, ejecutar desde la raíz del repositorio. Sustituir `<carpeta-de-exportaciones>` por la carpeta local que contiene `ciclos_202612171428.csv` y `telemetria_202612171428.csv`.

```powershell
node src/gunjop-telemetry.mjs "<carpeta-de-exportaciones>" 10 1
node src/gunjop-telemetry.mjs "<carpeta-de-exportaciones>" 10 1 --spatial
node src/gunjop-telemetry.mjs "<carpeta-de-exportaciones>" 10 1 --hotspot
node src/gunjop-telemetry.mjs "<carpeta-de-exportaciones>" 5 0 --spatial
```

Para regenerar el mapa desde una salida de `--spatial` guardada localmente en `resultado-espacial.json`:

```powershell
node src/gunjop-mapa.mjs resultado-espacial.json > figuras/mapa-paradas.svg
```

Consulta [IA.md](IA.md) para ver qué aportó la IA y cómo se acotaron sus conclusiones.
