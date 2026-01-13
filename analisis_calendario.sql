-- ============================================
-- ANÁLISIS DE TABLAS DE CALENDARIO EN ODOO
-- ============================================

-- 1. ESTRUCTURA DE LA TABLA PRINCIPAL: calendar_event
-- ============================================
SELECT 
    column_name,
    data_type,
    character_maximum_length,
    is_nullable,
    column_default
FROM information_schema.columns
WHERE table_name = 'calendar_event'
ORDER BY ordinal_position;

-- 2. ESTRUCTURA DE TABLAS RELACIONADAS
-- ============================================

-- Tabla de usuarios/partners
SELECT 
    column_name,
    data_type,
    is_nullable
FROM information_schema.columns
WHERE table_name = 'res_users'
ORDER BY ordinal_position;

-- Tabla de partners
SELECT 
    column_name,
    data_type,
    is_nullable
FROM information_schema.columns
WHERE table_name = 'res_partner'
ORDER BY ordinal_position;

-- Tabla pivote: Relación muchos a muchos
SELECT 
    column_name,
    data_type,
    is_nullable
FROM information_schema.columns
WHERE table_name = 'calendar_event_res_partner_rel'
ORDER BY ordinal_position;

-- 3. ANÁLISIS DE CAMPOS DE FECHA Y TIMEZONE
-- ============================================
-- Verificar si las fechas están en UTC (timestamp without time zone)
SELECT 
    column_name,
    data_type,
    datetime_precision
FROM information_schema.columns
WHERE table_name = 'calendar_event' 
    AND (column_name LIKE '%date%' OR column_name LIKE '%time%')
ORDER BY column_name;

-- 4. ANÁLISIS DE RECURRENCIA
-- ============================================
-- Verificar si existe campo rrule o similar para eventos recurrentes
SELECT 
    column_name,
    data_type
FROM information_schema.columns
WHERE table_name = 'calendar_event' 
    AND (column_name LIKE '%rrule%' 
         OR column_name LIKE '%recur%' 
         OR column_name LIKE '%repeat%')
ORDER BY column_name;

-- Ver muestra de eventos recurrentes
SELECT 
    id,
    name,
    start,
    stop,
    recurrence_id,
    allday,
    active
FROM calendar_event
WHERE recurrence_id IS NOT NULL
LIMIT 10;

-- 5. QUERY DE EJEMPLO: Disponibilidad de usuario
-- ============================================
-- ¿El usuario ID 45 tiene eventos entre '2023-10-27 08:00' y '2023-10-27 12:00'?
-- NOTA: Ajustar las fechas según tu zona horaria (Odoo guarda en UTC)

SELECT 
    ce.id,
    ce.name,
    ce.start,
    ce.stop,
    ce.allday,
    rp.name as partner_name,
    rp.id as partner_id
FROM calendar_event ce
INNER JOIN calendar_event_res_partner_rel rel 
    ON ce.id = rel.calendar_event_id
INNER JOIN res_partner rp 
    ON rel.res_partner_id = rp.id
WHERE rp.id = 45  -- ID del usuario/partner
    AND ce.active = true
    AND (
        -- Evento que empieza dentro del rango
        (ce.start >= '2023-10-27 08:00:00'::timestamp 
         AND ce.start < '2023-10-27 12:00:00'::timestamp)
        OR
        -- Evento que termina dentro del rango
        (ce.stop > '2023-10-27 08:00:00'::timestamp 
         AND ce.stop <= '2023-10-27 12:00:00'::timestamp)
        OR
        -- Evento que cubre todo el rango
        (ce.start <= '2023-10-27 08:00:00'::timestamp 
         AND ce.stop >= '2023-10-27 12:00:00'::timestamp)
    )
ORDER BY ce.start;

-- 6. ANÁLISIS DE EVENTOS RECURRENTES
-- ============================================
-- Ver cómo se almacenan los eventos recurrentes
SELECT 
    ce.id,
    ce.name,
    ce.start,
    ce.recurrence_id,
    ce.recurrency,
    ce.rrule,
    ce.rrule_type,
    COUNT(*) OVER (PARTITION BY ce.recurrence_id) as total_occurrences
FROM calendar_event ce
WHERE ce.recurrence_id IS NOT NULL
ORDER BY ce.recurrence_id, ce.start
LIMIT 20;

-- 7. CONTEO DE EVENTOS POR TIPO
-- ============================================
SELECT 
    CASE 
        WHEN recurrence_id IS NOT NULL THEN 'Recurrente'
        ELSE 'Simple'
    END as tipo_evento,
    COUNT(*) as cantidad
FROM calendar_event
WHERE active = true
GROUP BY 
    CASE 
        WHEN recurrence_id IS NOT NULL THEN 'Recurrente'
        ELSE 'Simple'
    END;

-- 8. VERIFICACIÓN DE ÍNDICES
-- ============================================
-- Ver índices en calendar_event para optimización
SELECT 
    indexname,
    indexdef
FROM pg_indexes
WHERE tablename = 'calendar_event';

-- Índices en tabla pivote
SELECT 
    indexname,
    indexdef
FROM pg_indexes
WHERE tablename = 'calendar_event_res_partner_rel';



