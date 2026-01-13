#!/bin/bash
# Script de inicialización de Odoo

set -e

DB_HOST="${DB_HOST:-db}"
DB_USER="${DB_USER:-odoo}"
DB_PASSWORD="${DB_PASSWORD:-odoo}"
DB_NAME="${DB_NAME:-odoo-db}"
DB_PORT="${DB_PORT:-5432}"

echo "Esperando a que PostgreSQL esté listo..."
sleep 5

echo "Inicializando base de datos '$DB_NAME' si es necesario..."

# Intentar inicializar la base de datos
# Si la BD no existe o no está inicializada, Odoo la creará/inicializará
odoo --db_host="$DB_HOST" --db_user="$DB_USER" --db_password="$DB_PASSWORD" --db_port="$DB_PORT" -d "$DB_NAME" --init=base --stop-after-init --without-demo=all || {
    echo "Nota: La base de datos puede que ya esté inicializada o hubo un error menor."
    echo "Continuando con el inicio del servidor..."
}

echo "Iniciando Odoo en modo servidor..."
exec odoo --db_host="$DB_HOST" --db_user="$DB_USER" --db_password="$DB_PASSWORD" --db_port="$DB_PORT"

