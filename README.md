# ReservaLab

## Descripción del proyecto

**ReservaLab** es una aplicación web CRUD para gestionar la reserva de espacios y recursos, como salas, laboratorios, equipos y auditorios.

El sistema permite registrar usuarios, consultar recursos disponibles, crear reservas, modificar reservas existentes y cancelarlas. También incluye validación de conflictos de horario, calendario de disponibilidad, historial y roles de acceso.

### Funcionalidades principales

- Registro e inicio de sesión.
- Roles de administrador y usuario.
- Creación, consulta, edición y eliminación de recursos.
- Creación, consulta, modificación y cancelación de reservas.
- Validación de conflictos de horario.
- Calendario de disponibilidad.
- Historial de reservas.
- Buscador y filtros.
- Dashboard con estadísticas básicas.
- Mensajes de éxito y error.

### Roles

**Administrador**

- Gestiona todos los recursos.
- Consulta todas las reservas.
- Modifica o cancela cualquier reserva.
- Consulta estadísticas generales.

**Usuario**

- Consulta los recursos disponibles.
- Crea reservas.
- Modifica o cancela únicamente sus propias reservas.
- Consulta su historial personal.

---

## Modelo de base de datos

La aplicación utiliza una base de datos PostgreSQL alojada en Supabase.

### Tabla `profiles`

Almacena la información de los usuarios.

| Campo | Tipo | Descripción |
|---|---|---|
| `id` | UUID | Identificador del usuario |
| `name` | TEXT | Nombre del usuario |
| `email` | TEXT | Correo electrónico único |
| `role` | TEXT | Rol: `admin` o `user` |
| `created_at` | TIMESTAMPTZ | Fecha de creación |

### Tabla `resources`

Almacena los espacios o recursos que pueden reservarse.

| Campo | Tipo | Descripción |
|---|---|---|
| `id` | UUID | Identificador del recurso |
| `name` | TEXT | Nombre del recurso |
| `description` | TEXT | Descripción |
| `type` | TEXT | Tipo de recurso |
| `location` | TEXT | Ubicación |
| `capacity` | INTEGER | Capacidad |
| `status` | TEXT | `available` o `unavailable` |
| `created_at` | TIMESTAMPTZ | Fecha de creación |
| `updated_at` | TIMESTAMPTZ | Fecha de actualización |

### Tabla `reservations`

Almacena las reservas realizadas.

| Campo | Tipo | Descripción |
|---|---|---|
| `id` | UUID | Identificador de la reserva |
| `resource_id` | UUID | Recurso reservado |
| `user_id` | UUID | Usuario que realizó la reserva |
| `reservation_date` | DATE | Fecha de la reserva |
| `start_time` | TIME | Hora de inicio |
| `end_time` | TIME | Hora de finalización |
| `reason` | TEXT | Motivo de la reserva |
| `status` | TEXT | `active` o `cancelled` |
| `created_at` | TIMESTAMPTZ | Fecha de creación |
| `updated_at` | TIMESTAMPTZ | Fecha de actualización |

### Relaciones

- Un usuario puede realizar muchas reservas.
- Un recurso puede estar asociado con muchas reservas.
- Cada reserva pertenece a un usuario y a un recurso.

```mermaid
erDiagram
    PROFILES ||--o{ RESERVATIONS : realiza
    RESOURCES ||--o{ RESERVATIONS : recibe

    PROFILES {
        uuid id PK
        text name
        text email
        text role
    }

    RESOURCES {
        uuid id PK
        text name
        text type
        text location
        integer capacity
        text status
    }

    RESERVATIONS {
        uuid id PK
        uuid user_id FK
        uuid resource_id FK
        date reservation_date
        time start_time
        time end_time
        text reason
        text status
    }
```

---

## Tecnologías utilizadas

- HTML5
- CSS3
- JavaScript
- Node.js
- Supabase
- PostgreSQL
- Supabase Authentication
- API REST
- Git y GitHub
- Vercel

---

## URL del sistema desplegado

https://reservas-aslhynicol0936-2913s-projects.vercel.app

---

## Capturas de pantalla del sistema

### Inicio de sesión

<img width="630" height="370" alt="image" src="https://github.com/user-attachments/assets/69244ebe-c7b7-4a17-b440-d5bc18aecf90" />
<img width="630" height="370" alt="image" src="https://github.com/user-attachments/assets/e1278396-e29e-44e8-91f1-d39f661380d3" />

### Dashboard principal

<img width="630" height="370" alt="image" src="https://github.com/user-attachments/assets/8d30020a-7834-4b26-b133-673219038032" />

### Gestión de recursos

<img width="630" height="370" alt="image" src="https://github.com/user-attachments/assets/52cb5767-9a4e-4c25-bd9f-15d0d5c77c3d" />

### Gestión de reservas

<img width="630" height="370" alt="image" src="https://github.com/user-attachments/assets/901effb1-a24a-4e6b-9b43-13dd653b1254" />

### Historial de reservas

<img width="630" height="370" alt="image" src="https://github.com/user-attachments/assets/7b29fbfb-68f8-4439-9826-91552f6d234a" />
