package com.ems.repositories;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;

import com.ems.models.Ticket;

public interface TicketRepository extends JpaRepository<Ticket, Long> {
    List<Ticket> findByUserId(Long userId);
    boolean existsByUserIdAndEventId(Long userId, Long eventId);

    List<Ticket> findByEventOrganizerId(Long organizerId);
    List<Ticket> findByEventId(Long eventId);
    Optional<Ticket> findByTicketCode(String ticketCode);

    long countByEventId(Long eventId);
    long countByEventIdAndCheckedInTrue(Long eventId);
    long countByEventIdAndCheckedInTrueAndLateArrivalTrue(Long eventId);
    long countByEventOrganizerId(Long organizerId);
    long countByEventOrganizerIdAndCheckedInTrue(Long organizerId);
    long countByEventOrganizerIdAndCheckedInTrueAndLateArrivalTrue(Long organizerId);
}
