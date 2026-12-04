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
