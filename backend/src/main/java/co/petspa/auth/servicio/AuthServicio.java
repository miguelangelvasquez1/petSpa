package co.petspa.auth.servicio;

import co.petspa.auth.dominio.Usuario;
import co.petspa.auth.repositorio.UsuarioRepositorio;
import co.petspa.auth.web.AuthDto.LoginPeticion;
import co.petspa.auth.web.AuthDto.RegistroPeticion;
import co.petspa.auth.web.AuthDto.SesionRespuesta;
import co.petspa.auth.web.AuthDto.UsuarioRespuesta;
import co.petspa.clientes.servicio.ClienteServicio;
import co.petspa.compartido.errores.CodigoError;
import co.petspa.compartido.errores.ErrorNegocio;
import co.petspa.compartido.seguridad.Rol;
import co.petspa.compartido.seguridad.UsuarioActual;
import java.time.Duration;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Registro e inicio de sesión (HU-1). */
@Service
public class AuthServicio {

    private final UsuarioRepositorio usuarios;
    private final ClienteServicio clientes;
    private final CifradorPassword cifrador;
    private final LimiteCuenta limite;
    private final JwtEncoder jwt;
    private final Duration validezCliente;
    private final Duration validezPersonal;
    private final ZoneId zona;

    AuthServicio(UsuarioRepositorio usuarios, ClienteServicio clientes, CifradorPassword cifrador,
            LimiteCuenta limite, JwtEncoder jwt,
            @Value("${petspa.jwt.validez-cliente}") Duration validezCliente,
            @Value("${petspa.jwt.validez-personal}") Duration validezPersonal,
            @Value("${petspa.zona-horaria}") ZoneId zona) {
        this.usuarios = usuarios;
        this.clientes = clientes;
        this.cifrador = cifrador;
        this.limite = limite;
        this.jwt = jwt;
        this.validezCliente = validezCliente;
        this.validezPersonal = validezPersonal;
        this.zona = zona;
    }

    @Transactional
    public SesionRespuesta registrar(RegistroPeticion peticion) {
        if (usuarios.existsByEmail(Usuario.normalizarEmail(peticion.email()))) {
            throw new ErrorNegocio(CodigoError.CORREO_YA_REGISTRADO,
                    "Ya existe una cuenta con ese correo. Inicia sesión o recupera tu contraseña.");
        }
        Usuario usuario = usuarios.saveAndFlush(
                new Usuario(peticion.email(), cifrador.cifrar(peticion.password()), Rol.CLIENTE));
        clientes.registrarConCuenta(usuario.getId(), peticion.nombre(), peticion.telefono(),
                peticion.aceptaWhatsapp());
        return abrirSesion(usuario);
    }

    /** Sin transacción a propósito: BCrypt tarda y retendría una de las pocas conexiones a la base de datos. */
    public SesionRespuesta iniciarSesion(LoginPeticion peticion) {
        String email = Usuario.normalizarEmail(peticion.email());
        limite.registrarIntento(email);
        Usuario usuario = usuarios.findByEmail(email).filter(Usuario::isActivo).orElse(null);
        if (usuario == null) {
            cifrador.simularComprobacion(peticion.password());
        }
        if (usuario == null || !cifrador.coincide(peticion.password(), usuario.getPasswordHash())) {
            throw new ErrorNegocio(CodigoError.CREDENCIALES_INVALIDAS, "Revisa tu correo y tu contraseña.");
        }
        limite.reiniciar(email);
        return abrirSesion(usuario);
    }

    @Transactional(readOnly = true)
    public UsuarioRespuesta usuario(UsuarioActual actual) {
        return usuarios.findById(actual.id())
                .filter(Usuario::isActivo)
                .map(this::aRespuesta)
                .orElseThrow(() -> new ErrorNegocio(CodigoError.NO_AUTENTICADO, "Tu cuenta ya no está activa."));
    }

    private SesionRespuesta abrirSesion(Usuario usuario) {
        Instant ahora = Instant.now().truncatedTo(ChronoUnit.SECONDS);
        Instant expira = ahora.plus(usuario.getRol() == Rol.CLIENTE ? validezCliente : validezPersonal);
        JwtClaimsSet datos = JwtClaimsSet.builder()
                .id(UUID.randomUUID().toString())
                .subject(usuario.getId().toString())
                .claim("rol", usuario.getRol().name())
                .claim(UsuarioActual.CLAIM_VERSION, usuario.getSesionVersion())
                .issuedAt(ahora)
                .expiresAt(expira)
                .build();
        JwsHeader cabecera = JwsHeader.with(MacAlgorithm.HS256).build();
        String token = jwt.encode(JwtEncoderParameters.from(cabecera, datos)).getTokenValue();
        return new SesionRespuesta(token, OffsetDateTime.ofInstant(expira, zona), aRespuesta(usuario));
    }

    private UsuarioRespuesta aRespuesta(Usuario usuario) {
        String nombre = clientes.nombreDeUsuario(usuario.getId()).orElse(null);
        return new UsuarioRespuesta(usuario.getId(), usuario.getEmail(), usuario.getRol(), nombre);
    }
}
