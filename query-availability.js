/**
 * Script Node.js para consultar disponibilidad de usuarios en Odoo
 * 
 * Uso:
 *   node query-availability.js <userId> <startDate> <endDate>
 * 
 * Ejemplo:
 *   node query-availability.js 45 "2023-10-27 08:00" "2023-10-27 12:00"
 */

const { Pool } = require('pg');
require('dotenv').config();

// Configuración de conexión (solo lectura)
const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: process.env.DB_PORT || 5432,
  database: process.env.DB_NAME || 'odoo-db',
  user: process.env.DB_USER || 'odoo',
  password: process.env.DB_PASSWORD || 'odoo',
  // Configuración para solo lectura
  max: 5, // Máximo 5 conexiones
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 2000,
});

/**
 * Convierte fecha/hora local a UTC para consulta
 * @param {string} localDateTime - Fecha/hora en formato 'YYYY-MM-DD HH:mm'
 * @param {string} timezone - Zona horaria (ej: 'America/Mexico_City')
 * @returns {string} Fecha/hora en UTC
 */
function localToUTC(localDateTime, timezone = 'America/Mexico_City') {
  // Nota: Esta es una conversión simplificada
  // Para producción, usar librería como 'moment-timezone' o 'date-fns-tz'
  const date = new Date(localDateTime);
  // PostgreSQL maneja la conversión con AT TIME ZONE
  return localDateTime;
}

/**
 * Consulta eventos de un usuario en un rango de fechas
 * @param {number} userId - ID del usuario/partner
 * @param {string} startLocal - Fecha/hora inicio (local)
 * @param {string} endLocal - Fecha/hora fin (local)
 * @param {string} timezone - Zona horaria
 */
async function queryUserAvailability(userId, startLocal, endLocal, timezone = 'America/Mexico_City') {
  const client = await pool.connect();
  
  try {
    // Query SQL con conversión de timezone
    const query = `
      SELECT 
        ce.id,
        ce.name,
        ce.start AT TIME ZONE 'UTC' AT TIME ZONE $4 as start_local,
        ce.stop AT TIME ZONE 'UTC' AT TIME ZONE $4 as stop_local,
        ce.start as start_utc,
        ce.stop as stop_utc,
        ce.allday,
        rp.name as partner_name,
        rp.id as partner_id,
        ce.recurrence_id,
        CASE 
          WHEN ce.recurrence_id IS NOT NULL THEN 'Recurrente'
          ELSE 'Simple'
        END as tipo_evento
      FROM calendar_event ce
      INNER JOIN calendar_event_res_partner_rel rel 
        ON ce.id = rel.calendar_event_id
      INNER JOIN res_partner rp 
        ON rel.res_partner_id = rp.id
      WHERE rp.id = $1
        AND ce.active = true
        AND (
          -- Evento que empieza dentro del rango
          (ce.start >= ($2::timestamp AT TIME ZONE $4) AT TIME ZONE 'UTC'
           AND ce.start < ($3::timestamp AT TIME ZONE $4) AT TIME ZONE 'UTC')
          OR
          -- Evento que termina dentro del rango
          (ce.stop > ($2::timestamp AT TIME ZONE $4) AT TIME ZONE 'UTC'
           AND ce.stop <= ($3::timestamp AT TIME ZONE $4) AT TIME ZONE 'UTC')
          OR
          -- Evento que cubre todo el rango
          (ce.start <= ($2::timestamp AT TIME ZONE $4) AT TIME ZONE 'UTC'
           AND ce.stop >= ($3::timestamp AT TIME ZONE $4) AT TIME ZONE 'UTC')
        )
      ORDER BY ce.start;
    `;

    const result = await client.query(query, [userId, startLocal, endLocal, timezone]);
    
    return result.rows;
  } catch (error) {
    console.error('Error ejecutando query:', error);
    throw error;
  } finally {
    client.release();
  }
}

/**
 * Función principal
 */
async function main() {
  // Obtener argumentos de línea de comandos
  const args = process.argv.slice(2);
  
  if (args.length < 3) {
    console.log('Uso: node query-availability.js <userId> <startDate> <endDate> [timezone]');
    console.log('Ejemplo: node query-availability.js 45 "2023-10-27 08:00" "2023-10-27 12:00" "America/Mexico_City"');
    process.exit(1);
  }

  const userId = parseInt(args[0]);
  const startDate = args[1];
  const endDate = args[2];
  const timezone = args[3] || 'America/Mexico_City';

  console.log(`\n🔍 Consultando disponibilidad para usuario ID: ${userId}`);
  console.log(`📅 Rango: ${startDate} - ${endDate} (${timezone})\n`);

  try {
    const events = await queryUserAvailability(userId, startDate, endDate, timezone);
    
    if (events.length === 0) {
      console.log('✅ El usuario está DISPONIBLE en ese rango de tiempo.\n');
    } else {
      console.log(`❌ El usuario tiene ${events.length} evento(s) en conflicto:\n`);
      events.forEach((event, index) => {
        console.log(`${index + 1}. ${event.name}`);
        console.log(`   Inicio: ${event.start_local}`);
        console.log(`   Fin: ${event.stop_local}`);
        console.log(`   Tipo: ${event.tipo_evento}`);
        if (event.recurrence_id) {
          console.log(`   ⚠️  Evento recurrente (recurrence_id: ${event.recurrence_id})`);
        }
        console.log('');
      });
    }

    // Estadísticas
    const recurrent = events.filter(e => e.recurrence_id).length;
    const simple = events.length - recurrent;
    console.log(`\n📊 Estadísticas:`);
    console.log(`   - Eventos simples: ${simple}`);
    console.log(`   - Eventos recurrentes: ${recurrent}`);
    
  } catch (error) {
    console.error('❌ Error:', error.message);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

// Ejecutar si es llamado directamente
if (require.main === module) {
  main();
}

module.exports = { queryUserAvailability, pool };

