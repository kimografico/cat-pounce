---
name: android-tv-chromecast
description: Preparar y probar la app cat-pounce como app nativa de Android TV en un Chromecast HD con Google TV (Android 14) conectado a un proyector. Úsala al editar AndroidManifest.xml para TV, el banner, el mando (D-pad, Atrás, pulsación larga), mantener la pantalla encendida, el rendimiento del canvas, la interfaz de la tele (QR de emparejamiento) o al instalar el APK por ADB.
compatibility: opencode
---

# Android TV (Chromecast HD con Google TV)

Dispositivo: Chromecast HD con Google TV, Android 14, mando con D-pad, salida a un proyector. La app es una app Android TV normal instalada por ADB. No es un receptor de Google Cast: no uses el SDK de Cast ni un Web Receiver.

Las reglas de `AGENTS.md` mandan: no ejecutes tests, ESLint ni Prettier. Lo que dependa del dispositivo real, solo puede confirmarlo el usuario.

## Manifest (tarea 5)
En `android/app/src/main/AndroidManifest.xml`:

1. Declaración de TV y de que no hace falta pantalla táctil, dentro de `<manifest>`:
```xml
<uses-feature android:name="android.software.leanback" android:required="false" />
<uses-feature android:name="android.hardware.touchscreen" android:required="false" />
```
2. En el `intent-filter` de la actividad principal, añade la categoría de TV (conserva `LAUNCHER`):
```xml
<category android:name="android.intent.category.LAUNCHER" />
<category android:name="android.intent.category.LEANBACK_LAUNCHER" />
```
Sin `LEANBACK_LAUNCHER`, la app instalada por ADB no aparece en la interfaz de la tele.
3. En `<application>`, `android:icon` y `android:banner="@drawable/banner"`. El banner es una imagen xhdpi de 320 × 180 px con el texto incluido. Lo aporta el usuario (es diseñador gráfico): hasta entonces crea un placeholder sencillo y avísale de que hay que sustituirlo.
4. Opcional: `android:screenOrientation="landscape"` en la actividad.

## Pantalla siempre encendida
En el `onCreate` de `MainActivity` (después de `super.onCreate`):
```java
getWindow().addFlags(android.view.WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
```
Si la clase es Kotlin, usa la forma equivalente. No añadas plugins de terceros para esto.

## Mando
- Las flechas llegan al WebView como eventos `keydown`. No asumas el resto de teclas: el botón central, Play/Pausa y la pulsación larga pueden llegar con un `key` o `keyCode` distinto de lo esperado, o no llegar. Es la tarea 6 del spec.
- Para esa tarea, añade temporalmente un panel de depuración que muestre `event.key`, `event.code`, `event.keyCode` y `event.repeat` de cada pulsación, y pide al usuario que pulse cada botón y te diga qué aparece. Quítalo al terminar.
- Si una tecla no llega al WebView, el recurso es sobrescribir `dispatchKeyEvent` en `MainActivity` y reenviarla a la web. Plantéaselo al usuario antes de implementarlo.
- Atrás no llega como `keydown`: se gestiona con `App.addListener('backButton', ...)` (ver `capacitor-android`).
- Evita que el WebView reaccione a las flechas: `preventDefault()` en esas teclas y `overflow: hidden` en `body`.
- Movimiento: registra qué teclas están pulsadas (keydown/keyup) y aplica aceleración e inercia en el bucle de animación. No muevas el puntero en cada `keydown` repetido.
- Pulsación larga del botón central: mide el tiempo entre `keydown` y `keyup` en vez de depender de `event.repeat`.

## Interfaz en la tele y el proyector
- No uses táctil, ratón, `:hover`, ni `alert`/`confirm`/`prompt`.
- Texto grande y de alto contraste; se ve desde lejos y proyectado.
- Código QR de emparejamiento: módulos oscuros sobre un cuadrado blanco con margen alrededor, grande. Un QR blanco sobre negro lo leen peor muchos lectores.
- Fondo `#000000` puro en toda la pantalla: en un proyector, el negro es "sin luz" y el puntero destaca.

## Rendimiento (hardware modesto)
- Un solo `canvas` a pantalla completa, un solo `requestAnimationFrame`, movimiento en función del delta de tiempo.
- Sin asignaciones de objetos dentro del bucle; evita `shadowBlur`, filtros CSS y degradados que se recalculen cada fotograma.
- No escales el canvas por encima de la resolución real de salida (el Chromecast HD saca 1080p como máximo).
- Dibuja los sprites una vez en un canvas fuera de pantalla si son costosos y reutilízalos.
- Mide antes de optimizar: pide al usuario que compruebe la fluidez en la tele.

## Instalar y probar en el Chromecast
Preparación (una vez, la hace el usuario): en la tele, Ajustes > Sistema > Acerca de, pulsar 7 veces "Compilación de Android TV OS" para activar las opciones de desarrollador; en Opciones de desarrollador activar la depuración USB y la depuración de red o inalámbrica. La tele muestra su IP y el puerto. El PC y la tele deben estar en la misma red.

```
adb connect IP_DE_LA_TELE:5555
adb devices
adb install -r android/app/build/outputs/apk/debug/app-debug.apk
adb shell am start -n com.kimografico.catpounce/.MainActivity
```
- La primera conexión muestra en la tele un aviso para autorizar el equipo: hay que aceptarlo.
- Si la tele pide emparejar con un código (depuración inalámbrica), se usa `adb pair IP:PUERTO_DE_EMPAREJAMIENTO` antes de `adb connect`. El puerto de conexión puede no ser el 5555: usa el que muestre la tele.
- Si el `appId` cambia, ajusta el nombre del paquete en estos comandos.
- Desinstalar: `adb uninstall com.kimografico.catpounce`.

## Lista de comprobación para el usuario (pásasela al terminar una tarea nativa)
- La app aparece en la fila de aplicaciones de la tele, con su banner.
- Abre a pantalla completa con fondo negro y la pantalla no se apaga sola.
- Las teclas del mando hacen lo esperado y Atrás cierra la app.
- El puntero se mueve con fluidez en el proyector.
