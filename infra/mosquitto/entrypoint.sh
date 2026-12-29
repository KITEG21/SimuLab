#!/bin/sh
# Builds the password file from environment variables, so no secret is committed to the repository.
set -eu

PASSWD=/mosquitto/data/passwd
rm -f "$PASSWD"
touch "$PASSWD"
mosquitto_passwd -b "$PASSWD" simulab-api "${MQTT_API_PASSWORD:?MQTT_API_PASSWORD is required}"
mosquitto_passwd -b "$PASSWD" simulab-simulator "${MQTT_SIMULATOR_PASSWORD:?MQTT_SIMULATOR_PASSWORD is required}"
mosquitto_passwd -b "$PASSWD" lab "${MQTT_LAB_PASSWORD:-lab}"
chown mosquitto:mosquitto "$PASSWD"
chmod 0700 "$PASSWD"

exec mosquitto -c /mosquitto/config/mosquitto.conf
