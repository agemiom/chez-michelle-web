# Chez Michelle · Web

Catálogo de **Chez Michelle Pâtisserie** organizado por temporada (Navidad, Tortas y cheesecakes, Galletas, Postres para eventos, Brunch), con pedido por WhatsApp y un panel para administrar productos, fotos, precios y temporadas. Desarrollado por Hippo.

## Cómo está armado

```
docs/                    ← sitio estático (GitHub Pages), sin build
  index.html             ← catálogo público
  admin.html             ← panel de administración (con login)
  js/config.js           ← URL y clave pública de Supabase
  js/datos.js            ← capa de datos (Supabase o data/catalogo.json)
  js/main.js, admin.js
  css/style.css          ← colores y tipografías de la marca
  img/                   ← logo y fotos de productos
  data/catalogo.json     ← copia de los datos (se usa si config.js está vacío)
supabase/
  schema.sql             ← tablas, seguridad (RLS) y depósito de fotos
  seed.sql               ← 85 productos y 5 temporadas iniciales
```

- **Frontend:** HTML, CSS y JavaScript sin build; se publica tal cual en GitHub Pages.
- **Backend:** Supabase (Postgres, Auth y Storage). Proyecto `chez-michelle` (ref `ujkpfryxxqxldssobovp`, São Paulo, organización Hippo On).
- **Seguridad:** RLS activo en todas las tablas. El público solo lee temporadas, productos y datos de contacto. Las notas internas y la escritura requieren un usuario registrado en la tabla `admins`.

## Dar acceso al panel

1. Supabase → proyecto chez-michelle → **Authentication → Users → Add user** (email y contraseña).
2. **SQL Editor**:
   ```sql
   insert into public.admins (email) values ('nombre@email.com');
   ```
3. Entrar a `admin.html` con ese usuario.

## Ver en la computadora

Los navegadores no abren módulos de JavaScript con doble clic. Desde la carpeta `docs`:

```bash
npx serve .
```

y abrir la dirección que aparece (por ejemplo http://localhost:3000).

## Publicación

GitHub Pages publica la carpeta `/docs` de la rama `main`. Cada `git push` actualiza la web en uno o dos minutos. Para un dominio propio, cargarlo en **Settings → Pages → Custom domain**.

## Pendientes

- Menú de brunch del local (la temporada "Brunch en el local" está creada pero oculta).
- Fecha límite de pedidos de Navidad (hoy dice "[fecha límite]").
- Fotos de la tarta de peras y almendra y de la mini tarta de frutos secos.
- Revisar las notas internas de cada producto (por ejemplo, el precio de Carmela).


## Pedidos, pagos QR, delivery y reservas

**Para el cliente**
- En el carrito elige **Pick up** o **Delivery**. Con delivery escribe la dirección o comparte su ubicación.
- Al confirmar se crea el pedido y se abre `pedido.html`. Ahí ve el QR para pagar y el estado del pedido, que se actualiza solo.
- En `reservas.html` reserva el **brunch**: elige un turno con cupo y la reserva queda confirmada al instante. También puede pedir una **celebración**, que entra como solicitud para que Michelle la apruebe.

**Circuito del delivery**
1. Se confirma el pago, de una de dos formas:
   - el banco avisa a la función `pedidos?r=banco`;
   - Michelle toca *Confirmar pago* en el panel.
2. A todas las motos activas les llega por WhatsApp un mensaje con la dirección, el link de Google Maps y el pedido de que respondan con su precio.
3. La primera moto que responde se lleva el pedido. El cliente recibe por WhatsApp el costo del delivery, que también ve en su página de pedido. Al resto de las motos se les avisa que ya fue tomado.
4. El delivery se paga al motoquero o con un segundo QR, según lo que se elija en *Datos y pagos*.

**Modos de funcionamiento**
- **Manual (así funciona hoy):** el panel muestra cada mensaje con un botón *Enviar a +591…* que abre WhatsApp ya escrito. Si una moto responde por WhatsApp, su precio se carga en el pedido con *Asignar a esta moto*.
- **Automático:** se activa cuando cargás estos secretos en Supabase → Edge Functions → Secrets:

| Secreto | Qué es |
|---|---|
| `WA_TOKEN` y `WA_PHONE_ID` | WhatsApp Cloud API de Meta, con el número de Chez Michelle |
| `WA_VERIFY_TOKEN` y `WA_APP_SECRET` | Para el webhook de Meta. URL del webhook: `https://ujkpfryxxqxldssobovp.supabase.co/functions/v1/pedidos?r=wa` |
| `WA_TEMPLATE` | Plantilla aprobada por Meta, de tipo utilidad y con 1 variable. Hace falta para escribirle primero a un cliente o a una moto |
| `BANK_WEBHOOK_KEY` | Clave del aviso de pago del banco. URL: `.../functions/v1/pedidos?r=banco&key=CLAVE` |

En el aviso de pago, el banco tiene que mandar el código del pedido en la glosa o en la referencia, y el monto. Cada banco tiene su propio formato (BCP, BNB, Ganadero): hay que adaptarlo en `readBank()`, dentro de `supabase/functions/pedidos/index.ts`.

**Base de datos:** `supabase/pedidos.sql`. Desde la web pública nadie lee ni escribe directo las tablas de pedidos y reservas. Todo pasa por las funciones `create_order`, `get_order`, `create_reservation` y `brunch_availability`, que validan los datos y recalculan los precios del lado del servidor.
