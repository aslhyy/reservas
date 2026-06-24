# ReservaLab

Aplicación web CRUD para gestionar reservas de espacios y recursos como salas, equipos, laboratorios o auditorios. Incluye autenticación, roles de usuario, calendario de disponibilidad, historial de reservas y validación de conflictos de horario.

## Tecnologías utilizadas

- HTML, CSS y JavaScript
- Node.js con Serverless Functions en Vercel
- Supabase Auth
- Supabase PostgreSQL
- Vercel para despliegue

## Funcionalidades

- Registro e inicio de sesión de usuarios.
- Roles `admin` y `user`.
- CRUD de recursos para administradores.
- CRUD de reservas para usuarios autenticados.
- Cancelación lógica de reservas.
- Validación de cruces de horario por recurso, fecha, hora inicial y hora final.
- Filtros por recurso, fecha y estado.
- Dashboard con estadísticas básicas.
- Calendario diario de disponibilidad.
- Historial de reservas.

## Modelo de base de datos

### profiles

Guarda los datos públicos del usuario autenticado.

- `id`: UUID relacionado con `auth.users`.
- `name`: nombre del usuario.
- `email`: correo único.
- `role`: `admin` o `user`.
- `created_at`: fecha de creación.

### resources

Representa salas, equipos, laboratorios u otros espacios disponibles.

- `id`: UUID.
- `name`: nombre del recurso.
- `description`: descripción.
- `type`: tipo de recurso.
- `location`: ubicación.
- `capacity`: capacidad.
- `status`: `available` o `unavailable`.
- `created_at`, `updated_at`: auditoría básica.

### reservations

Registra las solicitudes de reserva.

- `id`: UUID.
- `resource_id`: recurso reservado.
- `user_id`: usuario que reserva.
- `reservation_date`: fecha.
- `start_time`: hora inicial.
- `end_time`: hora final.
- `reason`: motivo.
- `status`: `active` o `cancelled`.
- `created_at`, `updated_at`: auditoría básica.

## Instalación local

1. Instalar Node.js.
2. Crear un proyecto en Supabase.
3. Ejecutar el script `supabase/schema.sql` en el editor SQL de Supabase.
4. Configurar estas variables de entorno:

```bash
SUPABASE_URL=https://tu-proyecto.supabase.co
SUPABASE_ANON_KEY=tu_anon_key
SUPABASE_SERVICE_ROLE_KEY=tu_service_role_key
```

5. Iniciar el servidor:

```bash
npm run dev
```

6. Abrir `http://localhost:3000`.

## Variables de entorno para Vercel

- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`

## Despliegue en Vercel

1. Subir el proyecto a GitHub.
2. Importar el repositorio desde Vercel.
3. Agregar las variables de entorno.
4. Desplegar.

URL del sistema desplegado:

```text
Pendiente: agregar la URL pública de Vercel.
```

## Crear un usuario administrador

Después de registrar un usuario, cambiar su rol desde Supabase SQL:

```sql
update public.profiles
set role = 'admin'
where email = 'correo@ejemplo.com';
```

## Capturas de pantalla

Agregar aquí capturas de:

- Inicio de sesión.
- Panel principal.
- Gestión de recursos.
- Gestión de reservas.
- Historial.
