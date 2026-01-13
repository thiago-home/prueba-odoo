# Instalar Módulo de Calendario en Odoo

## Problema

La tabla `calendar_event` no existe porque el módulo de calendario no está instalado en Odoo.

## Solución: Instalar Módulo de Calendario

### Paso 1: Acceder a Odoo

1. Abre tu navegador y ve a: **http://localhost:8069**
2. Inicia sesión con tus credenciales:
   - **Email**: example@gmail.com
   - **Password**: Santi300++

### Paso 2: Activar Modo Desarrollador

1. En la esquina superior derecha, haz clic en tu avatar/perfil
2. Selecciona **"Activar modo desarrollador"** (o "Activate Developer Mode")
3. Esto habilitará opciones adicionales en el menú

### Paso 3: Instalar Módulo de Calendario

1. Ve al menú **"Apps"** (Aplicaciones)
2. Haz clic en **"Actualizar lista de aplicaciones"** (Update Apps List) si es necesario
3. En el buscador, escribe **"Calendar"** o **"Calendario"**
4. Busca el módulo **"Calendar"** o **"Calendario"**
5. Haz clic en **"Instalar"** (Install)

### Paso 4: Verificar Instalación

Después de instalar, verifica que las tablas se hayan creado:

```bash
# Verificar que la tabla existe
docker-compose exec db psql -U odoo -d odoo-db -c "\d calendar_event"

# O ejecutar el script de análisis
node analyze-schema.js
```

## Configuración de Base de Datos

Si tu base de datos se llama `odoo-db` (no `odoo`), actualiza la configuración:

### Opción 1: Archivo .env

Crea un archivo `.env` en la raíz del proyecto:

```bash
DB_HOST=localhost
DB_PORT=5432
DB_NAME=odoo-db
DB_USER=odoo
DB_PASSWORD=odoo
TIMEZONE=America/Mexico_City
```

### Opción 2: Variables de entorno

```bash
export DB_NAME=odoo-db
node analyze-schema.js
```

## Verificar Tablas Creadas

Después de instalar el módulo de calendario, deberías ver estas tablas:

- `calendar_event` - Eventos principales
- `calendar_event_res_partner_rel` - Relación muchos a muchos
- `calendar_alarm` - Alarmas de eventos
- `calendar_attendee` - Asistentes

## Crear Eventos de Prueba

1. En Odoo, ve a **"Calendario"** (Calendar)
2. Crea algunos eventos de prueba:
   - Eventos simples
   - Eventos recurrentes (diarios, semanales, etc.)
3. Asigna usuarios/partners a los eventos

Luego podrás ejecutar los scripts de análisis.

## Troubleshooting

### Error: "relation calendar_event does not exist"

- ✅ Verifica que el módulo de calendario esté instalado
- ✅ Verifica el nombre de la base de datos (puede ser `odoo-db` en lugar de `odoo`)
- ✅ Asegúrate de estar conectado a la base de datos correcta

### Error de conexión a PostgreSQL

- ✅ Verifica que los contenedores estén corriendo: `docker ps`
- ✅ Verifica las credenciales en `.env` o variables de entorno
- ✅ Prueba la conexión: `psql -h localhost -U odoo -d odoo-db`


