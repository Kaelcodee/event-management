package com.ems.services;

import java.util.List;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Service;

import com.ems.models.Event;
import com.ems.models.Ticket;
import com.ems.models.User;

@Service
public class EmailService {

    @Autowired
    private JavaMailSender mailSender;

    @Value("${spring.mail.from:${spring.mail.username}}")
    private String fromAddress;

    public void sendVerificationEmail(User user) {
        String subject = "EMS Portal Verification Code";
        String text = "Hello " + user.getFullName() + ",\n\n" +
                "Your EMS Portal verification code is: " + user.getVerificationCode() + "\n\n" +
                "Enter this code in the app to complete registration.\n\n" +
                "If you did not request this, please ignore this email.\n\n" +
                "Thank you,\n" +
                "EMS Portal Team";
        sendSimpleEmail(user.getEmail(), subject, text);
    }

    public void sendRegistrationConfirmation(User user, Event event, Ticket ticket) {
        String subject = "Event Registration Confirmed: " + event.getTitle();
        String text = "Hello " + user.getFullName() + ",\n\n" +
                "You are successfully registered for \"" + event.getTitle() + "\".\n" +
                "Event Date: " + event.getEventDate() + "\n" +
                "Ticket Code: " + ticket.getTicketCode() + "\n\n" +
                "Please arrive on time.\n\n" +
                "Thank you,\n" +
                "EMS Portal Team";
        sendSimpleEmail(user.getEmail(), subject, text);
    }

    public void sendEventUpdateNotification(Event event, List<Ticket> tickets) {
        String subject = "Important Update: " + event.getTitle();
        String details = "New Schedule: " + event.getEventDate() + "\n";
        if (event.getDescription() != null && !event.getDescription().trim().isEmpty()) {
            details += "Venue/Details: " + event.getDescription() + "\n";
        }

        String text = "Hello,\n\n" +
                "Important Update: The details for \"" + event.getTitle() + "\" have been changed.\n" +
                details +
                "Please check the app for more info.\n\n" +
                "Thank you,\n" +
                "EMS Portal Team";
        for (Ticket ticket : tickets) {
            sendSimpleEmail(ticket.getUser().getEmail(), subject, text);
        }
    }

    public void sendEventCancellationNotification(Event event, List<Ticket> tickets) {
        String subject = "Notice of Cancellation: " + event.getTitle();
        String text = "Hello,\n\n" +
                "Notice of Cancellation: We regret to inform you that \"" + event.getTitle() + "\" has been cancelled.\n" +
                "We apologize for any inconvenience.\n\n" +
                "Thank you,\n" +
                "EMS Portal Team";
        for (Ticket ticket : tickets) {
            sendSimpleEmail(ticket.getUser().getEmail(), subject, text);
        }
    }

    private void sendSimpleEmail(String to, String subject, String text) {
        SimpleMailMessage message = new SimpleMailMessage();
        message.setFrom(fromAddress);
        message.setTo(to);
        message.setSubject(subject);
        message.setText(text);
        mailSender.send(message);
    }
}
