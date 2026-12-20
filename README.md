# El pequeño mundo de Pompompurin

Minijuego web 3D de exploración hecho con Three.js, con una aldea nocturna de aspecto acuarelado, animaciones y sonido procedural. No requiere proceso de compilación: todos los archivos que necesita la página están en la raíz del repositorio.

## Publicar con GitHub Pages

En **Settings → Pages**, selecciona **Deploy from a branch**, elige la rama `main` y la carpeta `/(root)`, y guarda. GitHub Pages servirá `index.html` y los recursos del juego desde esta rama.

## Archivos

- `index.html`, `style.css`, `app.js`, `world.js`, `audio.js`: página, estilos, lógica del juego y motor procedural de audio.
- `three.module.js`, `GLTFLoader.js`, `BufferGeometryUtils.js`: módulos de Three.js utilizados por la página.
- `pompompurin.glb`: modelo 3D cargado por el juego.
