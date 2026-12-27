QPlay.js 8.6.0
Reproductor multimedia universal con detección dinámica de formatos, voz «Remanso», insignia estacional y plugin de anuncios VAST.

Calidad paraguaya - Hecho en Paraguay para todo el mundo.

DOS UNIVERSOS, UNA LIBRERÍA

QPlay sirve tanto para uso personal como profesional:

MUNDO LIBRE
Reproducí tus propios archivos sin anuncios, sin DRM, sin cuentas.
Ideal para: uso personal, proyectos open source, demos, educación.

MUNDO COMERCIAL
Serví contenido con anuncios, DRM y monetización.
Ideal para: plataformas de video, streaming, podcasts con ads.

Cada mundo carga solo lo que necesita. El mundo libre no paga el costo del mundo comercial.


INSTALACIÓN

CDN (jsDelivr)

Mundo libre (solo núcleo):
<script src="https://cdn.jsdelivr.net/npm/qplayjs@8.6.0/qplay.mfull.js"></script>

Mundo comercial (núcleo + anuncios):
<script src="https://cdn.jsdelivr.net/npm/qplayjs@8.6.0/qplay.mfull.js"></script>
<script src="https://cdn.jsdelivr.net/npm/qplayjs@8.6.0/qplay-ads.js"></script>

Siempre la última 8.x:
<script src="https://cdn.jsdelivr.net/npm/qplayjs@8/qplay.mfull.js"></script>

npm

npm install qplayjs@8.6.0

const QPlay = require('qplayjs');   // CommonJS
import QPlay from 'qplayjs';        // ESM via bundler

Requiere entorno con DOM (navegador). No apto para SSR ni Node puro.


INICIO RÁPIDO

Mundo libre

<div id="player" style="width:640px;height:360px"></div>
<script src="https://cdn.jsdelivr.net/npm/qplayjs@8.6.0/qplay.mfull.js"></script>
<script>
  const player = new QPlay('#player', { src: 'musica.opus' });
</script>

Mundo comercial (con anuncios)

<div id="player" style="width:640px;height:360px"></div>
<script src="https://cdn.jsdelivr.net/npm/qplayjs@8.6.0/qplay.mfull.js"></script>
<script src="https://cdn.jsdelivr.net/npm/qplayjs@8.6.0/qplay-ads.js"></script>
<script>
  const player = new QPlay('#player', { src: 'video.mp4' });
  
  // Cargar anuncio pre-roll
  await player.ads.request('https://adserver.com/vast.xml');
  
  // Eventos
  player.on('ads:start', ({ type }) => console.log('Anuncio:', type));
  player.on('ads:end', ({ type, duration }) => console.log('Terminó'));
</script>


API COMPLETA

Núcleo (qplay.mfull.js)

Carga y detección:
- load(source, forcedMime?) — Promise<Element>
- detectKind(source, forcedMime?) — Promise<{category, mime}>
- QPlay.canPlay(mime) — 'probably' | 'maybe' | ''
- QPlay.version — '8.6.0'

Reproducción:
- play() / pause() / stop()
- seek(t) / forward(s) / rewind(s)
- setVolume(v) / toggleMute()
- setPlaybackRate(r) / linkPitchAndSpeed(bool)

Cola:
- loadPlaylist(items, start) / add(source, index?)
- remove(index) / move(from, to) / clear()
- playIndex(i) / next() / previous()
- toggleShuffle() / setRepeatMode(mode?)

Audio:
- setEQ(banda, dB) — 0=60Hz, 1=230Hz, 2=910Hz, 3=3.6kHz, 4=14kHz
- setExtraVolume(factor) — 1 a 3
- getAudioOutputs() / setAudioOutput(id)

Video/Imagen:
- togglePiP() / toggleFullscreen()
- snapshot() — Promise<Blob PNG>
- getQualities() / setQuality(i) — HLS/DASH
- audioOnly(on)

Subtítulos:
- addSubtitleTrack(source, opts?) — Acepta File, Blob, URL
- getSubtitleTracks() / setSubtitleTrack(i)

Grabación:
- startRecording() / stopRecording() — WebM
- isRecording — Propiedad de estado

Bucle A-B y temporizador:
- setABLoop(a, b?) / getABLoop()
- setSleepTimer(min) / getSleepTimer()

Persistencia:
- setPersist(on) / setResume(on)
- getSavedPosition(source) / clearSavedState()

Visualizador:
- setVisualizer(on) — Espectro con AnalyserNode

Insignia estacional:
- refreshWatermark() / setWatermark(on)
- setWatermarkSeason(s) — 'auto'|'quail'|'flag'|'spider'|'santa'
- setWatermarkSize(px) / setWatermarkDate(d)
- setHalloweenFrom(day)
- QPlay.watermarkArt(season, size) — SVG suelto
- QPlay.watermarkSeasonOf(d, from) — Temporada de fecha
- QPlay.watermarkSeasons — Lista de temporadas (configurable)

Voz «Remanso»:
- player.voice.start() / stop() / toggle()
- player.voice.once(ms) — Una frase, N segundos
- player.voice.parse(text) — Sin microfono
- player.voice.setLanguage(lang) — 6 idiomas
- player.voice.clarity(level) — 'off'|'normal'|'max'
- player.voice.setWakeWord(word) / addWakeWord(word)
- player.voice.addCommand(phrase, command)
- player.voice.warmup() / dispose()
- player.voice.history — Últimas 40 transcripciones

Ciclo de vida:
- destroy() — Libera TODO

Plugin de anuncios (qplay-ads.js)

API:
- player.ads.request(vastUrl, type?) — Carga anuncio VAST
- player.ads.disable() / enable()
- player.ads.skip() — Salta anuncio actual
- player.ads.getCurrent() — Info del anuncio activo
- player.ads.isRunning() — boolean
- player.ads.configure(opts) — Configura opciones

Configuración:
player.ads.configure({
  skipAfter: 5,           // segundos antes de poder saltar
  timeout: 10000,         // ms para cargar el anuncio
  fallback: 'continue',   // 'continue' | 'pause' | 'error'
  companionSlot: '#ad',   // selector CSS para companion ads
  mediaPriority: [...]    // prioridades de formato (opcional)
});

Eventos:
- ads:start — { type: 'pre-roll'|'post-roll' }
- ads:end — { type, duration }
- ads:skip — { type, watched }
- ads:error — { type, code, message }
- ads:impression — { type, trackingUrls }
- ads:click — { type, clickThroughUrl }
- ads:quartile — { type, quartile: 25|50|75|100 }


INSIGNIA ESTACIONAL

Una codorniz SVG de 18 px que cambia sola según la fecha:

- 1–31 mayo → Bandera paraguaya (independencia)
- 25–31 octubre → Araña (Halloween)
- 1–31 diciembre → Codorniz con gorrito (Navidad)
- Resto del año → Codorniz

Cambia sola cada 20 segundos, sin recargar. Un solo reloj para todas las instancias.

Probar sin esperar:
player.setWatermarkDate('2026-05-01');  // Bandera
player.setWatermarkDate('2026-10-31');  // Araña
player.setWatermarkDate('2026-12-01');  // Gorrito
player.setWatermarkDate(null);          // Fecha real


CONTROL POR VOZ «REMANSO»

Palabra de activación: «Remanso» (tres sílabas, reconocimiento estable).

Comandos (español/inglés):
- reproducir / play
- pausa / pause
- siguiente / next
- anterior / previous
- volumen 50 / volume 50
- velocidad 1.5 / speed 1.5
- silencio / mute
- pantalla completa / fullscreen
- grabar / record
- aleatorio / shuffle
- repetir / repeat

Tres niveles de claridad:
- off — Sin ducking, 3 alternativas
- normal — Ducking 15%, 5 alternativas (default)
- max — Pausa audio mientras hablas, más fiable


CHANGELOG 8.6.0

Bugs resueltos en qplay.mfull.js

1. Voice.parse() cortaba mal si la wake word no estaba en el texto
   - Ahora verifica indexOf() >= 0 antes de cortar

2. Voice.once() no limpiaba el timeout si se llamaba dos veces
   - Ahora usa clearTimeout(this._onceT) antes de crear nuevo timeout

3. Voice.start() no verificaba si ya estaba escuchando
   - Ahora retorna true si ya está activo

4. Voice.dispose() no limpiaba handlers del recognition
   - Ahora nullifica onresult, onerror, onend, onstart

5. Voice.onend() podía crear múltiples timeouts
   - Ahora verifica isListening y _fatal antes de reiniciar

Bugs resueltos en qplay-ads.js

1. Parser VAST no soportaba <Creatives> (plural) de Google IMA
   - Ahora busca tanto <Creative> como <Creatives Creative>

2. Parser VAST no seguía redirecciones de <Wrapper>
   - Ahora sigue hasta 3 niveles de VASTAdTagURI

3. Tracking events no se disparaban correctamente
   - Ahora soporta tracking suelto y dentro de <TrackingEvents>

4. Timeout de fetch VAST no se limpiaba en error
   - Ahora usa clearTimeout() en bloque finally

Mejoras

- Eliminadas todas las listas hardcodeadas
- Wake words configurables via opciones
- Comandos de voz configurables via opciones
- Temporadas de insignia configurables
- Prioridad de medios en VAST configurable


MIGRACIÓN DESDE 8.5.x

1. Eliminar qplay-vast.js — Ya no existe, el parser está integrado en qplay-ads.js
2. Cambiar CDN — De @8.5.1 a @8.6.0
3. Voice.parse() — Si usabas wake word que no estaba en el texto, ahora funciona correctamente
4. Anuncios — player.ads.request() ahora sigue redirecciones de Wrapper VAST
5. Configuración — Las listas de wake words, comandos y temporadas ahora son configurables


LICENCIA

MIT © 2026 Quail Software

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction...


CRÉDITOS

QPlay.js — © 2026 Quail Software · Licencia MIT
Calidad paraguaya — Hecho en Paraguay para todo el mundo

Demo: https://rmi-qplay.pages.dev
npm: https://www.npmjs.com/package/qplayjs
GitHub: https://github.com/nevisbaez34-creator/QPlay-mfull
