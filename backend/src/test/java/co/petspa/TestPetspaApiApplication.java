package co.petspa;

import org.springframework.boot.SpringApplication;

public class TestPetspaApiApplication {

	public static void main(String[] args) {
		SpringApplication.from(PetspaApiApplication::main).with(TestcontainersConfiguration.class).run(args);
	}

}
