/**
 * Módulo reportes: citas e ingresos por periodo, por estado, sede y trabajador, con exportación CSV
 * (REQ-11, HU-11). Solo ADMIN.
 *
 * <p>{@code GET /reportes/citas?desde=&hasta=&sedeId=} (fechas inclusive, máximo 366 días) responde JSON;
 * con {@code formato=csv} descarga el mismo reporte en CSV. Los ingresos son estimados: salen del valor congelado en
 * la cita al reservar, no de pagos (no hay módulo de pagos).
 */
package co.petspa.reportes;
