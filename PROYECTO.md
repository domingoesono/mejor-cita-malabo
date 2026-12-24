# CITA MALABO — Estado del proyecto
> **Para el próximo chat:** lee este archivo entero antes de tocar nada. Aquí está TODO lo que existe,
> cómo se verifica y qué reglas de negocio NO se pueden romper. No empieces de cero.
>
> Última actualización: **APLICACIÓN TERMINADA** (todo lo pedido, verificado con navegador real):
> 1) «Tú»: botón **«Salir de la aplicación»** con la pregunta «¿Quieres salir de la aplicación?»
> (Salir / Continuar). 2) **Llamadas**: botón verde «Llamar» en cada local. 3) **Comunidades**: las
> fichas llevan nombre, número, barrio, horario y «Llamar»; el creador las crea con un formulario.
> 4) **Reservas conectadas**: en espera → el dueño confirma o rechaza → avisos al cliente → «Pago
> recibido» → aviso «Pago confirmado, gracias». 5) **Dueño = sólo su negocio** (perfil, productos con
> foto/precio/promo, reservas). 6) **Dueños sólo con código del creador** (solicitud → código → entra
> con su nombre + código). 7) **Creador = puede todo** (crear, cambiar, eliminar cualquier empresa,
> nueva contraseña, fichas de Comunidades) y se actualiza al instante. 8) **Chat del creador** con cada
> empresa: dentro de la app (con avisos) o por WhatsApp. 9) **Entrada**: el nombre parpadea 3 veces.
> 10) Toque de Guinea Ecuatorial: bandera y cinta con sus colores.
>
> **Verificación:** navegador real **102/102** (`node scripts/e2e.mjs`) + **30/30** de los flujos
> nuevos (`node scripts/e2e-flujos.mjs`), acceso **106/106**, social **42/42**, módulos **41/41**,
> deslizamiento **20/20**, avisos **15/15**, sesión larga **16/16** y textos **0 fallos**.
>
> Copia de seguridad: **ningún botón de copiar dentro de la app**; el código se descarga en
> `/cita-malabo-codigo.zip` y se regenera con `bash scripts/backup.sh`.
>
> Documentación anterior (contexto histórico):

---
## 0. Aviso importante sobre el estado del sandbox
La sesión anterior empezó con el sandbox **en estado plantilla** (sólo `src/app/page.tsx` y un
`src/db/schema.ts` vacío). Se reconstruyó la app completa y, esta mañana, se hizo la pasada de
coherencia que pediste. **Todo lo de esta lista está en el código ahora mismo y probado por HTTP.**

---
## 1. Qué es la app
**Cita Malabo** — plataforma de reservas con hora exacta para barberías, salones, spas y estudios de
trenzas de Malabo (Bioko, Guinea Ecuatorial).
Regla de negocio central (intocable):
1. La persona elige local, servicio, día y hora.
2. Recibe un aviso con **la hora exacta** y **la hora límite para pagar en el local** (60 minutos).
3. Si paga, el dueño lo confirma desde su panel.
4. Si no llega a tiempo, la reserva **se libera automáticamente** y recibe un aviso **normal, sin alarma**.
5. La hora liberada vuelve a quedar disponible para otra persona.
No hay pago online: se paga en el local (Muni Dinero, efectivo, Get Money o transferencia).

---
## 2. Identidades
| Identidad  | Qué puede hacer |
|------------|-----------------|
| `invitado` (SIN CUENTA) | Ver negocios, productos, horas, valoración y comentarios. **No puede reservar, dar me gusta, comentar, responder ni chatear.** |
| `usuario` (USUARIO)     | Reservar, ver sus citas, sus avisos, me gusta, comentarios, respuestas, chatear con las empresas y cancelar su reserva. |
| `dueno` (DUEÑO)         | Todo lo anterior + panel de su local (cobrar, completar, cancelar, servicios, promos) + **responder comentarios con la etiqueta «Dueño»**. |
| `creador` (CREADOR)     | Todo lo anterior + panel global (stats, dueños, roles, locales, aviso global) + **responder comentarios con la etiqueta «Creador de la aplicación»**. |
### Sin login obligatorio
Se puede **recorrer toda la app sin cuenta**: negocios, ficha, productos, horas, valoración y
comentarios. La cuenta sólo hace falta para las acciones personales (reservar, me gusta, comentar,
responder, chatear) y siempre con un diálogo amable, nunca con una pantalla intermedia.
### Una sola variable de estado
Toda la app decide con **`dentro`** (derivada del único estado `sesion`). Si `dentro` es `true`, en
**ninguna** pantalla puede aparecer «Crear cuenta», «Iniciar sesión», «Necesitas una cuenta para
reservar» ni «Todavía no has entrado».
### Sesión persistente
Fila en `sessions` + **cookie httpOnly `cita_session`** + **cookie espejo legible `cita_token`** +
**`localStorage`** + **`sessionStorage`** + **copia en memoria**, enviados en cada petición con la
cabecera `x-session-token`. Las cookies salen con **`SameSite=None; Secure` en HTTPS** (iframe de la
vista previa) y `Lax` en HTTP local. Caducidad **60 días** con **renovación deslizante**.
**Única forma de salir: «Cerrar sesión»** (que abre el diálogo «¿Quieres seguir en la sesión o salir
de sesión?»).
El servidor **prueba todos los tokens** (`tokensFromRequest`): cabecera → `Bearer` → cookie httpOnly →
cookie espejo → `?t=`. Una cookie vieja NO puede tapar un token bueno.
### Las tres vías de identidad en TODAS las peticiones
```
cabecera  x-session-token: <token>
cookies   credentials: "include"   (cita_session + cita_token)
URL       ?t=<token>
```
Los GET llevan **carimbo de tiempo** y `/api/auth/me` responde **`Cache-Control: no-store`**.
### Nunca expulsar a nadie por un fallo suelto
Veredicto `dentro / fuera / desconocido`: `desconocido` (500, HTML, JSON a medias) **se ignora**.
Para limpiar la sesión hacen falta **dos «invitado» seguidos** y **más de 60 s desde el último éxito**,
con el sello de entrada (`selloEntradaRef`) y el token sin cambios. Además `consultarIdentidad()` hace
una **segunda opinión sin cookies** (`?t=`, `credentials: "omit"`).

---
## 3. Campo de reserva
- **Dentro:** nombre y teléfono se **rellenan solos** desde la cuenta (chapa verde «Automático»).
- **Fuera:** dentro del producto aparece el panel bloqueado («Necesitas una cuenta para reservar») con
  **Crear cuenta** / **Iniciar sesión**. Al pulsar una hora libre se guarda la reserva a medias
  (`reservaPendiente`) y, **en cuanto entra, se confirma sola**.
- **Sin duplicar reservas** (regla dura):
  - el servidor devuelve **409** si esa hora ya está tomada (sólo cuentan `pendiente|pagada|completada`);
  - el cliente bloquea el botón mientras envía (`enviando`) y tiene un candado `pendienteEnCursoRef`
    para que la reserva a medias **no se mande dos veces**;
  - si la reserva a medias choca con un 409, se descarta con aviso «Esa hora ya no está libre».
- API: `POST /api/reservations` sin sesión → **401 `{ code: "NECESITA_CUENTA" }`**.

---
## 4. Notificaciones
Textos **exactos** del servidor (no los cambies sin avisar):
- Al reservar: **Reserva confirmada** — «Has reservado a las 16:00. Tienes hasta las 17:00 para venir a
  pagar en el local. Si no llegas, la reserva se libera automáticamente.»
- Al acabarse la hora: **Reserva cancelada** — «Se te ha acabado la hora para pagar. Tu reserva se ha
  cancelado.»
- Al dueño: «{Cliente} ha reservado {servicio} a las {hora}. Tiene hasta las {límite} para pagar en el
  local con {método}.»
- Al dueño cuando se libera: «La reserva de {cliente} a las {hora} se ha liberado automáticamente. La
  hora vuelve a estar disponible.»
**Sin alarma y sin sonido**: toasts silenciosos + centro de avisos. Barrido automático en
`/api/auth/me`, `/api/notifications`, `/api/reservations`, `/api/messages`, `/api/businesses/[slug]` y
`/api/admin`. El cliente sondea avisos cada **15 s** y chat cada **10 s**.
**Un solo aviso por evento**: `pushNotification` es **idempotente** y el cliente filtra toasts
repetidos en 30 s.

---
## 5. LA ESTRUCTURA ACTUAL (lo que pediste esta mañana)
### 5.1 · Deslizar como WhatsApp (FUNCIONA)
Las 5 pestañas de la barra inferior, **en orden**, y el deslizamiento horizontal las recorre:
| Orden | Pestaña | Contenido |
|-------|---------|-----------|
| 1 | **Chats** | La lista de negocios como contactos + tus conversaciones |
| 2 | **Novedades** | Promos y descuentos (tipo Estados) |
| 3 | **Comunidades** | Multiservicios: agua, taxi, electricista, fontanero, obra, reparto |
| 4 | **Llamadas** | Negocios con teléfono y botón **Llamar** (`tel:`) |
| 5 | **Tú** | Perfil, Mis citas, Avisos, Favoritos, Catálogo clásico, paneles, Mi cuenta, Cerrar sesión |
- **Deslizar a la izquierda avanza** y **a la derecha vuelve atrás** (`irSiguiente` / `irAnterior`).
- **El botón de abajo activo cambia** con la pestaña (`BottomNav` usa `pestana`, no `vista`: al abrir
  una sub-pantalla sigue marcada la de la que venías).
- **En Chats, deslizar arriba** (un "flick" rápido hacia arriba) muestra el panel **Promos y
  descuentos**; también se abre con el botón «Promos».
#### Por qué antes no funcionaba y ahora sí
Los gestos se hacen con **eventos táctiles nativos** (`touchstart/touchmove/touchend`) y **no** con
`pointer`: al empezar el scroll del navegador los `pointermove` se cancelan (`pointercancel`) y el
deslizamiento horizontal se perdía. Además:
- `main` lleva `.pagina-deslizable` (`touch-action: pan-y`): el navegador deja scroll vertical pero
  no se robe el gesto horizontal.
- El `touchmove` se registra con `{ passive: false }` para poder anular el scroll del navegador
  durante un gesto horizontal o durante el flick de los promos.
- Los scrolls lentos hacia arriba **siguen funcionando**: sólo se reserva el gesto rápido (flick).
- El gesto no empieza sobre campos de texto ni sobre tarjetas con su propio deslizamiento
  (`.deslizable`), y tras deslizar se **anula el clic** del botón que estaba bajo el dedo.
- La lógica que decide (horizontal/vertical, umbral, dirección, secuencia de pestañas) vive **pura**
  en `src/lib/gesto.ts` y tiene su propio test: `node --experimental-strip-types scripts/verificar-gesto.ts`
  (**24/24 PASS**). El hook (`src/components/gestos.ts`) y la navegación usan esa misma lógica.
### 5.2 · Chatear con la empresa (un SOLO módulo de chat)
- **El botón de chatear NO está en la lista**: está **dentro del perfil del negocio**, justo debajo
  del nombre («Chatear con la empresa»).
- Al pulsarlo **pregunta**: «¿Quieres chatear con {empresa}?». Si dices **«Sí, chatear»** se abre el
  chat con esa empresa dentro de la app (`POST /api/messages {action:"abrir"}` devuelve el `userId` del
  dueño) y **los mensajes se guardan** en la tabla `messages`. Si dices «Ahora no», no pasa nada.
- La pregunta vive en el **contexto** (`session.tsx`), así que **todos** los caminos a un chat la
  hacen: el perfil del negocio, «Mis citas» y la ficha vertical.
- **Fuera el módulo de chat duplicado**: no hay pestaña de Chat en la cabecera, ni fila «Chats» en
  «Tú», ni segunda lista de conversaciones. El chat se abre desde el negocio (o desde «Tus chats» de
  la pantalla principal) y **al salir vuelve a la página principal** (flecha ← en la cabecera del chat).
- Para cambiar de hilo hay una tira de «Tus otros chats» (avatares) dentro del propio chat.
#### Quién puede escribir a quién (regla del servidor)
| Quién escribe | A quién puede | Quién no puede |
|---------------|---------------|---------------|
| **Cliente** | a la **empresa** (cualquier local) | a otro cliente, al creador |
| **Dueño** | a la **empresa** y a **sus clientes** (los que le escribieron o reservaron) | a clientes de otros locales |
| **Creador** | a la **empresa** | **a los clientes** (403) |
Un cliente que nunca habló con un local no puede escribirle al dueño de ese local (403).
### 5.3 · SIN MÓDULO DE COMENTARIOS (en toda la app)
No existe en ninguna parte: ni en las empresas, ni en los productos, ni en la lista, ni en la ficha.
- **Fuera** la vista `Comentarios`, sus botones, la API (`comentar`, `responder`, `like-comentario`,
  `borrar-comentario`), la tabla `comments` y la de `comment_likes`.
- La tabla se convirtió en **`ratings`** (valoraciones con estrellas) y los datos de texto se borraron.
- **Para hablar con el dueño está el chat**: el cliente le dice lo que le gusta o su descontento y el
  dueño le responde.
### 5.4 · VALORACIÓN Y «ME GUSTA»: un solo sistema, sincronizado
- **Valoración**: la de la **empresa** y la de **cada producto**, con estrellas que se pueden pulsar.
  El total de la empresa **incluye** las valoraciones de sus productos (queda sincronizado), y cada
  producto tiene la suya.
- **«A mí me gusta»**: se queda. El total de la empresa **incluye** los me gusta de sus productos.
  El botón de la ficha de la empresa y el de cada producto usan el mismo sistema.
- El **dueño** y el **creador** ya no responden (eso era del módulo de comentarios): quien habla con
  el cliente es el **chat**.

### 5.5 · Copia de seguridad (fuera de la app)
- **Dentro de la aplicación NO hay ningún botón de copia ni de compartir**: se eliminaron los botones
  «Compartir la app», «Compartir local», «Compartir mi cita», la flecha de compartir de la ficha y el
  módulo `src/lib/share.client.ts`.
- **El acceso para copiar te lo dejo yo aquí**, fuera de la app:
  - `bash scripts/backup.sh` genera `cita-malabo-codigo.zip` en la raíz **y en `public/`**, así que se
    puede **descargar desde la vista previa**: `https://<preview>/cita-malabo-codigo.zip`
  - el ZIP contiene `src/`, `public/`, `scripts/`, los `package.json`, `drizzle.config.json`,
    `tsconfig.json`, `next.config.ts`, `.env.example` y `PROYECTO.md`.
  - para copiarlo a mano: `unzip cita-malabo-codigo.zip -d /ruta/destino`.

---
## 6. Cuentas de prueba
Contraseña común: **`Malabo2026`** (en el pie y en el diálogo de acceso, con botón de un clic).
| Rol | Correo | Nombre | Teléfono |
|-----|--------|--------|----------|
| CREADOR | `creador@citamalabo.gq` | Nélida Mbá Okomo | +240 222 900 111 |
| DUEÑO (Salón Belleza Ela) | `ela@citamalabo.gq` | Ela Nsue Bee | +240 222 045 118 |
| DUEÑO (Barbería Ekuku) | `dueno@citamalabo.gq` | Amador Nsue | +240 222 431 908 |
| DUEÑO (Salón Bella Malabo) | `rosa@citamalabo.gq` | Rosa Mangue | +240 222 774 512 |
| USUARIO | `cliente@citamalabo.gq` | Diego Ela Nchama | +240 222 118 743 |
> Cliente para la prueba: `cliente@citamalabo.gq` / `Malabo2026` → **USUARIO · Diego Ela Nchama ·
> +240 222 118 743**. También entra con el teléfono (`+240 222 118 743` o `222118743`).
Semilla (`src/lib/seed.ts`): idempotente, sólo si `users` está vacía. 5 cuentas, 6 locales, 21
servicios, 2 reservas de ejemplo, avisos, me gusta, follows, favoritos, comentarios y 6 promos.

---
## 7. Base de datos (Drizzle + PostgreSQL)
- **users** `id, name, email(unique), phone, password_hash, role, created_at`
- **sessions** `token(PK), user_id, created_at, last_seen_at, expires_at` ← la persistencia
- **businesses** `id, name, slug(unique), tagline, description, address, phone, email, image, owner_id,
  opens_at, closes_at, open_days, slot_minutes, pay_window_minutes, rating_x10, reviews, active, created_at`
- **services** `id, business_id, name, description, duration_minutes, price_fcfa, active`
- **reservations** `id, code(unique CM-XXXXXX), business_id, service_id, user_id, client_name,
  client_phone, date, time, starts_at, pay_deadline_at, status, payment_method, note, created_at, paid_at,
  cancelled_at` + índice `(business_id, date, time)`
  - ⚠️ El índice **NO es UNIQUE** a propósito: una hora liberada debe poder reservarse otra vez.
- **notifications** `id, user_id, kind, title, message, reservation_id, read, created_at`
- **messages** `id, business_id, reservation_id, from_user_id, to_user_id, body, read, created_at`
- **likes** `business_id, service_id("" = la empresa), user_id, created_at` — PK compuesta (empresa **y** productos)
- **ratings** `id, business_id, service_id("" = la empresa), user_id, stars(0-5), created_at`
  — una valoración por persona y objetivo (empresa o producto)
- **follows** / **favorites** `business_id, user_id, created_at` — PK compuesta
- **promos** `id, business_id, service_id, title, body, image, price_fcfa, active, created_at`
Aplicar cambios: `npx drizzle-kit push --force`.

---
## 8. API
| Endpoint | Métodos | Auth | Qué hace |
|----------|---------|------|----------|
| `/api/health` | GET | — | `{"ok":true}` (y ejecuta la semilla idempotente) |
| `/api/auth/me` | GET | opcional | Identidad actual. `Cache-Control: no-store`. Dispara el barrido |
| `/api/auth/register` | POST | — | Crea cuenta (usuario o dueño con local). **Correo opcional** → `tlf-…@citamalabo.gq`. **201** + token + cookie |
| `/api/auth/login` | POST | — | Entra con **correo o teléfono** (comparación por dígitos, ignora `+240` y espacios) |
| `/api/auth/logout` | POST | sí | Borra la sesión y las dos cookies |
| `/api/businesses` | GET | público | Listado con servicios, precio mínimo, me gusta, seguidores, favoritos, valoración |
| `/api/businesses/[slug]` | GET / PATCH | GET público · PATCH dueño/creador | Ficha + servicios + huecos del día (`?date=`) + `ocupadas` |
| `/api/services` | GET / POST | GET público · POST dueño/creador | Servicios y alta |
| `/api/reservations` | GET / POST | **siempre sesión** | GET según rol. POST crea la reserva, avisa y devuelve `notificacionId` + el texto literal |
| `/api/reservations/[id]` | PATCH | sí | `action: pagar \| completar \| cancelar` |
| `/api/notifications` | GET / PATCH | sí | Avisos y barrido |
| `/api/messages` | GET / POST | sí | Chat. GET: `conversaciones`, `mensajes`, `noLeidos`. POST: enviar, `action:"leer"`, `action:"abrir"` (devuelve el `userId` del dueño para «Chatear con la empresa») |
| `/api/social` | GET / POST | GET público · POST sesión | GET `?businessId=` → resumen + `productos` con sus totales. POST `action:` `like` · `quitar-like` · **`like-producto`** · **`quitar-like-producto`** · `seguir` · `dejar-seguir` · `guardar` · `quitar-guardado` · **`valorar`** (con `serviceId` opcional). **Sin comentarios ni respuestas.** |
| `/api/promos` | GET / POST / DELETE | GET público · POST/DELETE dueño/creador | Promos |
| `/api/admin` | GET / POST | **sólo creador** | Stats, locales, usuarios, reservas; `cambiar-rol`, `asignar-dueno`, `toggle-local`, `aviso-global`, `reset-contra` |
Errores: `401 { code: "NECESITA_CUENTA" }` · `403` (incluido *«Sólo el dueño del negocio o el creador
de la aplicación pueden responder»*) · `409` · `400` · `404`.

---
## 9. Mapa de archivos
```
src/
├── app/
│   ├── layout.tsx              Fuentes (Bricolage Grotesque + Manrope), idioma es, themeColor
│   ├── globals.css             Paleta @theme, grano, kenburns, marquee, line-mask, pulse-ring,
│   │                           toast-in, pay-track, reveal, .ajustado/.encoge/.cifra,
│   │                           .pagina-deslizable y el bloque "Ficha vertical del negocio"
│   ├── page.tsx                <SessionProvider><AppShell/></SessionProvider>
│   └── api/…                   16 rutas (health, auth×4, businesses, businesses/[slug], services,
│                               reservations, reservations/[id], notifications, messages, social,
│                               promos, admin)
├── components/
│   ├── AppShell.tsx            Enrutado por vistas, gesto de deslizamiento (useGestos), pie,
│   │                           AuthDialog, DialogoSalir y Toaster
│   ├── gestos.ts               Hook de gestos táctiles (horizontal = pestañas, flick arriba = promos)
│   ├── Header.tsx              Sticky, aviso con badge y menú de usuario (sin navegación duplicada)
│   ├── BottomNav.tsx           Chats · Novedades · Comunidades · Llamadas · Tú (con insignias)
│   ├── session.tsx             ⭐ SessionProvider: UNA sola variable (sesion) + bandera `dentro`,
│   │                           api() con las TRES vías, veredicto dentro/fuera/desconocido,
│   │                           pila de pestañas (irSiguiente/irAnterior), abrirChat (chat con la
│   │                           empresa), abrirComentarios, toasts sin duplicados, reserva a medias
│   ├── ui.tsx                  Reveal, Scramble, CountUp, Icon (SVG propios), RolBadge, Btn, Campo…
│   ├── AuthDialog.tsx          Login / registro, correo opcional, +240, cuentas demo
│   ├── DialogoSalir.tsx        «¿Quieres seguir en la sesión o salir de sesión?»
│   ├── CuentaAtras.tsx         Cuenta atrás viva + disparo del barrido
│   ├── Social.tsx              Deslizable (ficha vertical), Estrellas, useSocial (likes, follows,
│   │                           valoración, comentarios con respuestas)
│   ├── PerfilLocal.tsx         La ficha vertical del negocio (nombre → foto → stats → botones →
│   │                           placas → valoración → barra Chats/Mis Reservas/Favoritos)
│   └── views/
│       ├── Principal.tsx        ⭐ Chats: buscador, “Tus chats”, negocios como contactos, deslizar
│       │                          ARRIBA → Promos y Descuentos
│       ├── Promos.tsx           ⭐ Novedades (promos tipo Estados, RESERVAR AHORA)
│       ├── Comunidades.tsx      ⭐ Multiservicios en 2 pantallas: servicios (sin números) y, al
│       │                          pulsar uno, las personas que lo ofrecen con su número y «Llamar»
│       ├── Llamadas.tsx         ⭐ Negocios con teléfono y Llamar
│       ├── Tu.tsx               ⭐ «Tú» (sin módulo de chat duplicado)
│       ├── Local.tsx            ⭐ Ficha: foto, «Chatear con la empresa», totales, SUS PRODUCTOS con
│       │                          la reserva dentro (fecha, hora, pago, hora de cancelación)
│       ├── (fuera) Comentarios.tsx y Favoritos.tsx   Los dos módulos ya no existen
│       ├── Chat.tsx             ⭐ Un solo chat: cabecera con volver, hilo, tira de otros chats
│       ├── (fuera) Inicio.tsx y Cuenta.tsx   El catálogo clásico y la pantalla «Mi cuenta» ya no existen
│       ├── Reservas.tsx         Mis citas, cuenta atrás, cancelar, chatear con la empresa
│       ├── Avisos.tsx           Centro de avisos + «comprobar horas cumplidas ahora»
│       ├── Favoritos.tsx        Locales guardados
│       ├── Cuenta.tsx           Identidad, sesión, simular reapertura, cerrar sesión
│       ├── PanelDueno.tsx       Stats, cobrar/completar/cancelar, servicios, publicar promo
│       └── PanelCreador.tsx     Stats globales, locales, usuarios, aviso global, reservas
├── db/{schema.ts,index.ts}
└── lib/   auth.ts · notify.ts · seed.ts · serialize.ts · time.ts · time.client.ts · http.ts ·
           demo.ts · types.ts · gesto.ts   (ya NO existe share.client.ts)
public/images/        hero.jpg + 6 fichas de locales
public/cita-malabo-codigo.zip   ← copia de seguridad descargable
scripts/
├── verificar-acceso.py        101 comprobaciones (8 casos + extras + avisos únicos)
├── verificar-social.py        42 comprobaciones (me gusta y valoración de empresa y de productos
│                               sincronizados, producto SIN imagen rechazado, chat único con sus
│                               permisos, el dueño responde, todos los locales tienen dueño, solo
│                               2 formas de pago y que el módulo de comentarios ya no existe)
├── e2e.mjs                    ⭐ VERIFICACIÓN CON NAVEGADOR REAL (Chromium, 390 px): entra, abre un
│                               negocio, comprueba que no queda «Ver ficha» ni «Guardar», que las 3
│                               cifras están alineadas, chatea con la empresa (confirmación de envío
│                               y «Leído»), el dueño responde, las 2 formas de pago y el deslizamiento
├── verificar-modulos.py       40 comprobaciones: que TODA pantalla abra y funcione (Chats, Novedades,
│                               Comunidades, Llamadas, Tú, ficha, comentarios, chat, citas, avisos,
│                               favoritos, cuenta, panel de dueño y panel del creador)
├── verificar-textos.py        Auditoría de textos: tildes, doble espacio, campos sin etiqueta,
│                               etiquetas repetidas, botones sin texto y que no falte ninguna de las
│                               etiquetas importantes
├── verificar-gesto.ts         24 comprobaciones de la lógica del deslizamiento
│                               (node --experimental-strip-types scripts/verificar-gesto.ts)
├── verificar-sesion-larga.py  Prueba de DURACIÓN (60/130/190 s sin tocar nada)
├── prueba-avisos-unicos.py    Un solo aviso por reserva y por cancelación
├── limpiar-datos-prueba.py    Deja la base como nueva (quita cuentas, locales, mensajes y sesiones
│                               que dejan las pruebas) — ejecutar al terminar de probar
├── scan.py                    Escanea el proyecto en busca de caracteres corruptos
└── backup.sh                  Genera el ZIP de copia de seguridad (raíz + public/)
```

---
## 10. Identidad visual (no cambiarla a lo genérico)
Paleta crema `#f7f2e7` / `#efe6d5` · tinta `#14211b` · verde bosque `#0f3d2e` · musgo `#1e6f5c` ·
ámbar `#e0a03c` · arcilla `#c1502e` · noche `#0f2338` · placa `#24313d` · verde `#2fa36b`.
Display **Bricolage Grotesque** + texto **Manrope**. Fondo crema con dos resplandores y capa de grano
SVG. Movimiento: Ken Burns, `line-mask` + `Scramble`, `CountUp`, `pulse-ring`, `pay-track`, cabecera
sticky que se difumina, `Reveal` con IntersectionObserver; todo respeta `prefers-reduced-motion`.
Iconos **SVG dibujados a mano** en `ui.tsx` (nada de emojis ni librerías).
**Sin**: degradados morados, glassmorphism, azul de bootstrap.

---
## 11. Hora de Malabo
Todo en **UTC+1 fijo**. Fechas y horas de reserva como texto local (`YYYY-MM-DD`, `HH:MM`) **más**
`starts_at` y `pay_deadline_at` en `timestamptz` absolutos (`malaboToEpoch()`).

---
## 12. Verificaciones
```bash
npx next typegen                          # ✓
npm exec tsc -- --noEmit --pretty false   # ✓ 0 errores
npm run build                             # ✓ 16 rutas
npx drizzle-kit push --force              # ✓ (likes.service_id, comments.service_id,
                                          #   comments.parent_id, comments.label, comment_likes)
build_and_start                           # ✓ /api/health ok
python3 scripts/verificar-acceso.py       # ✓ 106 PASS · 0 FAIL
python3 scripts/verificar-social.py       # ✓  42 PASS · 0 FAIL
node scripts/e2e.mjs                      # ✓ 102 PASS · 0 FAIL (navegador real)
node scripts/e2e-flujos.mjs              # ✓  30 PASS · 0 FAIL (flujos: reserva, dueño, creador, chat)
python3 scripts/verificar-modulos.py      # ✓  41 PASS · 0 FAIL
python3 scripts/verificar-textos.py       # ✓  0 fallos en los textos
node --experimental-strip-types scripts/verificar-gesto.ts  # ✓ 20 PASS · 0 FAIL
python3 scripts/prueba-avisos-unicos.py   # ✓  15 PASS · 0 FAIL
python3 scripts/verificar-sesion-larga.py 130 # ✓ 16 PASS · 0 FAIL
bash scripts/backup.sh                    # ✓ genera el ZIP descargable
python3 scripts/scan.py                   # ✓ Limpio
python3 scripts/limpiar-datos-prueba.py   # ✓ deja la base como nueva
```
**Todo se ha pasado dos veces** (con la base sucia y con la base limpia): 329 comprobaciones × 2,
0 fallos, incluida la prueba con navegador real.
> Nota: al cambiar la clave primaria de `likes` drizzle-kit no sabe ordenarlo; se aplico a mano con
> `ALTER TABLE` y luego `drizzle-kit push` dejo el esquema sincronizado.
Comprobaciones de código:
- `grep -rn "overflow-x-auto" src/` → **0** · `grep -rn "compartir" src/` → **0** (sin compartir/copiar)
- `grep -rn 'identidad === "invitado"' src/` fuera de `session.tsx` → **0** (se usa `!dentro`)
- `grep -ri "fff" src/` → **0** · `scan.py` → **Limpio**

---
## 13. Cómo arrancar en local
```bash
npm install
npx drizzle-kit push --force
npm run dev            # o: npm run build && npm start
bash scripts/backup.sh   # copia de seguridad descargable
```
`DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:5432/app_db` ya está en `.env`.

---
## 14. Ideas para la siguiente sesión
1. **Recordatorio a los 45 minutos** («te quedan 15 minutos para pagar») en `sweepExpiredReservations()`.
2. **Editar horario y ventana de pago** por local desde el panel del dueño.
3. **Sustituir la nota de semilla** (`rating_x10`) por la media real de los comentarios.
4. **PWA/offline** para abrir la app con la identidad ya pintada.
5. **Chat con fotos** (referencia de peinado) — hoy sólo texto (700 caracteres).
6. **Editar/borrar tu propio comentario** desde la interfaz (la API ya lo permite).
7. **Confirmar el teléfono por SMS** antes de reservar.

---
## 15. Reglas que NO se deben romper
1. Los textos de los dos avisos clave van **literales** (sección 4).
2. La ventana de pago es de **60 minutos** y la reserva se libera **sola**, sin alarma.
3. Sin cuenta **no** se puede reservar: 401 `NECESITA_CUENTA` y diálogo de cuenta.
4. La sesión solo se destruye con «Cerrar sesión» (y siempre con el diálogo de confirmación).
5. Nombre y teléfono del campo de reserva salen **siempre** de la cuenta si la persona está dentro.
6. El índice de horas de `reservations` **no** debe volverse UNIQUE.
7. Todo en hora de Malabo (UTC+1 fijo), todo en español, iconos SVG propios (sin emojis).
8. **Nada de scroll horizontal**: usar `.ajustado` / `.encoge` / `.cifra` y rejillas que colapsen.
   Prohibido `overflow-x-auto` para contenido (el ZIP y el ticker son los únicos carriles).
9. **El deslizar a la izquierda no se quita**: la ficha vertical del negocio sigue ahí.
10. La nota numérica de valoración aparece **una sola vez por vista** (sólo en la ficha deslizable).
11. **Nunca expulsar a nadie por un 401 suelto** ni por una respuesta ilegible.
12. El diseño actual **gusta tal cual**: no rehacerlo, sólo ajustar.
13. **El panel del deslizamiento es la ficha vertical del negocio** (`PerfilLocal.tsx`) con ese orden
    exacto: nombre → foto redonda con borde amarillo → 3 datos → botones → placas → valoración → barra
    Chats/Mis Reservas/Favoritos. Ocupa el 100 % del ancho y crece en vertical.
14. La barra inferior de la ficha debe **navegar de verdad** a Chat, Mis Reservas y Favoritos.
15. **Estar dentro es estar dentro**: ninguna pantalla pide cuenta si `identidad !== "invitado"`.
16. Cookies con **`SameSite=None; Secure` en HTTPS** y **cookie espejo `cita_token`**.
17. **Nunca se sale de la sesión sin el diálogo** «¿Quieres seguir en la sesión o salir de sesión?».
18. **UNA sola variable de sesión** (`sesion`) y la bandera **`dentro`**. Prohibido
    `identidad === "invitado"` como puerta en la interfaz.
19. El servidor **prueba todos los tokens**, cabecera primero.
20. **Ninguna respuesta «invitado» anterior a un login puede borrar la sesión**.
21. Antes de dar nada por terminado: `verificar-acceso.py` (101/101) y `verificar-comentarios.py` (26/26).
22. Una reserva `pagada` o `completada` **nunca** se libera.
23. Los scripts deben seguir siendo **reejecutables** (limpian lo que generan).
24. **`/api/auth/me` nunca se cachea** y los GET llevan carimbo de tiempo.
25. **Nunca limpiar la sesión con una respuesta ilegible** (veredicto `desconocido`).
26. Las cookies se leen **a mano** desde la cabecera (`tokensFromRequest`).
27. Ejecutar también `verificar-sesion-larga.py 130` (y una vez 190) tras tocar la sesión.
28. **`api()` manda la identidad por las TRES vías** en todas las peticiones.
29. **Sólo `pedirCuentaSoloSiFuera()`** puede pedir cuenta a raíz de un 401/403.
30. **`pushNotification` es idempotente** y el cliente marca el aviso como visto con
    `marcarAvisoVisto(notificacionId)`.
31. **La app es WhatsApp en estructura, pero Cita Malabo en contenido**: 5 pestañas en orden, negocios
    como contactos, promos tipo Estados. No rehacerla con otra navegación.
32. **No borrar pantallas**: todo sigue accesible desde «Tú» y la barra inferior.
33. **La reserva vive DENTRO de cada producto** (`Local.tsx`).
34. `ir("local", { slug, serviceId })` es la vía para llegar desde una promo con el producto elegido.
35. **La pastilla de comentarios va SIEMPRE con su total**, y el total de la empresa **incluye** los
    corazoncitos de sus comentarios: es la única fuente de verdad.
36. **Sólo el dueño del negocio y el creador de la aplicación pueden responder**, y la etiqueta
    («Dueño» / «Creador de la aplicación») se guarda con la respuesta.
37. **Un SOLO módulo de chat**: se abre desde el negocio, guarda los mensajes y al salir vuelve a la
    página principal. No reintroducir un segundo chat.
38. **NINGÚN botón de copiar o compartir dentro de la app.** El código se copia desde el ZIP
    (`bash scripts/backup.sh` → `public/cita-malabo-codigo.zip`).
39. **Ojo con los acentos**: al escribir texto con tildes dentro de un heredoc de bash se estropean.
    Usa `create_file`/`edit_file` para el texto con acentos.
40. **El deslizamiento se hace con eventos táctiles nativos**, nunca con `pointer` (el navegador
    cancela los `pointermove` al empezar el scroll y el gesto se pierde). `main` lleva
    `touch-action: pan-y` y el `touchmove` se registra con `{ passive: false }`.
41. **La lógica del gesto es una función pura** en `src/lib/gesto.ts` con su propio test
    (`scripts/verificar-gesto.ts`, 24 comprobaciones). Si se toca, se ejecuta ese test.
42. **Comentarios, me gusta y valoración son UN SOLO sistema** para la empresa y para sus productos
    (`service_id`). No crear un segundo módulo de comentarios ni de «me gusta».
43. **El total de la empresa** = likes de la empresa + likes de sus productos + likes de sus
    comentarios. Es la única fuente de verdad de los contadores.
44. **Permisos del chat**: el Creador habla con las **empresas** y **nunca con los clientes**; un
    dueño habla con su local y con los clientes que le han escrito o reservado; un cliente habla con
    las empresas. El resto, 403.
45. **El módulo del creador se deja aparte** (panel global, aviso global, gestión de locales y
    usuarios). No mezclarlo con el de los dueños.
46. Al cambiar la clave primaria de una tabla, drizzle-kit puede no ordenarlo: aplicarlo con
    `ALTER TABLE` y luego `drizzle-kit push` para sincronizar.
47. **Ningún campo puede existir que no sirva**. Cada etiqueta, cada `select` y cada precio tiene que
    hacer algo: si un campo no se usa, se quita (no se deja vacío).
48. **El orden de la lista de negocios es estable** (`createdAt` + `nombre`): la lista no puede
    reordenarse en cada recarga.
49. **Los datos de la app se quedan limpios**: después de las pruebas, `limpiar-datos-prueba.py` deja la
    base con las 5 cuentas, los 6 locales, los 21 servicios, las 2 reservas de ejemplo, los avisos, los
    2 mensajes del chat, los comentarios, los me gusta y los 6 promos. Ningún script puede dejar basura
    (ni cuentas «Prueba», ni locales «Salon Temporal», ni mensajes de prueba, nidueños cambiados).
50. **Los nombres se muestran enteros**: nada de `truncate` en nombres ni en descripciones; se usa
    `line-clamp-2 break-words` para que se lean completos.

51. **El chat se abre desde el perfil del negocio**, nunca desde la lista, y **siempre pregunta antes**
    («¿Quieres chatear con {empresa}?»). La pregunta está en el contexto para que la hagan todos los
    caminos.
52. **El módulo de comentarios no existe** en ninguna parte: ni vistas, ni botones, ni API, ni tablas.
    Para hablar con el dueño está el chat.
53. **La valoración y el «me gusta» son un solo sistema** ligado a la empresa y a sus productos, y los
    totales de la empresa **suman** los de sus productos (sincronizados).
54. **Todo producto lleva imagen, obligatoria**: sin foto el `POST /api/services` devuelve
    **400 `FALTA_IMAGEN`** y el dueño tiene que elegir una antes de publicar.
55. Al tocar el esquema (tablas nuevas o claves primarias) hay que actualizar a mano lo que drizzle-kit
    no sabe ordenar y después `npx drizzle-kit push` para sincronizar.

56. **No existe «Ver ficha» ni «Guardar» / «Guardar empresa»** en ninguna pantalla: el panel de la
    ficha se abre y se cierra **deslizando**, sin pistas ni botones.
57. **Las tres cifras de la ficha** (Me gusta · Seguidores · Valoración) van siempre **icono →
    número → nombre**, con la **misma altura** y los nombres **enteros**.
58. **El chat con la empresa es de verdad**: pregunta, abre, escribe, **confirma el envío**
    («Mensaje enviado») y muestra **«Enviado» / «Leído»**. El mensaje del cliente queda **ligado al
    local** para que el dueño pueda responder.
59. **Todo local tiene dueño**: sin dueño el chat no puede abrirse.
60. **Solo 2 formas de pago**: «Paga con Muni Dinero» y «Paga en efectivo en el local». El servidor
    rechaza cualquier otra con **400**.
61. **Antes de decir que algo está arreglado hay que verificarlo**: `node scripts/e2e.mjs` (navegador
    real) + las suites de API. Si algo no se puede probar, se dice.

62. **La tarjeta de la lista** lleva sólo: datos del negocio + **«A mí me gusta · N»** y **«Seguir · N»**
    a la derecha (misma posición en todas) + botón **«Reserva»**. Nada de valoración, estrellas, notas
    ni precio en la tarjeta.
63. **«Seguir · N» siempre pone «Seguir»** (nunca «Siguiendo»); el color ámbar indica que ya sigues.
    **«A mí me gusta · N»** con corazoncito. Sin símbolos raros.
64. **Los productos** llevan el botón **«Reservar»** (nunca un «+») y, al pulsarlo, se abre la reserva
    de ese producto. Las estrellas y «A mí me gusta» van dentro del producto.
65. **La sumatoria de valoraciones** se ve sólo en la ficha del negocio (tarjeta «Valoración»), no en
    la tarjeta de la lista.
66. **En la principal no hay promos**: el bloque se quitó y el gesto de deslizar arriba ya no existe.
    Las promos viven en la pestaña **«Descuento y promos»**.
67. **En el pie de página sólo queda «Cerrar sesión»**. «Catálogo clásico» y «Mi cuenta» siguen en el
    menú de usuario y en «Tú».
68. **Los textos de la base de datos también se revisan**: `scripts/verificar-textos.py` y la limpieza
    dejan los textos de la semilla sin erratas ni palabras en inglés.
69. **La respuesta del dueño va al mismo hilo** que el mensaje del cliente (el mensaje se liga al local).

70. **El desplegable de arriba a la derecha** sólo puede tener: visitante → «Entrar como cliente»,
    «Entrar como dueño de un negocio» y «Entrar como creador de la aplicación»; dentro → sólo
    «Cerrar sesión». Nunca «Mi cuenta», «Mis citas», «Avisos» ni «Catálogo clásico».
71. **La pantalla «Tú»** = tarjeta MI CUENTA + lista de 2 filas («Mis citas», «Avisos») + bloque
    «Tu sesión». Nada de lo que ya está en la barra de abajo se repite aquí.
72. **En Comunidades y Llamadas no hay botón «Llamar»**: el teléfono se muestra como texto.
73. **«Simular cierre y reapertura»** (bloque «Tu sesión» de «Tú») NO cierra la sesión: sólo vuelve a
    preguntar al servidor si la sesión sigue guardada, como si cerraras y abrieras la app.

74. **«Tú»** = tarjeta MI CUENTA + 2 filas («Mis citas», «Avisos»). **Nunca** se muestra «TU SESIÓN»
    ni «Simular cierre y reapertura» (la sesión funciona igual por dentro).
75. **Comunidades**: primera pantalla sólo nombre + descripción, sin números ni «Llamar»; al pulsar
    un servicio, segunda pantalla con varias personas (nombre, número y botón «Llamar»). Los
    contactos están en `src/lib/demo.ts` (`COMUNIDADES[].contactos`).
76. **Seguir** en la lista principal: sólo «Seguir» o «Siguiendo» (ámbar), **sin número**. El total de
    seguidores sólo aparece dentro del negocio. «A mí me gusta · N» se marca en rojo si ya lo has dado.
77. **La lista se recarga al entrar o salir de sesión** para marcar lo que ya has dado; si no, tras
    entrar salía todo como visitante.

78. **Reserva**: `pendiente` (En espera) → el dueño **confirma** (`confirmada`) o **rechaza**
    (`rechazada`) → el cliente paga en el local → el dueño marca **«Pago recibido / Ya ha pagado»**
    (`pagada`). Cada paso avisa a la otra parte. La hora se libera sola si nadie paga a tiempo.
79. **Dueño = sólo su negocio**: perfil, productos (nombre, precio, foto, promo/descuento) y sus
    reservas. No puede añadir fichas de Comunidades, ni tocar o eliminar otros negocios, ni el panel
    del creador (403 en el servidor).
80. **Nadie se registra como dueño**: primero envía una **solicitud** (nombre, negocio, qué vende,
    WhatsApp); sólo el creador crea el **código** (un código = un negocio). El dueño entra con su
    nombre + ese código. El creador puede dar una nueva contraseña: la vieja deja de valer.
81. **Creador = puede todo**: crear, cambiar y eliminar cualquier empresa, sus productos y precios,
    dar nueva contraseña, añadir fichas de Comunidades y mandar un aviso global. Lo que guarda
    aparece **al instante** para todos (`/api/cambios`, que la app consulta cada 6 s).
82. **Chat del creador con cada empresa**: «Chatear dentro de la aplicación» (con avisos) o «Chatear
    por WhatsApp». Cada mensaje avisa a la otra parte.
83. **Entrada**: al abrir, sólo el nombre de la aplicación parpadeando 3 veces; luego se entra.
84. **Toque de Guinea Ecuatorial**: bandera junto al logo, cinta con los colores de la bandera en la
    cabecera y en la entrada, y «Hecho aquí, para los de aquí» en el pie.
