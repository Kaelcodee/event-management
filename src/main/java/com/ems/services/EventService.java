package com.ems.services;

import java.util.List;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.ems.models.Event;
import com.ems.models.Ticket;
import com.ems.repositories.EventRepository;
import com.ems.repositories.TicketRepository;

@Service
public class EventService {

    @Autowired
    private EventRepository eventRepository;

    @Autowired
    private TicketRepository ticketRepository;

    @Autowired
    private EmailService emailService;

    public List<Event> getAllEvents() {
        List<Event> events = eventRepository.findAll();
        for (Event e : events) {
            e.setRegisteredCount(ticketRepository.countByEventId(e.getId()));
        }
        return events;
    }

    public Event getEventById(Long id) {
        return eventRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Event not found with id: " + id));
    }

    @Transactional // Forces the DB to finalize the changes
    public Event updateEvent(Long id, Event details) {
        Event event = getEventById(id);

        // Apply the new details to the existing database object
        event.setTitle(details.getTitle());
        event.setDescription(details.getDescription());
        event.setVenue(details.getVenue());
        event.setEventType(details.getEventType());
        event.setCapacityLimit(details.getCapacityLimit());
        event.setEventDate(details.getEventDate());
        event.setPrice(details.getPrice());

        Event updated = eventRepository.save(event);
        notifyAttendeesForUpdate(updated);
        return updated;
    }

    public Event createEvent(Event event) {
        return eventRepository.save(event);
    }

    public List<Event> getEventsByOrganizer(Long organizerId) {
        List<Event> events = eventRepository.findByOrganizerId(organizerId);
        for (Event e : events) {
            e.setRegisteredCount(ticketRepository.countByEventId(e.getId()));
        }
        return events;
    }

    public void notifyAttendeesForUpdate(Event event) {
        List<Ticket> tickets = ticketRepository.findByEventId(event.getId());
        if (!tickets.isEmpty()) {
            try {
                emailService.sendEventUpdateNotification(event, tickets);
            } catch (Exception ex) {
                System.err.println("[EVENT UPDATE EMAIL FAILED] " + ex.getMessage());
            }
        }
    }

    public void notifyAttendeesForCancellation(Event event) {
        List<Ticket> tickets = ticketRepository.findByEventId(event.getId());
        if (!tickets.isEmpty()) {
            try {
                emailService.sendEventCancellationNotification(event, tickets);
            } catch (Exception ex) {
                System.err.println("[EVENT CANCELLATION EMAIL FAILED] " + ex.getMessage());
            }
        }
    }
}