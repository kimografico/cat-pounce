---
name: capacitor-android
description: Flujo de trabajo con Capacitor 9 para empaquetar la app web (React + Vite, pnpm) como APK de Android en el proyecto cat-pounce. Úsala al ejecutar cap add android, cap sync, tocar capacitor.config.ts, la carpeta android/, el botón Atrás, compilar o depurar el APK, o cuando falle la app dentro del WebView pero funcione en el navegador.
compatibility: opencode
---

# Capacitor + Android (cat-pounce)

La app de la tele es la web de `index.html` (Vite) empaquetada en un WebView con Capacitor. Esta skill cubre el flujo de Capacitor; lo específico de la tele (manifest, mando, instalación en el Chromecast) está en la skill `android-tv-chromecast`.

Las reglas de `AGENTS.md` mandan: no ejecutes tests, ESLint ni Prettier.

## Requisitos del entorno (los instala el usuario)
- Node 24 o superior (la CLI de Capacitor 9 lo exige; ver `.nvmrc`).
- Android Studio con un SDK Platform de API 26 o superior. Android Studio instala el JDK adecuado.
- Si algo del entorno falla, sugiere `pnpm exec cap doctor` antes de tocar nada.

## Flujo normal
1. Primera vez: `pnpm build` y después `pnpm exec cap add android`. La carpeta `dist/` (`webDir`) tiene que existir antes de añadir la plataforma.
2. Cada vez que cambie el código web o `capacitor.config.ts`: `pnpm cap:sync` (compila y ejecuta `cap sync android`).
3. Abrir en Android Studio: `pnpm cap:open`.
4. APK de depuración: ejecutar `gradlew assembleDebug` dentro de `android/` (en Windows `gradlew.bat`). El resultado queda en `android/app/build/outputs/apk/debug/app-debug.apk`. La instalación en la tele está en la skill `android-tv-chromecast`.

## Qué se puede editar en `android/` y qué no
- Se edita a mano solo lo que pida la tarea: `app/src/main/AndroidManifest.xml`, la clase `MainActivity` (Java o Kotlin, según lo que haya generado la CLI: comprueba la extensión) y recursos (`res/`).
- No se editan nunca los archivos generados por `cap sync`: `android/app/src/main/assets/public/` y la copia de `capacitor.config.json`. Se sobrescriben en cada sync.
- Cambiar `appId` después de `cap add android` obliga a cambiar también el paquete, `applicationId` y la ruta de `MainActivity`. Antes de añadir la plataforma es gratis; confirma el `appId` con el usuario.

## Configuración
- `capacitor.config.ts` ya define `appId`, `appName`, `webDir: 'dist'` y fondo negro. No añadas `server.url`: la app debe servirse desde el APK, no desde un servidor de desarrollo.
- `vite.config.ts` usa `base: './'` por el mismo motivo. No lo cambies.

## Botón Atrás del mando
Escuchar `backButton` desactiva el comportamiento por defecto, así que hay que cerrar la app a mano:

```ts
import { App } from '@capacitor/app';

App.addListener('backButton', () => {
  // si hay algo que cerrar (p. ej. el código QR), ciérralo; si no:
  void App.exitApp();
});
```

`App.exitApp()` solo debe usarse junto con este manejador.

## Red y WebView
- El WebView se sirve normalmente desde `https://localhost`, así que una conexión `ws://` se bloquea como contenido mixto. El relay debe usar `wss://` (la plantilla `.env.example` ya lo hace). Si una conexión falla solo dentro del APK, sospecha de esto.
- Comprueba que `AndroidManifest.xml` tiene el permiso `android.permission.INTERNET`; la plantilla suele incluirlo.
- Las variables `VITE_*` se resuelven al compilar: tras cambiar `.env`, hay que volver a hacer `pnpm cap:sync`.

## Depuración
- Con la tele conectada por ADB y la app abierta, en Chrome del PC se abre `chrome://inspect/#devices` y se inspecciona el WebView (consola, red, rendimiento).
- Registros nativos: `adb logcat` (en Windows, filtrar con `findstr /i capacitor`).

## Antes de dar una tarea por terminada
- `pnpm typecheck` pasa.
- Si la tarea toca algo nativo, di exactamente qué debe probar el usuario en la tele y cómo instalar el APK.
- No afirmes que algo funciona en el Chromecast sin que el usuario lo haya probado: tú no tienes acceso al dispositivo.
