# El pequeño mundo de Pompompurin

Minijuego web 3D de exploración hecho con Three.js, con una aldea de aspecto acuarelado, animaciones y sonido procedural. La pradera se extiende mediante mosaicos con textura continua; los lagos tienen orillas, plantas, peces y un fondo que puede explorarse al bucear. Montañas, árboles, aldeanos y vehículos completan el paisaje. No requiere proceso de compilación: todos los archivos que necesita la página están en la raíz del repositorio.

## Publicar con GitHub Pages

En **Settings → Pages**, selecciona **Deploy from a branch**, elige la rama `main` y la carpeta `/(root)`, y guarda. GitHub Pages servirá `index.html` y los recursos del juego desde esta rama.

## Mundo y partida

La aldea muestra la hora y el clima, con un ciclo completo de día y noche de ocho minutos que comienza a las 08:24; el clima también puede cambiar a lluvia o tornado. La comida permite recuperar hambre y, según el plato, algo de vida; los lobos de las montañas pueden herir al jugador. La sed sigue siendo un indicador visual. La lluvia y los tornados son eventos ambientales sin daño.

La exploración incluye carrera, salto, nado y buceo. La sierra ahora tiene 36 cumbres con senderos curvos escalables, pinos, cuevas y cinco entradas de mina montañesa con soportes de madera, rieles y vagoneta. También se puede abrir una galería excavando en distintos puntos. El mapa señala las minas, al vendedor de comida y a los animales. Hay colisiones con edificios, vehículos, árboles, montañas, elementos de la orilla y aldeanos; durante un salto alto se puede pasar por encima de los aldeanos.

En **Cocina de Tita**, en el sector oeste del pueblo, se compran manzanas, pan de miel y pudín con las monedas ganadas en las misiones. Al tocar una casilla de comida del inventario, el personaje la consume y el HUD actualiza el hambre y, cuando corresponde, la vida. La comida ocupa espacio de mochila igual que los materiales.

## Controles

- **Computadora:** WASD o flechas para moverse, **Mayús** para correr, **J** para saltar y **Espacio** o **E** para escarbar o sumergirse.
- **Pantalla táctil:** arrastra el joystick para moverte; los botones **Correr** y **Saltar** se suman a **Escarbar/Bucear**. Correr permanece activa hasta volver a tocar el botón y se desactiva al entrar al agua.
- **Teléfono:** la página pide usar el juego en horizontal.

La partida se autoguarda en el almacenamiento local del navegador. En **Partida → Descargar copia** se obtiene un archivo JSON que puede recuperarse desde **Importar copia**. Las partidas v1 anteriores siguen siendo compatibles: los nuevos datos de comida y minas se inicializan con valores predeterminados cuando faltan. Si se borran los datos del sitio, también se elimina el autoguardado local; conserva el archivo JSON para restaurarlo después.

## Archivos

- `index.html`, `style.css`, `app.js`, `world.js`, `audio.js`: página, estilos, lógica del juego y motor procedural de audio.
- `three.module.js`, `GLTFLoader.js`, `BufferGeometryUtils.js`: módulos de Three.js utilizados por la página.
- `pompompurin.glb`: modelo 3D cargado por el juego.
