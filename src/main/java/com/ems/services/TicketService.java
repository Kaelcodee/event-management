package com.ems.services;

import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import com.ems.models.Event;
import com.ems.models.Ticket;
import com.ems.models.User;
import com.ems.repositories.EventRepository;
import com.ems.repositories.TicketRepository;
import com.ems.repositories.UserRepository;
import com.google.zxing.BarcodeFormat;
import com.google.zxing.qrcode.QRCodeWriter;
import com.google.zxing.client.j2se.MatrixToImageWriter;
import com.google.zxing.common.BitMatrix;
import com.lowagie.text.Document;
import com.lowagie.text.Font;
import com.lowagie.text.FontFactory;
import com.lowagie.text.Paragraph;
import com.lowagie.text.pdf.PdfPCell;
import com.lowagie.text.pdf.PdfPTable;
import com.lowagie.text.pdf.PdfWriter;

import javax.imageio.ImageIO;

import org.apache.poi.ss.usermodel.Cell;
import org.apache.poi.ss.usermodel.Row;
import org.apache.poi.xssf.usermodel.XSSFSheet;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;

@Service
public class TicketService {

    @Autowired
    private TicketRepository ticketRepository;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private EventRepository eventRepository;

    // Method to create a new ticket (Registration)
    @Autowired
    private EmailService emailService;

    public Ticket registerUserForEvent(Long userId, Long eventId) {
        if (userId == null || eventId == null) {
            throw new RuntimeException("User ID and Event ID cannot be null.");
        }
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new RuntimeException("User not found."));

        if (!user.isVerified()) {
            throw new RuntimeException("Email must be verified before registering for an event.");
        }

        Event event = eventRepository.findById(eventId)
                .orElseThrow(() -> new RuntimeException("Event not found."));

        if ("CANCELLED".equalsIgnoreCase(event.getStatus())) {
            throw new RuntimeException("Cannot register for a cancelled event.");
        }

        if (ticketRepository.existsByUserIdAndEventId(userId, eventId)) {
            throw new RuntimeException("You are already registered for this event.");
        }

        Ticket ticket = new Ticket();
        ticket.setUser(user);
        ticket.setEvent(event);

        Ticket savedTicket = ticketRepository.saveAndFlush(ticket);
        sendRegistrationNotification(user, event, savedTicket);
        return savedTicket;
    }

    private void sendRegistrationNotification(User user, Event event, Ticket ticket) {
        try {
            emailService.sendRegistrationConfirmation(user, event, ticket);
        } catch (Exception ex) {
            System.err.println("[REGISTRATION EMAIL FAILED] " + ex.getMessage());
            System.out.println("[REGISTRATION EMAIL SIMULATION] To: " + user.getEmail());
            System.out.println("You have successfully registered for the event: " + event.getTitle());
            System.out.println("Ticket Code: " + ticket.getTicketCode());
        }
    }

    private void logRegistrationConfirmation(User user, Event event) {
        System.out.println("[REGISTRATION EMAIL SIMULATION] To: " + user.getEmail());
        System.out.println("You have successfully registered for the event: " + event.getTitle());
        System.out.println("Please arrive on time. Your ticket code is " +
                (ticketRepository.findByUserId(user.getId()).stream()
                        .filter(t -> t.getEvent().getId().equals(event.getId()))
                        .findFirst()
                        .map(Ticket::getTicketCode)
                        .orElse("N/A")));
    }

    // NEW: Method to fetch all tickets for a specific user
    public List<Ticket> getTicketsByUserId(Long userId) {
        return ticketRepository.findByUserId(userId);
    }

    public List<Ticket> getAllTickets() {
        return ticketRepository.findAll();
    }

    public Ticket markAttendanceByTicketCode(Long organizerId, String ticketCode, String method) {
        Ticket ticket = ticketRepository.findByTicketCode(ticketCode)
                .orElseThrow(() -> new RuntimeException("Ticket not found."));
        return markAttendanceInternal(organizerId, ticket, method);
    }

    public Ticket markAttendanceManual(Long organizerId, Long ticketId) {
        Ticket ticket = ticketRepository.findById(ticketId)
                .orElseThrow(() -> new RuntimeException("Ticket not found."));
        return markAttendanceInternal(organizerId, ticket, "MANUAL");
    }

    private Ticket markAttendanceInternal(Long organizerId, Ticket ticket, String method) {
        if (!ticket.getEvent().getOrganizer().getId().equals(organizerId)) {
            throw new RuntimeException("Unauthorized to update attendance for this event.");
        }
        if ("CANCELLED".equalsIgnoreCase(ticket.getEvent().getStatus())) {
            throw new RuntimeException("Cannot check in attendance for a cancelled event.");
        }

        if (!ticket.isCheckedIn()) {
            LocalDateTime now = LocalDateTime.now();
            ticket.setCheckedIn(true);
            ticket.setCheckInTime(now);
            ticket.setCheckInMethod(method);
            ticket.setLateArrival(now.isAfter(ticket.getEvent().getEventDate()));
            ticketRepository.save(ticket);
        }

        return ticket;
    }

    public Map<String, Long> getOrganizerAttendanceSummary(Long organizerId) {
        long total = ticketRepository.countByEventOrganizerId(organizerId);
        long checkedIn = ticketRepository.countByEventOrganizerIdAndCheckedInTrue(organizerId);
        long late = ticketRepository.countByEventOrganizerIdAndCheckedInTrueAndLateArrivalTrue(organizerId);

        Map<String, Long> summary = new HashMap<>();
        summary.put("totalRegistered", total);
        summary.put("checkedIn", checkedIn);
        summary.put("absent", Math.max(total - checkedIn, 0));
        summary.put("lateArrivals", late);
        return summary;
    }

    public Map<String, Long> getEventAttendanceSummary(Long organizerId, Long eventId) {
        Event event = eventRepository.findById(eventId)
                .orElseThrow(() -> new RuntimeException("Event not found."));

        if (!event.getOrganizer().getId().equals(organizerId)) {
            throw new RuntimeException("Unauthorized to view this event summary.");
        }

        long total = ticketRepository.countByEventId(eventId);
        long checkedIn = ticketRepository.countByEventIdAndCheckedInTrue(eventId);
        long late = ticketRepository.countByEventIdAndCheckedInTrueAndLateArrivalTrue(eventId);

        Map<String, Long> summary = new HashMap<>();
        summary.put("totalRegistered", total);
        summary.put("checkedIn", checkedIn);
        summary.put("absent", Math.max(total - checkedIn, 0));
        summary.put("lateArrivals", late);
        return summary;
    }

    public byte[] generateTicketPdf(Long ticketId, Long requesterId) {
        Ticket ticket = ticketRepository.findById(ticketId)
                .orElseThrow(() -> new RuntimeException("Ticket not found."));

        if (!ticket.getUser().getId().equals(requesterId)) {
            throw new RuntimeException("Unauthorized to download this ticket.");
        }

        try {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            Document document = new Document();
            PdfWriter.getInstance(document, out);
            document.open();

            Font titleFont = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 18);
            Font sectionFont = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 12);

            document.add(new Paragraph("Event Ticket", titleFont));
            document.add(new Paragraph(" "));

            PdfPTable table = new PdfPTable(2);
            table.setWidthPercentage(100);

            addCell(table, "Ticket Code", sectionFont);
            addCell(table, ticket.getTicketCode(), null);

            addCell(table, "Attendee", sectionFont);
            addCell(table, ticket.getUser().getFullName(), null);

            addCell(table, "Email", sectionFont);
            addCell(table, ticket.getUser().getEmail(), null);

            addCell(table, "Event", sectionFont);
            addCell(table, ticket.getEvent().getTitle(), null);

            addCell(table, "Date", sectionFont);
            addCell(table, String.valueOf(ticket.getEvent().getEventDate()), null);

            document.add(table);
            document.add(new Paragraph(" "));
            document.add(new Paragraph("Present this QR code at check-in:", sectionFont));

            com.lowagie.text.Image qrImage = com.lowagie.text.Image
                    .getInstance(generateQrBytes(ticket.getTicketCode()));
            qrImage.scaleAbsolute(160f, 160f);
            document.add(qrImage);

            document.close();
            return out.toByteArray();
        } catch (Exception ex) {
            throw new RuntimeException("Failed to generate ticket PDF.", ex);
        }
    }

    private void addCell(PdfPTable table, String content, Font font) {
        PdfPCell cell = font != null ? new PdfPCell(new Paragraph(content, font))
                : new PdfPCell(new Paragraph(content));
        cell.setPadding(8f);
        table.addCell(cell);
    }

    private byte[] generateQrBytes(String text) throws Exception {
        QRCodeWriter qrCodeWriter = new QRCodeWriter();
        BitMatrix bitMatrix = qrCodeWriter.encode(text, BarcodeFormat.QR_CODE, 250, 250);
        BufferedImage bufferedImage = MatrixToImageWriter.toBufferedImage(bitMatrix);
        ByteArrayOutputStream qrOut = new ByteArrayOutputStream();
        ImageIO.write(bufferedImage, "PNG", qrOut);
        return qrOut.toByteArray();
    }

    public byte[] exportAttendanceExcel(Long organizerId) {
        List<Ticket> tickets = ticketRepository.findByEventOrganizerId(organizerId);
        try (XSSFWorkbook workbook = new XSSFWorkbook()) {
            XSSFSheet sheet = workbook.createSheet("Attendance");

            String[] headers = {
                    "Event",
                    "Event Date",
                    "Attendee",
                    "Email",
                    "Ticket Code",
                    "Checked In",
                    "Check-in Time",
                    "Check-in Method",
                    "Late Arrival"
            };

            Row headerRow = sheet.createRow(0);
            for (int i = 0; i < headers.length; i++) {
                Cell cell = headerRow.createCell(i);
                cell.setCellValue(headers[i]);
            }

            int rowIndex = 1;
            for (Ticket ticket : tickets) {
                Row row = sheet.createRow(rowIndex++);
                row.createCell(0).setCellValue(ticket.getEvent().getTitle());
                row.createCell(1).setCellValue(String.valueOf(ticket.getEvent().getEventDate()));
                row.createCell(2).setCellValue(ticket.getUser().getFullName());
                row.createCell(3).setCellValue(ticket.getUser().getEmail());
                row.createCell(4).setCellValue(ticket.getTicketCode());
                row.createCell(5).setCellValue(ticket.isCheckedIn() ? "Yes" : "No");
                row.createCell(6)
                        .setCellValue(ticket.getCheckInTime() == null ? "" : String.valueOf(ticket.getCheckInTime()));
                row.createCell(7).setCellValue(ticket.getCheckInMethod() == null ? "" : ticket.getCheckInMethod());
                row.createCell(8).setCellValue(ticket.isLateArrival() ? "Yes" : "No");
            }

            for (int i = 0; i < headers.length; i++) {
                sheet.autoSizeColumn(i);
            }

            ByteArrayOutputStream out = new ByteArrayOutputStream();
            workbook.write(out);
            return out.toByteArray();
        } catch (Exception ex) {
            throw new RuntimeException("Failed to export attendance report.", ex);
        }
    }
}
