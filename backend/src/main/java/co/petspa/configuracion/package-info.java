/**
 * Módulo configuracion: parámetros del negocio sin valores por defecto (REQ-14, REQ-25, REQ-26; HU-15).
 *
 * <p>{@code Parametros} lee la tabla {@code parametro} con tipo; un valor NULL es "pendiente" y quien lo necesita
 * responde 422 PARAMETRO_PENDIENTE. Al cambiar parámetros se publica {@code ParametrosCambiados} (lo escucha el
 * módulo notificaciones para reprogramar recordatorios). {@code GET /parametros} es del personal, {@code PUT} solo
 * del ADMIN y {@code GET /condiciones} (puntualidad, REQ-25) es pública: la muestra la página de términos y condiciones.
 */
package co.petspa.configuracion;
