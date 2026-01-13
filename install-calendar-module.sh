#!/bin/bash
# Script para instalar el módulo de calendario en Odoo

set -e

DB_HOST="${DB_HOST:-db}"
DB_USER="${DB_USER:-odoo}"
DB_PASSWORD="${DB_PASSWORD:-odoo}"
DB_NAME="${DB_NAME:-odoo-db}"
DB_PORT="${DB_PORT:-5432}"

echo "🔍 Verificando estado del módulo de calendario..."

# Verificar estado actual
docker-compose exec db psql -U "$DB_USER" -d "$DB_NAME" -c "
SELECT name, state 
FROM ir_module_module 
WHERE name = 'calendar';
" | grep -q "uninstalled" && INSTALL_NEEDED=true || INSTALL_NEEDED=false

if [ "$INSTALL_NEEDED" = true ]; then
    echo "📦 Instalando módulo de calendario..."
    
    # Instalar el módulo usando Odoo shell
    docker-compose exec -T odoo odoo shell --db_host="$DB_HOST" --db_user="$DB_USER" --db_password="$DB_PASSWORD" --db_port="$DB_PORT" -d "$DB_NAME" <<EOF
# Código Python para instalar el módulo
import odoo
from odoo import api, SUPERUSER_ID

env = api.Environment(odoo.registry('$DB_NAME'), SUPERUSER_ID, {})
module = env['ir.module.module'].search([('name', '=', 'calendar')])
if module:
    module.button_immediate_install()
    print("✅ Módulo de calendario instalado correctamente")
else:
    print("❌ No se encontró el módulo de calendario")
EOF

    echo ""
    echo "✅ Verificando instalación..."
    sleep 2
    
    # Verificar que se instaló
    docker-compose exec db psql -U "$DB_USER" -d "$DB_NAME" -c "
    SELECT name, state 
    FROM ir_module_module 
    WHERE name = 'calendar';
    "
    
    echo ""
    echo "🔍 Verificando que la tabla calendar_event existe..."
    docker-compose exec db psql -U "$DB_USER" -d "$DB_NAME" -c "\d calendar_event" || {
        echo "⚠️  La tabla aún no existe. Puede que necesites reiniciar Odoo:"
        echo "   docker-compose restart odoo"
    }
else
    echo "✅ El módulo de calendario ya está instalado"
fi


