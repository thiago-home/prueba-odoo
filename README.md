# Análisis de Tablas de Calendario en Odoo

## Objetivo

Analizar la estructura de las tablas de calendario en PostgreSQL de Odoo para determinar si es viable realizar consultas SQL directas de disponibilidad y evitar el cuello de botella del API XML-RPC.

## Configuración del Entorno

### Prerrequisitos

- Docker y Docker Compose instalados
- Cliente SQL (DBeaver, pgAdmin, o psql)

### Iniciar Odoo con Docker Compose

```bash
# Iniciar los servicios
docker-compose up -d

# Ver logs
docker-compose logs -f odoo

# Detener los servicios
docker-compose down

# Detener y eliminar volúmenes (CUIDADO: borra datos)
docker-compose down -v
```

### Acceso

- **Odoo Web UI**: http://localhost:8069
- **PostgreSQL**: localhost:5432
  - Usuario: `odoo`
  - Contraseña: `odoo`
  - Base de datos: `odoo-db` (o el nombre que hayas configurado en Odoo)

### Solución de Problemas

#### Error: `KeyError: 'ir.http'`

Este error indica que la base de datos existe pero no está inicializada. **Solución rápida**:

```bash
# Detener y eliminar volúmenes (esto borra la BD corrupta)
docker-compose down -v

# Iniciar nuevamente
docker-compose up -d

# Acceder a http://localhost:8069 y completar el asistente de configuración
```

Ver `SOLUCION_ERROR.md` para más detalles y alternativas.

#### Error: `relation "calendar_event" does not exist`

Este error indica que el módulo de calendario no está instalado en Odoo. **Solución**:

1. Accede a http://localhost:8069 e inicia sesión
2. Activa el modo desarrollador (avatar → Activar modo desarrollador)
3. Ve a **Apps** → Busca **"Calendar"** → **Instalar**

Ver `INSTALAR_CALENDARIO.md` para instrucciones detalladas.

## Estructura de Tablas

### Diagrama ER Simplificado

```
┌─────────────────┐
│  calendar_event │ (Tabla principal)
│─────────────────│
│ id (PK)         │
│ name            │
│ start           │──┐
│ stop            │  │
│ allday          │  │
│ recurrence_id   │──┼──┐
│ rrule           │  │  │
│ active          │  │  │
└─────────────────┘  │  │
                     │  │
┌─────────────────────┘  │
│ calendar_event_res_    │ (Tabla pivote)
│ partner_rel            │
│─────────────────────│  │
│ calendar_event_id (FK)│──┘
│ res_partner_id (FK)   │──┐
└───────────────────────┘  │
                           │
┌──────────────────────────┘
│  res_partner              │
│──────────────────────────│
│ id (PK)                   │
│ name                      │
│ email                     │
│ active                    │
└──────────────────────────┘
         │
         │ (relación)
         │
┌────────▼──────────┐
│  res_users         │
│────────────────────│
│ id (PK)            │
│ partner_id (FK)    │──┐
│ login              │  │
│ active             │  │
└────────────────────┘  │
                       │
                       └───┐
                           │
                  ┌────────▼──────────┐
                  │  res_partner      │
                  │  (mismo que arriba)│
                  └───────────────────┘
```

### Tablas Clave

1. **calendar_event**: Tabla principal de eventos
   - `id`: Identificador único
   - `name`: Nombre del evento
   - `start`: Fecha/hora de inicio (UTC)
   - `stop`: Fecha/hora de fin (UTC)
   - `allday`: Si es evento de todo el día
   - `recurrence_id`: ID del evento padre si es recurrente
   - `rrule`: Regla de recurrencia (iCalendar format)
   - `active`: Si el evento está activo

2. **res_partner**: Tabla de contactos/partners
   - `id`: Identificador único
   - `name`: Nombre del partner
   - `email`: Email del partner

3. **res_users**: Tabla de usuarios
   - `id`: Identificador único
   - `partner_id`: FK a res_partner
   - `login`: Usuario de login

4. **calendar_event_res_partner_rel**: Tabla pivote (muchos a muchos)
   - `calendar_event_id`: FK a calendar_event
   - `res_partner_id`: FK a res_partner

## Consultas SQL de Ejemplo

### Query de Disponibilidad

```sql
-- ¿El usuario ID 45 tiene eventos entre '2023-10-27 08:00' y '2023-10-27 12:00'?
-- IMPORTANTE: Las fechas en Odoo están en UTC

SELECT 
    ce.id,
    ce.name,
    ce.start AT TIME ZONE 'UTC' AT TIME ZONE 'America/Mexico_City' as start_local,
    ce.stop AT TIME ZONE 'UTC' AT TIME ZONE 'America/Mexico_City' as stop_local,
    ce.allday,
    rp.name as partner_name
FROM calendar_event ce
INNER JOIN calendar_event_res_partner_rel rel 
    ON ce.id = rel.calendar_event_id
INNER JOIN res_partner rp 
    ON rel.res_partner_id = rp.id
WHERE rp.id = 45
    AND ce.active = true
    AND (
        (ce.start >= '2023-10-27 08:00:00'::timestamp AT TIME ZONE 'America/Mexico_City' AT TIME ZONE 'UTC'
         AND ce.start < '2023-10-27 12:00:00'::timestamp AT TIME ZONE 'America/Mexico_City' AT TIME ZONE 'UTC')
        OR
        (ce.stop > '2023-10-27 08:00:00'::timestamp AT TIME ZONE 'America/Mexico_City' AT TIME ZONE 'UTC'
         AND ce.stop <= '2023-10-27 12:00:00'::timestamp AT TIME ZONE 'America/Mexico_City' AT TIME ZONE 'UTC')
        OR
        (ce.start <= '2023-10-27 08:00:00'::timestamp AT TIME ZONE 'America/Mexico_City' AT TIME ZONE 'UTC'
         AND ce.stop >= '2023-10-27 12:00:00'::timestamp AT TIME ZONE 'America/Mexico_City' AT TIME ZONE 'UTC')
    )
ORDER BY ce.start;
```

### Análisis de Eventos Recurrentes

```sql
-- Ver cómo se almacenan eventos recurrentes
SELECT 
    ce.id,
    ce.name,
    ce.start,
    ce.recurrence_id,
    ce.rrule,
    COUNT(*) OVER (PARTITION BY ce.recurrence_id) as total_occurrences
FROM calendar_event ce
WHERE ce.recurrence_id IS NOT NULL
ORDER BY ce.recurrence_id, ce.start;
```

## Manejo de Timezone

### ⚠️ IMPORTANTE: UTC en Odoo

Odoo almacena todas las fechas en **UTC** (`timestamp without time zone`). Para consultas:

1. **Convertir hora local a UTC antes de consultar**:
```sql
-- Ejemplo: Convertir '2023-10-27 08:00' hora local (America/Mexico_City) a UTC
SELECT '2023-10-27 08:00:00'::timestamp AT TIME ZONE 'America/Mexico_City' AT TIME ZONE 'UTC';
```

2. **Convertir UTC a hora local al mostrar**:
```sql
-- Ejemplo: Convertir UTC a hora local
SELECT start AT TIME ZONE 'UTC' AT TIME ZONE 'America/Mexico_City' as start_local
FROM calendar_event;
```

## Análisis de Recurrencia

### Estrategia de Odoo

Odoo maneja eventos recurrentes de dos formas:

1. **Eventos recurrentes simples**: Se crean múltiples filas en `calendar_event`, todas con el mismo `recurrence_id`
2. **Eventos con rrule**: Se almacena la regla de recurrencia en el campo `rrule` (formato iCalendar RFC 5545)

### Ejemplo de rrule

```
FREQ=DAILY;INTERVAL=1;COUNT=10
FREQ=WEEKLY;BYDAY=MO,WE,FR;INTERVAL=1
FREQ=MONTHLY;BYDAY=1MO;INTERVAL=1
```

## Veredicto: ¿Es seguro usar SQL directo?

### ✅ Ventajas

1. **Performance**: Consultas SQL directas son mucho más rápidas que XML-RPC
2. **Simplicidad**: Para eventos simples, las queries son directas
3. **Control**: Acceso directo a los datos sin capas intermedias

### ⚠️ Consideraciones

1. **Eventos Recurrentes**: 
   - Si Odoo crea múltiples filas, es fácil consultarlas
   - Si usa `rrule`, necesitarás una librería para expandir las reglas (ej: `rrule.js` en Node.js)
   
2. **Timezone**: 
   - Debes manejar conversiones UTC ↔ Local cuidadosamente
   - Considera horarios de verano

3. **Sincronización**:
   - Los datos pueden cambiar en Odoo mientras consultas
   - Considera usar transacciones de solo lectura

4. **Mantenibilidad**:
   - Si Odoo cambia el schema, tus queries pueden romperse
   - Documenta bien las dependencias

### 📋 Recomendación

**Para eventos simples**: ✅ **SÍ, es viable y recomendado**

**Para eventos recurrentes**:
- Si Odoo crea múltiples filas: ✅ **SÍ, es viable**
- Si solo usa `rrule`: ⚠️ **Requiere lógica adicional** para expandir reglas

### Estrategia Híbrida Recomendada

1. Consultar eventos simples directamente con SQL
2. Para eventos recurrentes:
   - Si hay filas expandidas: consultarlas directamente
   - Si solo hay `rrule`: usar una librería para expandir las reglas en memoria

## Scripts de Análisis

Ejecuta el script `analisis_calendario.sql` para:

1. Ver estructura de tablas
2. Analizar campos de fecha y timezone
3. Verificar estrategia de recurrencia
4. Probar queries de disponibilidad
5. Ver índices existentes

```bash
# Con psql (ajusta el nombre de la BD si es diferente)
psql -h localhost -U odoo -d odoo-db -f analisis_calendario.sql

# O importar en DBeaver/pgAdmin
# Base de datos: odoo-db (o el nombre que configuraste)
```

## Scripts Node.js

### Instalación

```bash
npm install
```

### Uso

```bash
# Consultar disponibilidad de un usuario
node query-availability.js 45 "2023-10-27 08:00" "2023-10-27 12:00"

# Analizar estructura de tablas
node analyze-schema.js
```

Ver `ENTREGABLES.md` para documentación completa de todos los entregables.

## Próximos Pasos

1. ✅ Ejecutar docker-compose y crear eventos de prueba
2. ✅ Ejecutar `analisis_calendario.sql` para entender el schema
3. ✅ Scripts Node.js para consultas (ver `query-availability.js`)
4. ⏭️ Crear eventos recurrentes y analizar cómo se almacenan
5. ⏭️ Probar queries contra BD de desarrollo real
6. ⏭️ Decidir estrategia final basada en los resultados


