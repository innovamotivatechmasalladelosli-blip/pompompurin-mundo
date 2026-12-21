# El pequeño mundo de Pompompurin

Minijuego web 3D de exploración hecho con Three.js, con una aldea de aspecto acuarelado, animaciones y sonido procedural. La pradera se extiende mediante mosaicos con textura continua; los lagos tienen orillas, plantas, peces y un fondo que puede explorarse al bucear. Montañas, árboles, aldeanos y vehículos completan el paisaje. No requiere proceso de compilación: todos los archivos que necesita la página están en la raíz del repositorio.

## Publicar con GitHub Pages

En **Settings → Pages**, selecciona **Deploy from a branch**, elige la rama `main` y la carpeta `/(root)`, y guarda. GitHub Pages servirá `index.html` y los recursos del juego desde esta rama.

## Mundo y partida

La aldea muestra la hora y el clima, con un ciclo completo de día y noche de ocho minutos que comienza a las 08:24; el clima también puede cambiar a lluvia o tornado. La sed disminuye gradualmente y se recupera al beber agua. Llena raciones gratis en la fuente de la plaza, el manantial de Fuenteclara o el pozo de la Pradera del Mirador; el agua ocupa espacio en la mochila. La comida permite recuperar hambre y, según el plato, algo de vida; los lobos de las montañas pueden herir al jugador. La lluvia y los tornados son eventos ambientales sin daño.

La exploración incluye carrera, salto, nado y buceo. La sierra tiene 40 cumbres con senderos curvos escalables, pinos, cuevas y cinco entradas de mina montañesa con soportes de madera, rieles y vagoneta. También se puede abrir una galería excavando en distintos puntos. Fuenteclara, al oeste, y la Pradera del Mirador, al este, amplían la aldea con calles conectadas, casas, faroles, flores, agua y vecinos propios; el mapa marca sus pueblos y fuentes. Hay colisiones con edificios, vehículos, árboles, montañas, elementos de la orilla y aldeanos; durante un salto alto se puede pasar por encima de los aldeanos. La cámara recorta su brazo al encontrar una estructura, sin volverla transparente.

En **Cocina de Tita**, en el sector oeste del pueblo, se compran manzanas, pan de miel y pudín con las monedas ganadas en las misiones. Al tocar una casilla de comida del inventario, el personaje la consume y el HUD actualiza el hambre y, cuando corresponde, la vida. Toca la casilla azul de agua para beber y recuperar sed. Comida, agua y materiales ocupan espacio de mochila.

## Controles

- **Computadora:** WASD o flechas para moverse, **Mayús** para correr, **J** para saltar y **Espacio** o **E** para escarbar o sumergirse.
- **Pantalla táctil:** arrastra el joystick para moverte; los botones **Correr** y **Saltar** se suman a **Escarbar/Bucear**. Correr permanece activa hasta volver a tocar el botón y se desactiva al entrar al agua.
- **Teléfono:** la página pide usar el juego en horizontal.

La partida se autoguarda en el almacenamiento local del navegador. En **Partida → Descargar copia** se obtiene un archivo JSON que puede recuperarse desde **Importar copia**. Las partidas v1 anteriores siguen siendo compatibles: los nuevos datos de comida, agua y minas se inicializan con valores predeterminados cuando faltan. Si se borran los datos del sitio, también se elimina el autoguardado local; conserva el archivo JSON para restaurarlo después.

## Archivos

- `index.html`, `style.css`, `app.js`, `world.js`, `audio.js`: página, estilos, lógica del juego y motor procedural de audio.
- `three.module.js`, `GLTFLoader.js`, `BufferGeometryUtils.js`: módulos de Three.js utilizados por la página.
- `pompompurin.glb`: modelo 3D cargado por el juego.
