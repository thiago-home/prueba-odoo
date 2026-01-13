#!/bin/bash
# Método alternativo: Instalar módulo usando Odoo directamente

DB_NAME="${DB_NAME:-odoo-db}"

echo "📦 Instalando módulo de calendario usando Odoo..."

# Método 1: Usar odoo-bin con --init
docker-compose exec odoo odoo --db_host=db --db_user=odoo --db_password=odoo --db_port=5432 -d "$DB_NAME" --init=calendar --stop-after-init

echo ""
echo "✅ Verificando instalación..."
docker-compose exec db psql -U odoo -d "$DB_NAME" -c "SELECT name, state FROM ir_module_module WHERE name = 'calendar';"

echo ""
echo "🔄 Reiniciando Odoo para aplicar cambios..."
docker-compose restart odoo

echo ""
echo "✅ Instalación completada. Espera unos segundos y verifica:"
echo "   docker-compose exec db psql -U odoo -d $DB_NAME -c '\\d calendar_event'"


