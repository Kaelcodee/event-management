package com.ems.controllers;

import java.util.List;
import java.util.Map;
import java.util.Objects;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.CrossOrigin;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.bind.annotation.RequestParam;

import com.ems.models.Ticket;
import com.ems.repositories.TicketRepository;
import com.ems.services.TicketService;

@RestController
@RequestMapping("/api/tickets")
@CrossOrigin(origins = "*")
public class TicketController {

    @Autowired
    private TicketService ticketService;

    @Autowired
    private TicketRepository ticketRepository;

    // Endpoint to Register for an event
    @PostMapping("/register")
    public ResponseEntity<?> registerForEvent(@RequestBody Map<String, Long> payload) {
        try {
            Long userId = payload.get("userId");
            Long eventId = payload.get("eventId");
            
            Ticket newTicket = ticketService.registerUserForEvent(userId, eventId);
            return new ResponseEntity<>(newTicket, HttpStatus.CREATED);
        } catch (Exception e) {
            return new ResponseEntity<>(e.getMessage(), HttpStatus.BAD_REQUEST);
        }
    }

    // Endpoint to Get all tickets for a specific user
    @GetMapping("/user/{userId}")
    public ResponseEntity<List<Ticket>> getMyTickets(@PathVariable Long userId) {
        List<Ticket> tickets = ticketService.getTicketsByUserId(userId);
        return new ResponseEntity<>(tickets, HttpStatus.OK);
    }

    // Endpoint: GET http://localhost:8080/api/tickets/all
    @GetMapping("/all")
    public ResponseEntity<List<Ticket>> getAllRegistrations() {
        List<Ticket> tickets = ticketService.getAllTickets();
        return new ResponseEntity<>(tickets, HttpStatus.OK);
    }

    // Endpoint: GET http://localhost:8080/api/tickets/organizer/{id}
    @GetMapping("/organizer/{organizerId}")
    public ResponseEntity<List<Ticket>> getAttendeesByOrganizer(@PathVariable Long organizerId) {
        List<Ticket> attendees = ticketRepository.findByEventOrganizerId(organizerId);
        return ResponseEntity.ok(attendees);
    }

    @GetMapping("/event/{eventId}")
    public ResponseEntity<List<Ticket>> getAttendeesByEvent(@PathVariable Long eventId) {
        List<Ticket> attendees = ticketRepository.findByEventId(eventId);
        return ResponseEntity.ok(attendees);
    }

    @PostMapping("/attendance/scan")
    public ResponseEntity<?> markAttendanceByScan(@RequestBody Map<String, String> payload) {
        try {
            Long organizerId = Long.valueOf(payload.get("organizerId"));
            String ticketCode = payload.get("ticketCode");
            Ticket ticket = ticketService.markAttendanceByTicketCode(organizerId, ticketCode, "QR_SCAN");
            return ResponseEntity.ok(ticket);
        } catch (Exception ex) {
            return new ResponseEntity<>(ex.getMessage(), HttpStatus.BAD_REQUEST);
        }
    }

    @PostMapping("/attendance/manual")
    public ResponseEntity<?> markAttendanceManual(@RequestBody Map<String, Long> payload) {
        try {
            Long organizerId = payload.get("organizerId");
            Long ticketId = payload.get("ticketId");
            Ticket ticket = ticketService.markAttendanceManual(organizerId, ticketId);
            return ResponseEntity.ok(ticket);
        } catch (Exception ex) {
            return new ResponseEntity<>(ex.getMessage(), HttpStatus.BAD_REQUEST);
        }
    }

    @GetMapping("/attendance/summary/{organizerId}")
    public ResponseEntity<Map<String, Long>> getAttendanceSummary(@PathVariable Long organizerId) {
        return ResponseEntity.ok(ticketService.getOrganizerAttendanceSummary(organizerId));
    }

    @GetMapping("/attendance/summary/{organizerId}/event/{eventId}")
    public ResponseEntity<?> getAttendanceSummaryByEvent(
            @PathVariable Long organizerId,
            @PathVariable Long eventId
    ) {
        try {
            return ResponseEntity.ok(ticketService.getEventAttendanceSummary(organizerId, eventId));
        } catch (Exception ex) {
            return new ResponseEntity<>(ex.getMessage(), HttpStatus.BAD_REQUEST);
        }
    }

    @GetMapping("/{ticketId}/download")
    public ResponseEntity<?> downloadTicketPdf(@PathVariable Long ticketId, @RequestParam Long userId) {
        try {
            byte[] pdfBytes = ticketService.generateTicketPdf(ticketId, userId);

            return ResponseEntity.ok()
                    .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=ticket-" + ticketId + ".pdf")
                    .contentType(Objects.requireNonNull(MediaType.APPLICATION_PDF))
                    .body(pdfBytes);
        } catch (Exception ex) {
            return new ResponseEntity<>(ex.getMessage(), HttpStatus.BAD_REQUEST);
        }
    }

    @GetMapping("/attendance/export/excel/{organizerId}")
    public ResponseEntity<?> exportAttendanceExcel(@PathVariable Long organizerId) {
        try {
            byte[] fileBytes = ticketService.exportAttendanceExcel(organizerId);
            return ResponseEntity.ok()
                    .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=attendance-report.xlsx")
                    .contentType(MediaType.parseMediaType(
                            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"))
                    .body(fileBytes);
        } catch (Exception ex) {
            return new ResponseEntity<>(ex.getMessage(), HttpStatus.BAD_REQUEST);
        }
    }
}
