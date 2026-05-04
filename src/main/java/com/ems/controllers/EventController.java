package com.ems.controllers;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import com.ems.models.Event;
import com.ems.models.EventDTO;
import com.ems.models.Ticket;
import com.ems.models.User;
import com.ems.repositories.TicketRepository;
import com.ems.repositories.UserRepository;
import com.ems.services.EventService;

@RestController
@RequestMapping("/api/events")
@CrossOrigin(origins = "*", allowedHeaders = "*", methods = {
        RequestMethod.GET,
        RequestMethod.POST,
        RequestMethod.PUT,
        RequestMethod.DELETE,
        RequestMethod.OPTIONS
})
public class EventController {

    @Autowired
    private EventService eventService;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private TicketRepository ticketRepository;

    @GetMapping("/all")
    public List<Event> getAllEvents() {
        return eventService.getAllEvents();
    }

    @GetMapping("/available")
    public List<EventDTO> getAvailableEvents(@RequestParam String currentUserEmail) {
        User currentUser = userRepository.findByEmail(currentUserEmail)
                .orElseThrow(() -> new RuntimeException("User not found for email: " + currentUserEmail));

        Set<Long> registeredEventIds = ticketRepository.findByUserId(currentUser.getId()).stream()
                .map(ticket -> ticket.getEvent().getId())
                .collect(Collectors.toSet());

        return eventService.getAllEvents().stream()
                .filter(event -> event.getStatus() == null || !event.getStatus().equalsIgnoreCase("CANCELLED"))
                .filter(event -> event.getEventDate() == null || event.getEventDate().isAfter(LocalDateTime.now()))
                .map(event -> {
                    EventDTO dto = new EventDTO(event);
                    dto.setRegistered(registeredEventIds.contains(event.getId()));
                    return dto;
                })
                .collect(Collectors.toList());
    }

    @PostMapping("/create")
    public ResponseEntity<Event> createEvent(@RequestBody Map<String, Object> payload) {
        Event event = new Event();
        event.setTitle((String) payload.get("title"));
        event.setDescription((String) payload.get("description"));
        event.setVenue((String) payload.get("venue"));
        event.setEventType((String) payload.get("eventType"));
        Object capacityObj = payload.get("capacityLimit");
        if (capacityObj != null) {
            event.setCapacityLimit(capacityObj instanceof Number ? ((Number) capacityObj).intValue()
                    : Integer.parseInt(capacityObj.toString()));
        }
        event.setEventDate(LocalDateTime.parse((String) payload.get("eventDate")));
        if (payload.get("price") != null) {
            event.setPrice(Double.valueOf(payload.get("price").toString()));
        }

        // Extract organizerId and link the user
        Long organizerId = Long.valueOf(payload.get("organizerId").toString());
        User organizer = userRepository.findById(organizerId)
                .orElseThrow(() -> new RuntimeException("Organizer not found"));
        event.setOrganizer(organizer);

        Event savedEvent = eventService.createEvent(event);
        return new ResponseEntity<>(savedEvent, HttpStatus.CREATED);
    }

    @PutMapping("/{id}/cancel")
    public ResponseEntity<?> cancelEvent(@PathVariable Long id, @RequestParam Long requesterId) {
        Event event = eventService.getEventById(id);

        if (!event.getOrganizer().getId().equals(requesterId)) {
            return new ResponseEntity<>("Unauthorized", HttpStatus.FORBIDDEN);
        }

        // Notify attendees before the event is marked cancelled
        eventService.notifyAttendeesForCancellation(event);
        event.setStatus("CANCELLED");
        Event cancelled = eventService.createEvent(event); // .save() works for updates too
        return ResponseEntity.ok("Event moved to Archive and attendees notified.");
    }

    @PutMapping("/{id}")
    public ResponseEntity<?> updateEvent(@PathVariable Long id, @RequestBody Event details,
            @RequestParam Long requesterId) {
        Event event = eventService.getEventById(id);

        // Security: Only the owner can edit
        if (!event.getOrganizer().getId().equals(requesterId)) {
            return new ResponseEntity<>("Unauthorized to edit this event.", HttpStatus.FORBIDDEN);
        }

        Event updated = eventService.updateEvent(id, details);
        return ResponseEntity.ok(updated);
    }

    @GetMapping("/organizer/{organizerId}")
    public List<Event> getEventsByOrganizer(@PathVariable Long organizerId) {
        return eventService.getEventsByOrganizer(organizerId);
    }
}
