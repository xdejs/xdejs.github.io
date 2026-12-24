# Aztergela

Aplicación de estudio en euskera. Las preguntas se extraen sin reemplazo de cada parte y se mezclan antes de presentarse. Usa JavaScript y SVG locales, sin servicios de seguimiento ni dependencias de red externas.

## En el Mac y en el iPhone

- Para probarla en el Mac, abre la copia autónoma Aztergela.html en un navegador con IndexedDB. El HTML se genera desde esta carpeta con `node dev/portable.cjs`. Es una instantánea del banco. Su almacenamiento es independiente de la web publicada.
- Para publicar por primera vez, abre Publicar.command en el Mac desde esta carpeta. También puedes ejecutar `zsh Publicar.command` dentro de ella. El asistente utiliza Git, GitHub CLI y tu cuenta. Te muestra el destino antes de publicar y solo continúa si escribes **s**. Crea un repositorio público llamado aztergela y habilita Pages. Se suben exclusivamente los recursos de la aplicación, incluido el JSON original bilingüe. Si el repositorio ya existe el asistente se detiene.
- Alternativa manual en GitHub: crea un repositorio público y sube a la raíz todos los archivos de la aplicación, desde index.html hasta los iconos y preguntas.json. Puedes omitir dev, README.md y Publicar.command. En Settings → Pages selecciona Deploy from a branch, main y / (root). Guarda y abre la dirección que indique GitHub.
- En el iPhone abre esa dirección en Safari. Pulsa Compartir → Añadir a pantalla de inicio. Activa Abrir como app web si aparece. Abre el icono con conexión la primera vez, deja que termine de cargar y comprueba la reapertura en modo avión antes de depender de él. Si lo has usado antes en el navegador, pasa tu progreso mediante una copia si fuera necesario.

## Sesiones y copias

**Entrenamendua** permite elegir entre 5 y 100 preguntas de una en una. La proporción inicial es del 20 % general y 80 % específica. Se redondea al entero más próximo el número de generales y se asigna el resto a específicas. Si faltan preguntas, la otra parte completa el entrenamiento. Antes de empezar se muestra la composición efectiva. El tamaño y la proporción preferidos se conservan en este navegador.

**Simulakroa** admite de 10 a 100 preguntas en múltiplos de 10, con un 30 % general y un 70 % específica. Usa muestreo uniforme dentro de cada parte. Si faltan preguntas se muestra cuántas y se desactiva el inicio. Con las 151 preguntas específicas y 345 generales actuales se pueden realizar simulacros de hasta 100 preguntas. Ambas modalidades actualizan los pesos del entrenamiento.

**Estatistikak** permite elegir modalidad y parte. Cada examen se puntúa como 100 × (aciertos − errores / 3) / número de preguntas. El umbral del 65 % se compara sin redondear. Las puntuaciones negativas se conservan. Al filtrar por parte, tanto el numerador como el denominador se restringen a las preguntas de esa parte. Se omiten los exámenes que no la incluyeron. Los filtros de 20 y 50 se aplican después de esa selección. La media da a cada examen el mismo peso. Las puntuaciones de historiales antiguos se recalculan a partir de las claves y respuestas guardadas. Se conserva la parte de cada pregunta en las nuevas sesiones. Las originales sin clasificación se consideran generales.

Toca de nuevo una respuesta para dejarla en blanco. La X guarda la posición. Al finalizar, la calificación queda guardada y oculta hasta completar la revisión. Descartar un examen sin entregar conserva los pesos anteriores. Restablecer los pesos conserva el historial. En la parte inferior de Estatistikak, pulsa Estatistikak berrezarri y confirma con Ezabatu para borrar el historial de ambas modalidades. Se conservan los pesos y cualquier sesión en curso, incluida una revisión pendiente. Si quieres poder recuperar el historial, exporta una copia antes de borrarlo.

En Ezarpenak → Datuak esportatu, guarda el JSON en Archivos. La opción Datuak inportatu comprueba el archivo y pide confirmación antes de reemplazar los datos. No hay sincronización automática. Exporta antes de borrar datos, cambiar de dispositivo, navegador o dirección. Nunca subas las copias al repositorio.

## Añadir preguntas y exámenes

Edita preguntas.json en el repositorio publicado. Añade objetos a la lista preguntas, conservando los anteriores y sus identificadores. Para otra convocatoria, elige un prefijo propio. No reutilices el identificador de una pregunta distinta. El campo eu.contexto es opcional y permite adjuntar un supuesto necesario para entender el enunciado.

```json
{
  "id": "estadistika-2026-001",
  "anulada": false,
  "correcta": "B",
  "eu": {
    "pregunta": "Zein da 2, 4 eta 6 balioen batezbesteko aritmetikoa?",
    "opciones": {"A": "2", "B": "4", "C": "6", "D": "12"},
    "explicacion": "Hiru balioen batura 12 da. Hiru balio daudenez, batezbestekoa 12 / 3 = 4 da."
  }
}
```

La web filtra las anuladas y las que no tienen versión eu. Si coinciden el texto y las cuatro opciones cuenta solo la primera. Indica general o especifica en el campo parte. Los campos eu.explicacion, referencia y url son opcionales. Se da prioridad a eu.referencia si está presente. Solo se muestra la explicación durante la corrección. La versión actual incluye 45 generales históricas sin explicación, 300 generales con justificaciones traducidas del CSV de validación, una específica sobre la media ponderada y 150 específicas de los temas 1–3 con explicación y referencia. Las 150 nuevas han pasado una segunda revisión interna de contenido. En las 300 generales se comprobó el emparejamiento con el CSV, sin volver a auditar la vigencia normativa.

Las preguntas nuevas empiezan con peso 1. Los exámenes ya entregados conservan su propio solucionario. La cobertura se calcula sobre el banco actual. Cierra y abre la app con conexión tras actualizar el JSON. Para cambios de código o recursos, incrementa también la versión de caché en sw.js.

## Verificación

Desde esta carpeta ejecuta `node dev/pruebas.cjs` para comprobar los sorteos, las notas, las sesiones, los gráficos y la validación. Estas pruebas usan dobles de interfaz, almacenamiento y caché. No sustituyen la comprobación en Safari. Para servir la carpeta localmente se puede usar `python3 -m http.server 8080 --bind 127.0.0.1` y abrir http://localhost:8080/.

Ejecuta `node dev/simulacion.cjs` para repetir la simulación con el tamaño del banco actual y semilla fija. El archivo dev/simulacion.txt contiene los resultados iniciales.

## Elección de parámetros

Se ensayaron seis ajustes, incluido el uniforme, sobre 88 y 400 ítems. Para cada ajuste se generaron 200 series de 24 y 108 tests respectivamente, 158.400 tests en total. Cada ítem pertenece a uno de tres niveles con probabilidades de acierto del 85 %, 65 % o 35 %. Se deja en blanco el 10 % en todos los niveles. Las respuestas son sintéticas y no modelan aprendizaje real.

La regla elegida reduce en un 20 % la distancia del peso a 1 después de generar el examen. Al entregar multiplica el peso relajado por 0,60 al acertar, 2,50 al fallar, 1,40 al omitir y 1 si no se seleccionó. Acota el resultado entre 0,25 y 4. La extracción usa tiempos exponenciales independientes de tasa igual al peso y toma los menores hasta completar el cupo de cada parte. Esto equivale a elegir secuencialmente en proporción a los pesos restantes.

En 88 ítems la regla inicial conserva el 98,81 % de cobertura media tras 12 tests y repite en el siguiente el 67,86 % de los fallos, el 49,40 % de los blancos y el 25,05 % de los aciertos. En 400 ítems alcanza el 98 % de cobertura tras 54 tests. Se mantiene frente a la variante intensa por su menor concentración en fallos y blancos y su cobertura superior con 400 ítems. La variante suave repite solo el 58 % de los fallos en el banco inicial. No se pretende demostrar una tasa óptima de aprendizaje.
