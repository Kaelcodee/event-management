const API_BASE_URL = 'http://localhost:8080/api';

async function apiLogin(email, password) {
    return await fetch(`${API_BASE_URL}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })
    });
}

async function apiRegister(userData) {
    return await fetch(`${API_BASE_URL}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            fullName: userData.fullName,
            email: userData.email,
            studentId: userData.studentId,
            passwordHash: userData.password,
            role: userData.role
        })
    });
}

async function apiVerifyEmail(email, code) {
    return await fetch(`${API_BASE_URL}/auth/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, code })
    });
}

async function apiResendVerification(email) {
    return await fetch(`${API_BASE_URL}/auth/resend-verification`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email })
    });
}

async function apiVerifyPassword(email, password) {
    return await fetch(`${API_BASE_URL}/auth/verify-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })
    });
}

async function apiGetEvents() {
    return await fetch(`${API_BASE_URL}/events/all`, { method: 'GET' });
}

async function apiGetEventsByOrganizer(organizerId) {
    return await fetch(`${API_BASE_URL}/events/organizer/${organizerId}`, { method: 'GET' });
}

async function apiGetEventAttendees(eventId) {
    return await fetch(`${API_BASE_URL}/tickets/event/${eventId}`, { method: 'GET' });
}

async function apiCreateEvent(eventData) {
    return await fetch(`${API_BASE_URL}/events/create`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(eventData)
    });
}

async function apiUpdateEvent(eventId, eventData, organizerId) {
    return await fetch(`${API_BASE_URL}/events/${eventId}?requesterId=${organizerId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(eventData)
    });
}

async function apiCancelEvent(eventId, organizerId) {
    return await fetch(`${API_BASE_URL}/events/${eventId}/cancel?requesterId=${organizerId}`, {
        method: 'PUT'
    });
}

async function apiRegisterForEvent(userId, eventId) {
    return await fetch(`${API_BASE_URL}/tickets/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, eventId })
    });
}

async function apiGetMyTickets(userId) {
    return await fetch(`${API_BASE_URL}/tickets/user/${userId}`, { method: 'GET' });
}

async function apiGetMyAttendees(organizerId) {
    return await fetch(`${API_BASE_URL}/tickets/organizer/${organizerId}`, { method: 'GET' });
}

async function apiMarkAttendanceByScan(organizerId, ticketCode) {
    return await fetch(`${API_BASE_URL}/tickets/attendance/scan`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ organizerId, ticketCode })
    });
}

async function apiMarkAttendanceManual(organizerId, ticketId) {
    return await fetch(`${API_BASE_URL}/tickets/attendance/manual`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ organizerId, ticketId })
    });
}

async function apiGetAttendanceSummary(organizerId) {
    return await fetch(`${API_BASE_URL}/tickets/attendance/summary/${organizerId}`, {
        method: 'GET'
    });
}

async function apiDownloadTicketPdf(ticketId, userId) {
    return await fetch(`${API_BASE_URL}/tickets/${ticketId}/download?userId=${userId}`, {
        method: 'GET'
    });
}

async function apiExportAttendanceExcel(organizerId) {
    return await fetch(`${API_BASE_URL}/tickets/attendance/export/excel/${organizerId}`, {
        method: 'GET'
    });
}