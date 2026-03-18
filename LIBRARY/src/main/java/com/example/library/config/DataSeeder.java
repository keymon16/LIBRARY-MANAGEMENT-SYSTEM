package com.example.library.config;

import com.example.library.model.Role;
import com.example.library.model.User;
import com.example.library.repository.RoleRepository;
import com.example.library.repository.UserRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

import java.util.Set;

@Component
public class DataSeeder implements CommandLineRunner {

    @Autowired UserRepository userRepository;
    @Autowired RoleRepository roleRepository;
    @Autowired PasswordEncoder encoder;

    @Override
    public void run(String... args) {
        // ── Roles ─────────────────────────────────────────────────
        Role adminRole = roleRepository.findByName("ROLE_ADMIN")
                .orElseGet(() -> roleRepository.save(new Role("ROLE_ADMIN")));
        Role userRole  = roleRepository.findByName("ROLE_USER")
                .orElseGet(() -> roleRepository.save(new Role("ROLE_USER")));

        // ── Seed Admin ────────────────────────────────────────────
        if (!userRepository.existsByUsername("admin")) {
            User admin = new User("admin", encoder.encode("admin123"));
            admin.setRoles(Set.of(adminRole));
            userRepository.save(admin);
            System.out.println("✅ Seeded admin  → username: admin  | password: admin123");
        }

        // ── Seed Demo User ────────────────────────────────────────
        if (!userRepository.existsByUsername("user")) {
            User user = new User("user", encoder.encode("user123"));
            user.setRoles(Set.of(userRole));
            userRepository.save(user);
            System.out.println("✅ Seeded user   → username: user   | password: user123");
        }
    }
}
