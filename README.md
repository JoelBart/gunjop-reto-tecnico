# Reto técnico GUNJOP · Acarreo

- [1. Hallazgo principal sobre el retorno en vacío](#1-hallazgo-principal-sobre-el-retorno-en-vacío)
  - [1.1 Guía de nombres y marcas de tiempo](#11-guía-de-nombres-y-marcas-de-tiempo)
- [2. Segundo hallazgo sobre la cobertura de telemetría](#2-segundo-hallazgo-sobre-la-cobertura-de-telemetría)
  - [2.3 Glosario de cobertura](#23-glosario-de-cobertura)
- [3. Seguimiento de la diferencia de tonelaje](#3-seguimiento-de-la-diferencia-de-tonelaje)
  - [3.3 Glosario de tonelaje](#33-glosario-de-tonelaje)
- [4. Obtención y validación de los datos](#4-obtención-y-validación-de-los-datos)
  - [4.3 Glosario de acceso y exportación](#43-glosario-de-acceso-y-exportación)
- [5. Cómo reproducir el análisis](#5-cómo-reproducir-el-análisis)
  - [5.1 Glosario de parámetros y archivos](#51-glosario-de-parámetros-y-archivos)
- [6. Conclusión y próximos pasos](#6-conclusión-y-próximos-pasos)

## 1. Hallazgo principal sobre el retorno en vacío

**En la ruta de mayor volumen, cerca de nueve de cada diez minutos adicionales de los ciclos más largos se acumulan después de la salida en vacío.** La telemetría permitió localizar una parada recurrente y medir **6 h 47 min** detenidos en ese punto durante retornos de dos camiones en varias rutas. El mapa y los registros por ciclo permiten a despacho verificar qué ocurrió allí y separar las esperas necesarias de las demoras que se pueden reducir.

### 1.1 Guía de nombres y marcas de tiempo

En **TAJO JUSTA → BOT-700-DES_RAM_S**, la flecha indica el recorrido con carga, desde el punto de carguío hasta el de descarga. El retorno en vacío empieza después de la descarga.

| Etiqueta del archivo | Cómo se usa en este análisis |
|---|---|
| Ciclo de acarreo | Un viaje de un camión tal como se registra en `ciclos`. Se mide desde `llega_carguio` hasta `fin` e incluye el carguío, el traslado con carga, la descarga y el intervalo de retorno en vacío. |
| `TAJO JUSTA` | Nombre registrado del área de carguío de la ruta analizada. |
| `BOT-700-DES_RAM_S` | Código registrado del punto de descarga de esa ruta. |
| `llega_carguio` | Hora en que el camión llega al punto de carguío. |
| `sale_cargado` | Hora en que el camión sale del carguío con material. |
| `llega_descarga` | Hora en que el camión llega al punto de descarga. |
| `sale_vacio` | Hora en que el camión sale vacío del punto de descarga. Marca el inicio del intervalo de retorno analizado. |
| `fin` | Hora de cierre registrada para el ciclo. En la mayoría de los casos coincide con la siguiente llegada a carguío del mismo camión, según la comprobación de la sección 1.2. |
| Celda del mapa | Área de 50 × 50 unidades en la cuadrícula de la exportación. Agrupa lecturas cercanas y acumula los minutos a velocidad cero observados dentro de ella. |
| Sistema de referencia de coordenadas | Información necesaria para ubicar la cuadrícula respecto de la Tierra. La exportación no indica cuál se usó. |
| `cota` | Campo de elevación en la telemetría. Está vacío para CA13 y CA23. |
| Minuto-camión | Un minuto de tiempo de un camión. Diez minutos de parada de dos camiones suman veinte minutos-camión. |
| Equivalente de carga | Tiempo recuperable dividido entre la duración de un ciclo comparable. Expresa capacidad teórica de acarreo. |

### 1.2 Dónde se alargan los ciclos

Analicé 8.747 ciclos de seis camiones del 15 de agosto al 14 de septiembre de 2026. En la ruta **TAJO JUSTA → BOT-700-DES_RAM_S**, comparé el 10 % de ciclos más largos con el resto dentro de cada turno.

| Turno | Ciclos largos / resto | Ciclo medio, largos / resto | Minutos adicionales entre `sale_vacio` y `fin` | Parte del tiempo adicional |
|---|---:|---:|---:|---:|
| A | 190 / 1.709 | 43,8 / 18,9 min | 22,3 min | 89 % |
| B | 222 / 1.993 | 44,3 / 19,4 min | 23,1 min | 93 % |

Para interpretar `fin`, ordené los ciclos por camión. En **8.655 de 8.741** ciclos con un registro siguiente, `fin` coincidió al milisegundo con el siguiente `llega_carguio`. El patrón respalda leerlo como llegada al siguiente carguío en la mayoría de los casos. La definición formal del campo queda por confirmar.

### 1.3 Dónde se concentran las paradas

El script procesó las **2.261.686 lecturas de los seis camiones** y las ordenó para cruzarlas con los ciclos por camión y hora. Para estimar duración, traté como observados los intervalos entre lecturas separadas por hasta 10 segundos. Solo **65 de los 412 ciclos largos** tuvieron al menos 90 % de cobertura entre `sale_vacio` y `fin`, todos de CA13 y CA23. En ese subconjunto, los ciclos largos registraron **10,5 a 12,0 min a velocidad cero** por turno, frente a **0,6 a 0,9 min** en el resto con cobertura comparable. También registraron más tiempo en movimiento.

El mapa se limita a **54 ciclos largos** de esos dos camiones que regresaron a TAJO JUSTA. Su referencia son **919 ciclos** de la misma ruta, de los mismos dos camiones y con el mismo destino de retorno y umbral de cobertura. Los centros de carguío y descarga se estimaron con lecturas cercanas a los eventos registrados.

![Mapa de paradas tras la salida en vacío. La concentración principal acumula 138 minutos y aparece fuera de los recorridos del grupo de comparación.](figuras/mapa-paradas.svg)

El **68 %** del tiempo a velocidad cero de esos 54 ciclos quedó a más de 500 unidades de ambos centros estimados, medidas en la cuadrícula del archivo. El **29 %** quedó cerca de la descarga y el **3 %** cerca del carguío. La celda con mayor concentración reunió **138 minutos en 11 ciclos**, de ambos camiones y en nueve fechas. Los seis camiones tuvieron lecturas a velocidad cero en esa celda. La cobertura disponible para los otros cuatro es insuficiente para estimar la duración de sus paradas con el mismo criterio.

### 1.4 Qué se puede ubicar con el mapa

La celda principal tiene centro en **X = 1.525, Y = 25** dentro de la cuadrícula de la exportación. Los valores `x` e `y` del CSV están fuera del rango de un par de latitud y longitud en grados decimales. La exportación no identifica el sistema de referencia de coordenadas ni documenta cómo convertir la cuadrícula a latitud y longitud. Para ubicar la celda en Google Maps se necesita el sistema de referencia y, si la cuadrícula es propia de la mina, su transformación o puntos de control equivalentes en un plano georreferenciado. [Consulta por coordenadas en Google Maps](https://support.google.com/maps/answer/18539) · [Georreferenciación con puntos de control en QGIS](https://docs.qgis.org/4.4/en/docs/user_manual/managing_data_source/georeferencer.html)

El mapa permite comparar la posición de la parada con los recorridos y con los centros estimados de carguío y descarga. La evidencia disponible no identifica un cruce, un punto de servicio, un comercio ni otra causa física. El campo `cota` está vacío en las **1.451.262 lecturas de CA13 y CA23**, por lo que la pendiente en sus trayectorias de entrada y salida queda sin comprobar. Un plano vial de mina con su referencia de coordenadas permitiría comprobar si la celda coincide con un desvío, una zona de espera o un acceso de servicio. La bitácora de despacho permitiría contrastar si esa característica explica las paradas.

### 1.5 Impacto operativo

Al revisar la celda en todos los recorridos, observé **64 tramos de al menos un minuto a velocidad cero después de la salida en vacío**, que sumaron **407 min (6 h 47 min)** en **35 ciclos y 31 turnos afectados**. El promedio fue de **13 minutos-camión por turno afectado**. Otros 31 minutos ocurrieron fuera de los ciclos registrados y quedaron fuera de la estimación.

Convertí el tiempo en equivalentes de carga usando la mediana de duración de otros ciclos del mismo camión, ruta y turno. Algunos grupos de referencia tenían solo dos ciclos. El equivalente expresa tiempo disponible en relación con la duración de un ciclo típico.

| Fracción del tiempo que se recuperaría | Tiempo del mes | Equivalentes de carga en el mes | Por turno afectado |
|---|---:|---:|---:|
| 25 % | 1 h 42 min | 4,7 | 0,15 |
| 50 % | 3 h 24 min | 9,3 | 0,30 |
| 100 % | 6 h 47 min | 18,6 | 0,60 |

El 50 % es un escenario para dimensionar la oportunidad. Las cargas adicionales dependerían de la proporción de paradas evitables, de la disponibilidad del carguío y del tiempo restante en el turno.

### 1.6 Caso para validar con despacho

El **23 de agosto de 2026**, el camión **CA13** registró **17,3 minutos consecutivos a velocidad cero** entre las **21:29:14.433 y las 21:46:30.076**, hora registrada. El ciclo **`2305185`**, del **turno B**, figura asignado a **Pedro Cruz Medina**. La siguiente llegada a carguío ocurrió 9,4 minutos después de terminar la parada. Conviene ubicar ese punto en el plano de mina, cruzar el intervalo con el código de demora o la bitácora de despacho y consultar al operador asignado. Con ese dato, operaciones puede distinguir una espera necesaria de una demora gestionable y medir los minutos recuperables por turno.

### 1.7 Qué contrasté y qué queda abierto

- **Mezcla de rutas y turnos.** La concentración del tiempo adicional apareció en ambos turnos al comparar la misma ruta. El patrón de paradas también apareció al comparar por camión dentro del mismo turno y restringir el siguiente carguío a TAJO JUSTA.
- **Carga o descarga como explicación principal.** Los tiempos registrados en esas etapas explicaron una parte menor de la diferencia. La mayor parte quedó entre la salida en vacío y el cierre del ciclo.
- **GPS discontinuo o umbral de velocidad.** Al contar solo pares de lecturas con velocidad exactamente cero y un máximo de cinco segundos entre ellas, la concentración principal se mantuvo. La cobertura limita la inferencia para los demás camiones.
- **Motivo de la parada.** El caudal positivo durante buena parte de las paradas es compatible con un motor en marcha. Las diferencias de escala entre los campos de combustible impiden estimar un volumen confiable. Los archivos del reto disponibles para el análisis no incluyen códigos de demora ni un plano oficial. La función del punto y la fracción recuperable siguen abiertas.

## 2. Segundo hallazgo sobre la cobertura de telemetría

**El análisis de paradas con resolución de 10 segundos solo pudo cubrir adecuadamente 65 de los 412 retornos largos de la ruta principal.** La auditoría volvió a medir la cobertura de cada retorno entre `sale_vacio` y `fin`. Para cada umbral de separación entre lecturas, contó los ciclos con al menos el 90 % del tiempo cubierto. También contó los retornos que carecían de muestras.

### 2.1 Cobertura por camión e intervalo entre lecturas

| Camión | Retornos largos | Sin lecturas | ≥90 % cubierto con 10 s | Con 30 s | Con 60 s |
|---|---:|---:|---:|---:|---:|
| CA01 | 65 | 6 | 0 | 59 | 59 |
| CA03 | 82 | 31 | 0 | 19 | 22 |
| CA04 | 79 | 0 | 0 | 76 | 77 |
| CA13 | 76 | 11 | 34 | 39 | 45 |
| CA23 | 48 | 2 | 31 | 33 | 33 |
| CA24 | 62 | 1 | 0 | 59 | 61 |
| **Total** | **412** | **51** | **65** | **285** | **297** |

El umbral de 30 segundos recupera cobertura para seguir recorridos de CA01, CA04 y CA24 a menor resolución. Deja abierta la posibilidad de movimiento entre muestras, por lo que las estimaciones de parada mantienen el límite de 10 segundos. **CA03 es la prioridad para revisar la captura**. Tiene 31 retornos largos sin lecturas y sigue con solo 22 de 82 retornos cubiertos al 90 % incluso con 60 segundos entre muestras.

### 2.2 Caso verificado en la base de datos

El 19 de agosto de 2026, el retorno en vacío del camión **CA03**, ciclo **2297901**, **turno B**, con **Daniel Benites Espinoza** como operador asignado, duró **32 min 29 s**. Entre **06:26:27.875 y 06:58:57.127**, hora registrada, se encontraron **cero lecturas** tanto en el CSV como en `public.telemetria`, al consultar el identificador `CA-03`. Por tanto, para este ciclo la brecha ya está presente en la tabla de origen consultada.

![Consulta en DBeaver para CA03, ciclo 2297901. El resultado muestra cero lecturas durante el retorno en vacío.](figuras/ca03-verificacion-postgresql.png)

En PostgreSQL y en el CSV, la última lectura de CA03 antes del retorno fue el **18 de agosto a las 22:46:48** y la primera posterior fue el **19 de agosto a las 21:01:38**, en la hora registrada. Entre ambas pasan **22 h 14 min 50 s sin lecturas de CA03**. El retorno del ciclo `2297901` cae dentro de ese intervalo.

![Consulta en DBeaver que confirma las lecturas anterior y posterior a la brecha de CA03 en PostgreSQL.](figuras/ca03-limites-brecha-postgresql.png)

En ese mismo intervalo, los **otros cinco camiones** sumaron **88.751 lecturas** en PostgreSQL. Los conteos por camión también coinciden con el CSV. Esto descarta un silencio de toda la flota durante las 22 h 14 min 50 s. [Consulta y conteos por camión en DBeaver](figuras/ca03-comparacion-flota-postgresql.png).

La causa de la brecha de CA03 sigue abierta. Si están disponibles, conviene contrastar las marcas con registros del dispositivo y de recepción de telemetría. La auditoría `--coverage` devuelve métricas por camión y otros intervalos para repetir la comprobación.

### 2.3 Glosario de cobertura

| Etiqueta | Cómo leerla |
|---|---|
| Retornos largos | Retornos del 10 % de ciclos con mayor duración total de la ruta analizada, seleccionados por separado en cada turno. |
| Sin lecturas | Retornos sin ningún registro de telemetría dentro del intervalo analizado. |
| ≥90 % cubierto | Número de retornos en los que los intervalos entre lecturas válidas cubren al menos el 90 % del tiempo de retorno. |
| 10 s, 30 s y 60 s | Separación máxima admitida entre dos lecturas consecutivas para contar el intervalo entre ellas como cubierto. |
| `--coverage` | Modo que genera la auditoría de cobertura por camión y señala ventanas para verificar en la base. |

## 3. Seguimiento de la diferencia de tonelaje

### 3.1 Diferencia observada

Entre **8.655 ciclos** con ambos valores positivos, `toneladas_reales` fue mayor que `toneladas` en **8.262 ciclos (95,5 %)** y menor en **393 (4,5 %)**. La diferencia mediana por ciclo fue **+24,97 unidades del campo**. Los percentiles 10 y 90 de `toneladas` fueron **210,05 y 213,55**. En `toneladas_reales` fueron **223,0 y 248,7**. El primer campo está mucho más concentrado y el patrón se repite en los seis camiones.

### 3.2 Hipótesis y verificación de los pesajes

Una hipótesis es que `toneladas` represente un valor de referencia o una estimación de despacho y `toneladas_reales` una medición por viaje. Otra posibilidad es que los dos valores provengan de fuentes o procesos de ajuste distintos. El nombre y la distribución de los campos, por sí solos, dejan abiertas ambas interpretaciones. [Referencia sobre carga objetivo y validación de pesaje a bordo en minería](https://www.cat.com/en_US/blog/mining/articles/scale-studies.html)

Si `toneladas_reales` es un pesaje confiable de la carga transportada y `toneladas` es el valor registrado para esa misma carga, la diferencia positiva sería compatible con **subregistro**. Si ambos campos provienen de instrumentos que pesan la misma carga, conviene comprobar si existe un **sesgo de medición** y verificar la calibración contra una balanza de referencia. Una **posible pérdida de material durante el traslado** solo se puede investigar con pesajes comparables del mismo viaje al salir del carguío y al llegar a la descarga. Una diferencia en ese sentido sería un indicio que habría que validar con los registros del viaje.

Consulté los comentarios de las columnas `toneladas` y `toneladas_reales` de `public.ciclos` en PostgreSQL. Ambas descripciones devolvieron `NULL`. La consulta deja sin resolver la definición, la unidad, la fuente y el momento de captura de cada campo. [Consulta y resultado en DBeaver](figuras/toneladas-comentarios-postgresql.png).

El siguiente paso es confirmar esos cuatro datos con el diccionario de datos o con el equipo responsable de los pesajes. Después se pueden cotejar ciclos con diferencias positivas y negativas contra los comprobantes originales, verificando la tara y el punto de pesaje. Hasta entonces, el impacto operativo se expresa en minutos y equivalentes de carga. Quedan sin verificar el tonelaje recuperable, una posible sobrecarga y la pérdida física de material.

### 3.3 Glosario de tonelaje

| Etiqueta | Cómo leerla |
|---|---|
| `toneladas` y `toneladas_reales` | Campos de tonelaje por ciclo. Su definición, unidad y fuente exactas quedan por confirmar. |
| Diferencia por ciclo | Resultado de restar `toneladas` a `toneladas_reales` cuando ambos valores son positivos. |
| Percentiles 10 y 90 | Valores que delimitan aproximadamente el 80 % central de las observaciones. |
| Tara | Peso del vehículo sin la carga transportada. Sirve para calcular el peso de la carga a partir de un pesaje bruto. |
| `--tonnage` | Modo que resume las diferencias entre ambos campos para toda la flota y por camión. |

## 4. Obtención y validación de los datos

### 4.1 Conexión y confirmación del motor

El correo del reto incluía los datos de acceso, pero omitía el motor y el puerto de base de datos. En DBeaver Community probé MySQL en el puerto 3306 y PostgreSQL en el 5432. Ambas conexiones directas agotaron el tiempo de espera. El puerto 22 respondía como SSH. Al usarlo inicialmente con el controlador de MySQL, DBeaver reportó un error de tamaño de paquete porque esperaba el protocolo de MySQL.

El túnel integrado de DBeaver agotó el tiempo de espera. Inicié sesión con OpenSSH de Windows usando las credenciales del reto. En el servidor, `ss -ltn` mostró un servicio escuchando en `127.0.0.1:5432`. Abrí un túnel SSH que reenviaba el puerto local 15432 de la laptop a ese puerto del servidor. DBeaver se conectó al extremo local con el controlador de PostgreSQL y confirmó la versión **15.20**.

### 4.2 Exportación y revisión local

Exporté `public.ciclos` y `public.telemetria` a CSV desde DBeaver en la laptop de trabajo. Después copié ambas exportaciones a la laptop personal y ejecuté el análisis con Node.js sobre los CSV originales. Así pude leer el archivo de telemetría completo, que supera el límite de filas de una hoja de Excel.

La consulta a `information_schema.tables`, fuera de los esquemas de sistema, devolvió únicamente `public.ciclos` y `public.telemetria` para la cuenta del reto. La búsqueda no encontró tablas ni vistas adicionales de despacho, pesaje o diagnóstico de telemetría entre los objetos que muestra esa consulta. [Inventario en DBeaver](figuras/inventario-tablas-postgresql.png).

| Exportación | Filas de datos leídas | Columnas | Tamaño |
|---|---:|---:|---:|
| `ciclos` | 8.747 | 15 | 1.885.842 bytes |
| `telemetria` | 2.261.686 | 9 | 166.309.396 bytes |

Una segunda lectura recorrió ambos archivos hasta el final y verificó que cada registro tuviera el número esperado de campos. Los conteos de los CSV coincidieron con `COUNT(*)` en PostgreSQL, con **8.747 filas** en `public.ciclos` y **2.261.686 filas** en `public.telemetria`. Esta comprobación valida el total de filas de cada exportación. [Conteo en DBeaver](figuras/conteo-filas-postgresql.png).

La dirección remota, las credenciales y los archivos exportados se conservan fuera del repositorio.

### 4.3 Glosario de acceso y exportación

| Etiqueta | Cómo se usa |
|---|---|
| DBeaver y PostgreSQL | DBeaver es el cliente con el que se consultó y exportó la información. PostgreSQL es el motor de la base de datos del reto. |
| Túnel SSH | Conexión cifrada que permitió reenviar el tráfico de DBeaver desde la laptop hasta el puerto de la base de datos en el servidor. |
| `127.0.0.1` | Dirección que apunta al mismo equipo desde el que se usa. DBeaver se conectó al extremo del túnel en la laptop. |
| `public.ciclos` y `public.telemetria` | Tablas del esquema `public` con los registros de los viajes y las lecturas del camión, respectivamente. |
| CSV | Archivo de texto tabular usado para exportar y analizar los registros localmente. |
| `COUNT(*)` | Función SQL que cuenta filas. Permite cotejar el total de la base con las filas exportadas. |

## 5. Cómo reproducir el análisis

Estos comandos permiten volver a calcular los resultados del README y regenerar el mapa a partir de los CSV originales del reto. El mapa ya se puede ver en la sección 1.3.

Con Node.js 24, ejecutar desde la raíz del repositorio. Sustituir `<carpeta-de-exportaciones>` por la carpeta local que contiene `ciclos_202612171428.csv` y `telemetria_202612171428.csv`.

```powershell
node src/gunjop-telemetry.mjs "<carpeta-de-exportaciones>" 10 1
node src/gunjop-telemetry.mjs "<carpeta-de-exportaciones>" 10 1 --spatial
node src/gunjop-telemetry.mjs "<carpeta-de-exportaciones>" 10 1 --hotspot
node src/gunjop-telemetry.mjs "<carpeta-de-exportaciones>" 5 0 --spatial
node src/gunjop-telemetry.mjs "<carpeta-de-exportaciones>" 10 1 --coverage
node src/gunjop-telemetry.mjs "<carpeta-de-exportaciones>" 10 1 --tonnage
```

Para regenerar el mapa, guardar el resumen espacial en un archivo local y usarlo para crear la figura.

```powershell
node src/gunjop-telemetry.mjs "<carpeta-de-exportaciones>" 10 1 --spatial | Set-Content -LiteralPath resultado-espacial.json -Encoding utf8
node src/gunjop-mapa.mjs resultado-espacial.json | Set-Content -LiteralPath figuras/mapa-paradas.svg -Encoding utf8
```

### 5.1 Glosario de parámetros y archivos

| Etiqueta | Cómo se usa |
|---|---|
| `<carpeta-de-exportaciones>` | Ruta local de la carpeta que contiene los dos archivos del reto. |
| `10 1` o `5 0` | El primer número fija el máximo de segundos entre lecturas. El segundo fija el umbral de velocidad baja en la unidad registrada por el archivo. |
| `--spatial` | Genera los resúmenes espaciales por celda que se usan para dibujar el mapa. |
| `--hotspot` | Examina las paradas en la celda principal y estima el tiempo recuperable bajo distintos escenarios. |
| `resultado-espacial.json` | Resultado de guardar localmente la salida de `--spatial` para regenerar el mapa. |

Consulta [IA.md](IA.md) para ver qué aportó la IA y cómo se acotaron sus conclusiones.

## 6. Conclusión y próximos pasos

La prioridad es verificar la causa de las paradas recurrentes en el retorno en vacío. En la ruta principal, esa etapa concentró entre **89 % y 93 % del tiempo adicional** de los ciclos más largos, según el turno. El punto identificado acumuló **6 h 47 min a velocidad cero** en los retornos analizados de varias rutas. La parte de ese tiempo que operaciones podría recuperar depende de la causa de las detenciones.

1. **Despacho y operaciones.** Ubicar el punto **X 1525, Y 25** en el plano de mina con la misma cuadrícula que la telemetría. Revisar la bitácora del **23 de agosto de 2026, entre las 21:29:14 y las 21:46:30**, hora registrada. El caso corresponde al **camión CA13, ciclo `2305185`, turno B**, con **Pedro Cruz Medina** como operador asignado. Contrastar su relato con el código de demora y verificar si el mismo motivo aparece en otros ciclos de ese punto. [Caso para validar con despacho](#16-caso-para-validar-con-despacho).
2. **Telemetría.** Revisar los registros del dispositivo y de recepción de **CA03** entre el **18 de agosto a las 22:46:48** y el **19 de agosto a las 21:01:38**, incluida la ventana del ciclo **`2297901`**. Confirmar si hubo pérdida de captura, transmisión o ingreso de datos. Los otros cinco camiones sí registraron lecturas durante el intervalo. [Verificación en PostgreSQL](#22-caso-verificado-en-la-base-de-datos).
3. **Pesaje.** Confirmar la definición, unidad, fuente y punto de medición de `toneladas` y `toneladas_reales`. Comparar ciclos con diferencias positivas y negativas con los comprobantes originales y revisar la tara. Esa comparación permitirá saber si la diferencia responde a la definición de los campos o si corresponde investigar el sistema de pesaje. [Hipótesis y verificación de los pesajes](#32-hipótesis-y-verificación-de-los-pesajes).
