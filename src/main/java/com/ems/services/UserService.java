package com.ems.services;

import java.security.SecureRandom;
import java.util.Optional;
import java.util.regex.Pattern;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import com.ems.models.User;
import com.ems.repositories.UserRepository;
import com.ems.services.EmailService;

@Service
public class UserService {

    private static final SecureRandom RANDOM = new SecureRandom();
    private static final Pattern EMAIL_PATTERN = Pattern.compile("^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}$");

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private EmailService emailService;

    public User registerUser(User user) {
        if (user == null) {
            throw new IllegalArgumentException("User cannot be null");
        }

        if (user.getFullName() == null || user.getFullName().trim().isEmpty()) {
            throw new IllegalArgumentException("Full name is required.");
        }

        if (user.getStudentId() == null || user.getStudentId().trim().isEmpty()) {
            throw new IllegalArgumentException("Student ID is required.");
        }

        if (user.getEmail() == null || user.getEmail().trim().isEmpty()) {
            throw new IllegalArgumentException("Email address is required.");
        }

        String email = user.getEmail().trim();
        if (!isValidEmail(email)) {
            throw new IllegalArgumentException("Please provide a valid email address.");
        }
        user.setEmail(email);

        if (user.getPasswordHash() == null || user.getPasswordHash().trim().length() < 6) {
            throw new IllegalArgumentException("Password must be at least 6 characters.");
        }

        if (userRepository.findByEmail(user.getEmail()).isPresent()) {
            throw new IllegalArgumentException("Email is already registered.");
        }

        if (userRepository.existsByStudentId(user.getStudentId())) {
            throw new IllegalArgumentException("Student ID is already registered.");
        }

        user.setVerified(false);
        user.setVerificationCode(generateVerificationCode());
        user.setRole(user.getRole() == null ? "ATTENDEE" : user.getRole().toUpperCase().trim());

        User saved = userRepository.save(user);
        sendVerificationDetails(saved);
        return saved;
    }

    public Optional<User> loginUser(String email, String password) {
        if (email == null || email.trim().isEmpty()) {
            return Optional.empty();
        }
        email = email.trim();
        Optional<User> user = userRepository.findByEmail(email);
        if (user.isPresent()) {
            User existing = user.get();
            if (!existing.isVerified()) {
                throw new IllegalStateException(
                        "Account is not verified yet. Please verify your email before logging in.");
            }
            if (existing.getPasswordHash().equals(password)) {
                return Optional.of(existing);
            }
        }
        return Optional.empty();
    }

    public User verifyUser(String email, String code) {
        if (email == null || email.trim().isEmpty()) {
            throw new IllegalArgumentException("Email address is required.");
        }
        email = email.trim();
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new IllegalArgumentException("User not found."));

        if (user.isVerified()) {
            return user;
        }

        if (code == null || !code.equals(user.getVerificationCode())) {
            throw new IllegalArgumentException("Verification code is invalid.");
        }

        user.setVerified(true);
        user.setVerificationCode(null);
        return userRepository.save(user);
    }

    public User resendVerificationCode(String email) {
        if (email == null || email.trim().isEmpty()) {
            throw new IllegalArgumentException("Email address is required.");
        }
        email = email.trim();
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new IllegalArgumentException("User not found."));

        if (user.isVerified()) {
            throw new IllegalArgumentException("This account is already verified.");
        }

        user.setVerificationCode(generateVerificationCode());
        User updated = userRepository.save(user);
        sendVerificationDetails(updated);
        return updated;
    }

    private String generateVerificationCode() {
        int code = RANDOM.nextInt(900000) + 100000;
        return String.valueOf(code);
    }

    private boolean isValidEmail(String email) {
        return email != null && EMAIL_PATTERN.matcher(email).matches();
    }

    private void sendVerificationDetails(User user) {
        try {
            emailService.sendVerificationEmail(user);
        } catch (Exception e) {
            System.err.println("[VERIFICATION EMAIL FAILED] " + e.getMessage());
            System.out.println("[VERIFICATION EMAIL SIMULATION] To: " + user.getEmail());
            System.out.println("Your verification code is: " + user.getVerificationCode());
            System.out.println("Verify at: http://localhost:8080/api/auth/verify?email="
                    + user.getEmail() + "&code=" + user.getVerificationCode());
        }
    }
}