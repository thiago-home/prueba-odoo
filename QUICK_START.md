# Guía Rápida de Inicio

## Configuración Actual

- **Base de datos**: `odoo-db`
- **Usuario Odoo**: example@gmail.com
- **Password Odoo**: Santi300++
- **PostgreSQL**: localhost:5432 (usuario: `odoo`, password: `odoo`)

## Pasos para Completar el Análisis

### 1. Verificar que Odoo esté corriendo

```bash
docker ps
# Deberías ver los contenedores practicadeodoo-odoo-1 y practicadeodoo-db-1
```

### 2. Instalar Módulo de Calendario en Odoo

**IMPORTANTE**: La tabla `calendar_event` solo existe si el módulo de calendario está instalado.

1. Abre http://localhost:8069
2. Inicia sesión con:
   - Email: `example@gmail.com`
   - Password: `Santi300++`
3. Activa el **Modo Desarrollador**:
   - Haz clic en tu avatar (esquina superior derecha)
   - Selecciona "Activar modo desarrollador"
4. Instala el módulo de Calendario:
   - Ve a **Apps** (Aplicaciones)
   - Busca **"Calendar"** o **"Calendario"**
   - Haz clic en **Instalar**

### 3. Crear Eventos de Prueba

1. En Odoo, ve a **Calendario**
2. Crea algunos eventos:
   - Eventos simples (una sola vez)
   - Eventos recurrentes (diarios, semanales)
3. Asigna usuarios/partners a los eventos

### 4. Configurar Variables de Entorno

Crea un archivo `.env` (o usa variables de entorno):

```bash
DB_HOST=localhost
DB_PORT=5432
DB_NAME=odoo-db
DB_USER=odoo
DB_PASSWORD=odoo
TIMEZONE=America/Mexico_City
```

### 5. Ejecutar Scripts de Análisis

```bash
# Instalar dependencias (si no lo has hecho)
npm install

# Analizar schema de tablas
node analyze-schema.js

# Consultar disponibilidad de un usuario
# (Reemplaza 45 con el ID real de un usuario/partner)
node query-availability.js 45 "2023-10-27 08:00" "2023-10-27 12:00"
```

### 6. Obtener ID de Usuario/Partner

Para obtener el ID de un usuario para las consultas:

```bash
# Conectarse a PostgreSQL
docker-compose exec db psql -U odoo -d odoo-db

# Dentro de psql, ejecutar:
SELECT id, name, email FROM res_partner WHERE email = 'example@gmail.com';
# O ver todos los partners:
SELECT id, name, email FROM res_partner LIMIT 10;

# Salir de psql
\q
```

### 7. Ejecutar Análisis SQL Completo

```bash
psql -h localhost -U odoo -d odoo-db -f analisis_calendario.sql
```

## Verificar que Todo Funciona

```bash
# 1. Verificar que la tabla existe
docker-compose exec db psql -U odoo -d odoo-db -c "\d calendar_event"

# 2. Ver eventos existentes
docker-compose exec db psql -U odoo -d odoo-db -c "SELECT COUNT(*) FROM calendar_event;"

# 3. Ejecutar script de análisis
node analyze-schema.js
```

## Troubleshooting

### Error: "relation calendar_event does not exist"

✅ **Solución**: Instala el módulo de Calendario en Odoo (ver paso 2 arriba)

### Error de conexión a la base de datos

✅ **Verifica**:
- Que los contenedores estén corriendo: `docker ps`
- Que el nombre de la BD sea correcto: `odoo-db`
- Las credenciales en `.env` o variables de entorno

### No hay eventos en la base de datos

✅ **Solución**: Crea eventos de prueba en Odoo (ver paso 3 arriba)

## Siguiente Paso

Una vez que tengas eventos creados, puedes:
1. Analizar cómo se almacenan los eventos recurrentes
2. Probar las queries de disponibilidad
3. Validar el manejo de timezone
4. Completar el análisis del spike


