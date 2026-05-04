package com.ems.repositories;

import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import com.ems.models.User;

@Repository
public interface UserRepository extends JpaRepository<User, Long> {
    
    // Custom query to find a user by their email for login purposes
    Optional<User> findByEmail(String email);

    // Used to verify that the student ID is unique
    boolean existsByStudentId(String studentId);
}