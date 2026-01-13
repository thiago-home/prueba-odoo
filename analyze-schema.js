/**
 * Script Node.js para analizar el schema de tablas de calendario en Odoo
 * 
 * Uso:
 *   node analyze-schema.js
 */

const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: process.env.DB_PORT || 5432,
  database: process.env.DB_NAME || 'odoo-db',
  user: process.env.DB_USER || 'odoo',
  password: process.env.DB_PASSWORD || 'odoo',
  // Asegurar que use el esquema public
  options: '-c search_path=public',
});

/**
 * Analiza la estructura de una tabla
 */
async function analyzeTable(tableName) {
  const client = await pool.connect();
  
  try {
    const query = `
      SELECT 
        column_name,
        data_type,
        character_maximum_length,
        is_nullable,
        column_default
      FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = $1
      ORDER BY ordinal_position;
    `;

    const result = await client.query(query, [tableName]);
    return result.rows;
  } finally {
    client.release();
  }
}

/**
 * Analiza eventos recurrentes
 */
async function analyzeRecurrence() {
  const client = await pool.connect();
  
  try {
    const queries = {
      // Verificar campos de recurrencia
      recurrenceFields: `
        SELECT column_name, data_type
        FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = 'calendar_event' 
          AND (column_name LIKE '%rrule%' 
               OR column_name LIKE '%recur%' 
               OR column_name LIKE '%repeat%')
        ORDER BY column_name;
      `,
      
      // Contar eventos recurrentes
      recurrenceCount: `
        SELECT 
          CASE 
            WHEN recurrence_id IS NOT NULL THEN 'Recurrente'
            ELSE 'Simple'
          END as tipo_evento,
          COUNT(*) as cantidad
        FROM public.calendar_event
        WHERE active = true
        GROUP BY 
          CASE 
            WHEN recurrence_id IS NOT NULL THEN 'Recurrente'
            ELSE 'Simple'
          END;
      `,
      
      // Muestra de eventos recurrentes
      recurrenceSample: `
        SELECT 
          ce.id,
          ce.name,
          ce.start,
          ce.recurrence_id,
          ce.recurrency,
          COUNT(*) OVER (PARTITION BY ce.recurrence_id) as total_occurrences
        FROM public.calendar_event ce
        WHERE ce.recurrence_id IS NOT NULL
        ORDER BY ce.recurrence_id, ce.start
        LIMIT 10;
      `
    };

    const results = {};
    for (const [key, query] of Object.entries(queries)) {
      try {
        const result = await client.query(query);
        results[key] = result.rows;
      } catch (error) {
        console.error(`Error en query ${key}:`, error.message);
        console.error(`Query:`, query);
        // Si es un error de tabla no encontrada, retornar array vacío
        if (error.code === '42P01') {
          results[key] = [];
        } else {
          throw error;
        }
      }
    }

    return results;
  } finally {
    client.release();
  }
}

/**
 * Analiza campos de fecha y timezone
 */
async function analyzeDateFields() {
  const client = await pool.connect();
  
  try {
    const query = `
      SELECT 
        column_name,
        data_type,
        datetime_precision
      FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'calendar_event' 
        AND (column_name LIKE '%date%' OR column_name LIKE '%time%')
      ORDER BY column_name;
    `;

    const result = await client.query(query);
    return result.rows;
  } finally {
    client.release();
  }
}

/**
 * Función principal
 */
async function main() {
  console.log('🔍 Analizando schema de tablas de calendario en Odoo\n');
  console.log('=' .repeat(60));

  try {
    // 1. Analizar calendar_event
    console.log('\n📋 Tabla: calendar_event');
    console.log('-'.repeat(60));
    const eventColumns = await analyzeTable('calendar_event');
    eventColumns.forEach(col => {
      console.log(`  ${col.column_name.padEnd(25)} ${col.data_type.padEnd(20)} ${col.is_nullable === 'YES' ? 'NULL' : 'NOT NULL'}`);
    });

    // 2. Analizar res_partner
    console.log('\n📋 Tabla: res_partner');
    console.log('-'.repeat(60));
    const partnerColumns = await analyzeTable('res_partner');
    partnerColumns.slice(0, 10).forEach(col => {
      console.log(`  ${col.column_name.padEnd(25)} ${col.data_type.padEnd(20)}`);
    });
    if (partnerColumns.length > 10) {
      console.log(`  ... y ${partnerColumns.length - 10} columnas más`);
    }

    // 3. Analizar tabla pivote
    console.log('\n📋 Tabla: calendar_event_res_partner_rel');
    console.log('-'.repeat(60));
    const relColumns = await analyzeTable('calendar_event_res_partner_rel');
    relColumns.forEach(col => {
      console.log(`  ${col.column_name.padEnd(25)} ${col.data_type.padEnd(20)}`);
    });

    // 4. Analizar campos de fecha
    console.log('\n⏰ Campos de Fecha y Timezone');
    console.log('-'.repeat(60));
    const dateFields = await analyzeDateFields();
    dateFields.forEach(field => {
      console.log(`  ${field.column_name.padEnd(25)} ${field.data_type.padEnd(20)}`);
      if (field.data_type === 'timestamp without time zone') {
        console.log(`    ⚠️  IMPORTANTE: Almacenado sin timezone (UTC implícito)`);
      }
    });

    // 5. Analizar recurrencia
    console.log('\n🔄 Análisis de Eventos Recurrentes');
    console.log('-'.repeat(60));
    const recurrence = await analyzeRecurrence();
    
    console.log('\n  Campos relacionados con recurrencia:');
    if (recurrence.recurrenceFields.length > 0) {
      recurrence.recurrenceFields.forEach(field => {
        console.log(`    - ${field.column_name}: ${field.data_type}`);
      });
    } else {
      console.log('    No se encontraron campos específicos de recurrencia');
    }

    console.log('\n  Distribución de eventos:');
    recurrence.recurrenceCount.forEach(row => {
      console.log(`    ${row.tipo_evento}: ${row.cantidad}`);
    });

    if (recurrence.recurrenceSample.length > 0) {
      console.log('\n  Muestra de eventos recurrentes:');
      recurrence.recurrenceSample.slice(0, 5).forEach(event => {
        console.log(`    - ${event.name} (recurrence_id: ${event.recurrence_id}, ocurrencias: ${event.total_occurrences})`);
        if (event.recurrency) {
          console.log(`      recurrency: ${event.recurrency}`);
        }
      });
    }

    console.log('\n' + '='.repeat(60));
    console.log('✅ Análisis completado\n');

  } catch (error) {
    console.error('❌ Error:', error.message);
    if (error.code === '42P01') {
      console.error('   La tabla no existe. ¿Has inicializado Odoo correctamente?');
    }
    process.exit(1);
  } finally {
    await pool.end();
  }
}

// Ejecutar si es llamado directamente
if (require.main === module) {
  main();
}

module.exports = { analyzeTable, analyzeRecurrence, analyzeDateFields };

