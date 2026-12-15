package co.petspa.auth.repositorio;

import co.petspa.auth.dominio.TokenRecuperacion;
import java.time.OffsetDateTime;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

public interface TokenRecuperacionRepositorio extends JpaRepository<TokenRecuperacion, Long> {

    Optional<TokenRecuperacion> findByTokenHash(String tokenHash);

    /** Si la cuenta ya pidió un enlace desde ese momento (enfriamiento entre correos). */
    boolean existsByUsuarioIdAndCreadoEnAfter(Long usuarioId, OffsetDateTime desde);

    /** Marca el token como usado solo si sigue vigente. Al ser una sola sentencia, no se puede usar dos veces. */
    @Modifying(clearAutomatically = true)
    @Query("""
            update TokenRecuperacion t set t.usadoEn = :ahora, t.actualizadoEn = :ahora
            where t.tokenHash = :hash and t.usadoEn is null and t.expiraEn > :ahora""")
    int consumir(String hash, OffsetDateTime ahora);

    @Modifying
    @Query("""
            update TokenRecuperacion t set t.usadoEn = :ahora, t.actualizadoEn = :ahora
            where t.usuarioId = :usuarioId and t.usadoEn is null""")
    void invalidarVigentes(Long usuarioId, OffsetDateTime ahora);
}
