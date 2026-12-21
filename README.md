# El pequeño mundo de Pompompurin

Minijuego web 3D de exploración hecho con Three.js, con una aldea de aspecto acuarelado, animaciones y sonido procedural. La pradera se extiende mediante mosaicos con textura continua; los lagos tienen orillas, plantas, peces y un fondo explorable al bucear. Montañas escalables con pinos, aldeanos y vehículos completan el paisaje. No requiere proceso de compilación: todos los archivos que necesita la página están en la raíz del repositorio.

## Publicar con GitHub Pages

En **Settings → Pages**, selecciona **Deploy from a branch**, elige la rama `main` y la carpeta `/(root)`, y guarda. GitHub Pages servirá `index.html` y los recursos del juego desde esta rama.

## Mundo y partida

La aldea muestra la hora y el clima, con un ciclo completo de día y noche de ocho minutos que comienza a las 08:24; el clima también puede cambiar a lluvia o tornado. La sed disminuye gradualmente y se recupera al beber agua. Llena raciones gratis en la fuente de la plaza, el manantial de Fuenteclara o el pozo de la Pradera del Mirador. La comida recupera hambre y, según el plato, algo de vida; los lobos de las montañas pueden herir al jugador.

Explora dos pueblos conectados por caminos, con casas, comercios, faroles, vecinos y fuentes. La sierra tiene 40 cumbres, senderos curvos escalables, pinos, cuevas y cinco minas montañesas con soportes, rieles y vagonetas. Las entradas de cueva se generan fuera de los barrios, asentamientos, caminos y lagos. El mapa de **Aventura** es una ilustración del valle: muestra a Pompompurin y, solo después de aceptar un encargo con Don Tacho, una única marca para el paso actual. No enseña iconos de todos los lugares ni adelanta destinos de misiones futuras; si un encargo no requiere un sitio concreto, no pone una marca.

Las misiones se aceptan y se entregan hablando con Don Tacho. El mapa activa su destino al aceptarlas y lo cambia cuando el siguiente paso requiere otro lugar. El encargo de cristales sigue esta ruta: consigue una pala de madera con Don Tacho o fabrícala con Lina; abre una galería en el **Afloramiento del sendero** y reúne 3 cobres y 1 carbón; lleva esos materiales a Bruno para forjar el pico de cobre; entonces el mapa te guía a una cueva. Recoge 2 cristales y vuelve al mercado para entregar la misión. Las demás misiones aparecen como disponibles o bloqueadas en la bitácora, pero no colocan marcas hasta que se aceptan.

Puedes excavar en distintos puntos del campo. Al completar la primera capa de tierra se abre un hueco visible en el terreno y una galería curva; el hueco, la galería y el progreso de extracción se conservan al guardar y restaurar. La pala de madera ayuda a atravesar la tierra y las galerías permiten extraer piedra y vetas de cobre, hierro o carbón. Hay pilas de leña recogibles en Fuenteclara y el Mirador.

Los oficios permiten convertir esos materiales en mejoras:

- **Don Tacho, comerciante:** vende la pala de madera; las misiones entregadas también dan monedas.
- **Lina, carpintera:** fabrica una pala de madera con 2 maderas y 1 piedra, o una mochila ampliada con 4 maderas, 2 piedras y 4 monedas.
- **Bruno, herrero:** forja un pico de cobre con 3 cobres y 1 carbón; después, un pico de hierro con 4 hierros y 2 carbones. También fabrica un farol de veta con 1 cobre, 1 carbón y 1 cristal.

Los picos mejoran la extracción de las vetas. El farol añade luz al explorar bajo tierra. Materiales, comida y agua usan espacio de mochila; el inventario inferior muestra los recursos disponibles.

## Controles

- **Computadora:** WASD o flechas para moverse, **Mayús** para correr, **J** para saltar y **Espacio** o **E** para excavar, interactuar o bucear según el contexto.
- **Pantalla táctil:** arrastra el joystick para moverte; los botones **Correr** y **Saltar** se suman a **Excavar/Bucear**.
- **Teléfono:** la página pide usar el juego en horizontal.

La partida se autoguarda en el almacenamiento local del navegador. En **Partida → Descargar copia** se obtiene un archivo JSON que puede recuperarse desde **Importar copia**. Se conserva el formato `pompompurin-world-save-v1` y la versión de guardado 1; los minerales, la madera, el farol, los montones de leña, los cambios de las minas y el estado de aceptación de misión son campos opcionales. Las partidas v1 anteriores siguen cargando; si tenían una misión en curso, esta se restaura como aceptada para conservar su progreso. Si se borran los datos del sitio, también se elimina el autoguardado local; conserva el archivo JSON para restaurarlo después.

## Archivos

- `index.html`, `style.css`, `app.js`, `adventure-map.js`, `world.js`, `audio.js`: página, estilos, ilustración dinámica del mapa, lógica del juego y motor procedural de audio.
- `three.module.js`, `GLTFLoader.js`, `BufferGeometryUtils.js`: módulos de Three.js utilizados por la página.
- `pompompurin.glb`: modelo 3D cargado por el juego.
