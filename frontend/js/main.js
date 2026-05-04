let showingArchive = false;
let showingArchivedTickets = false;
let attendanceSummaryInterval = null;
let qrScannerInstance = null;
let lastScannedTicketCode = null;
let confirmActionCallback = null;

function enforceRoleAccess() {
    const currentUser = JSON.parse(localStorage.getItem('currentUser'));
    const isLoginPage = window.location.pathname.includes('login.html');

    if (!currentUser && !isLoginPage) {
        window.location.href = 'login.html';
        return;
    }

    if (currentUser && isLoginPage) {
        window.location.href = 'index.html';
        return;
    }

    if (!currentUser) return;

    const userRole = (currentUser.role || '').toUpperCase();
    const createBtn = document.getElementById('create-event-btn');
    const organizerItems = document.querySelectorAll('.organizer-only');
    const attendeeItems = document.querySelectorAll('.attendee-only');
    const headerTitle = document.querySelector('header h1');

    if (userRole === 'ORGANIZER') {
        if (createBtn) {
            createBtn.classList.remove('hidden');
            createBtn.style.display = 'block';
        }
        organizerItems.forEach(item => {
            item.classList.remove('hidden');
            item.style.display = 'block';
        });
        attendeeItems.forEach(item => {
            item.classList.add('hidden');
            item.style.display = 'none';
        });
        if (headerTitle) headerTitle.innerText = 'Organizer Dashboard';
    } else {
        if (createBtn) {
            createBtn.classList.add('hidden');
            createBtn.style.display = 'none';
        }
        organizerItems.forEach(item => {
            item.classList.add('hidden');
            item.style.display = 'none';
        });
        attendeeItems.forEach(item => {
            item.classList.remove('hidden');
            item.style.display = 'block';
        });
        if (headerTitle) headerTitle.innerText = 'Available Events';
    }
}

function initSidebarToggle() {
    const menuToggleBtn = document.getElementById('menuToggleBtn');
    const sidebar = document.getElementById('sidebar');
    const overlay = document.getElementById('sidebarOverlay');

    if (!menuToggleBtn || !sidebar || !overlay) return;

    menuToggleBtn.addEventListener('click', () => {
        toggleSidebar();
    });

    window.addEventListener('resize', () => {
        if (window.innerWidth <= 768) {
            sidebar.classList.remove('closed');
            overlay.classList.remove('visible');
        } else {
            sidebar.classList.remove('open');
            overlay.classList.remove('visible');
        }
    });
}

function toggleSidebar(forceOpen) {
    const sidebar = document.getElementById('sidebar');
    const overlay = document.getElementById('sidebarOverlay');
    if (!sidebar || !overlay) return;

    if (window.innerWidth <= 768) {
        const shouldOpen = typeof forceOpen === 'boolean' ? forceOpen : !sidebar.classList.contains('open');
        sidebar.classList.toggle('open', shouldOpen);
        overlay.classList.toggle('visible', shouldOpen);
    } else {
        sidebar.classList.toggle('closed');
    }
}

window.addEventListener('DOMContentLoaded', () => {
    initSidebarToggle();
});

function logout() {
    stopQrScanner();
    if (attendanceSummaryInterval) clearInterval(attendanceSummaryInterval);
    localStorage.removeItem('currentUser');
    window.location.href = 'login.html';
}

function showSection(sectionId) {
    const sections = ['dashboard-section', 'manage-section', 'registrations-section', 'tickets-section'];
    sections.forEach(id => {
        const el = document.getElementById(id);
        if (el) el.classList.add('hidden');
    });

    const targetId = sectionId === 'dashboard' ? 'dashboard-section' : `${sectionId}-section`;
    const target = document.getElementById(targetId);
    if (target) target.classList.remove('hidden');

    document.querySelectorAll('#sidebar-menu li').forEach(li => li.classList.remove('active'));
    const activeMenuItem = document.getElementById(`menu-${sectionId}`);
    if (activeMenuItem) activeMenuItem.classList.add('active');

    showingArchive = false;
    showingArchivedTickets = false;
    const activeManage = document.getElementById('active-manage-container');
    const archiveManage = document.getElementById('archive-manage-container');
    if (activeManage) activeManage.classList.remove('hidden');
    if (archiveManage) archiveManage.classList.add('hidden');
    const toggleArchiveBtn = document.getElementById('toggle-archive-btn');
    if (toggleArchiveBtn) toggleArchiveBtn.innerText = 'View Archive';

    const activeTickets = document.getElementById('active-tickets-container');
    const archiveTickets = document.getElementById('archive-tickets-container');
    if (activeTickets) activeTickets.classList.remove('hidden');
    if (archiveTickets) archiveTickets.classList.add('hidden');
    const toggleTicketsBtn = document.getElementById('toggle-tickets-btn');
    if (toggleTicketsBtn) toggleTicketsBtn.innerText = 'View Cancelled';

    if (sectionId !== 'registrations') {
        stopQrScanner();
        if (attendanceSummaryInterval) {
            clearInterval(attendanceSummaryInterval);
            attendanceSummaryInterval = null;
        }
    }

    if (sectionId === 'dashboard') loadEvents();
    if (sectionId === 'manage') loadManageEvents();
    if (sectionId === 'registrations') {
        loadAttendeeList();
        loadAttendanceSummary();
        attendanceSummaryInterval = setInterval(loadAttendanceSummary, 5000);
    }
    if (sectionId === 'tickets') loadMyTickets();
}

function toggleArchiveView() {
    showingArchive = !showingArchive;
    const activeCont = document.getElementById('active-manage-container');
    const archiveCont = document.getElementById('archive-manage-container');
    const btn = document.getElementById('toggle-archive-btn');

    if (showingArchive) {
        activeCont.classList.add('hidden');
        archiveCont.classList.remove('hidden');
        btn.innerText = 'Back to Active';
    } else {
        activeCont.classList.remove('hidden');
        archiveCont.classList.add('hidden');
        btn.innerText = 'View Archive';
    }
}

function toggleTicketArchiveView() {
    showingArchivedTickets = !showingArchivedTickets;
    const activeCont = document.getElementById('active-tickets-container');
    const archiveCont = document.getElementById('archive-tickets-container');
    const btn = document.getElementById('toggle-tickets-btn');

    if (showingArchivedTickets) {
        activeCont.classList.add('hidden');
        archiveCont.classList.remove('hidden');
        btn.innerText = 'Back to Active';
    } else {
        activeCont.classList.remove('hidden');
        archiveCont.classList.add('hidden');
        btn.innerText = 'View Cancelled';
    }
}

function openModal() {
    document.getElementById('event-modal').classList.remove('hidden');
}

function closeModal() {
    document.getElementById('event-modal').classList.add('hidden');
}

function closeEditModal() {
    document.getElementById('edit-modal').classList.add('hidden');
}

function openEditModal(event, e) {
    if (e) e.stopPropagation();
    document.getElementById('edit-event-id').value = event.id;
    document.getElementById('edit-event-title').value = event.title;
    document.getElementById('edit-event-desc').value = event.description || '';
    document.getElementById('edit-event-venue').value = event.venue || '';
    document.getElementById('edit-event-type').value = event.eventType;
    document.getElementById('edit-event-capacity').value = event.capacityLimit;
    if (event.eventDate) document.getElementById('edit-event-date').value = event.eventDate.substring(0, 16);
    document.getElementById('edit-event-price').value = event.price || 0;
    document.getElementById('edit-price-group').style.display = event.eventType === 'Paid' ? 'block' : 'none';
    document.getElementById('edit-modal').classList.remove('hidden');
}

function openDetailModal(event) {
    const body = document.getElementById('detail-body');
    const isFull = event.registeredCount >= event.capacityLimit;
    const priceDisplay = event.eventType === 'Paid' ? `PHP ${(event.price || 0).toFixed(2)}` : 'Free';

    body.innerHTML = `
        <h1 style="color: var(--accent-purple); margin-bottom: 0.5rem;">${event.title}</h1>
        <p><strong>Organizer:</strong> ${event.organizer?.fullName || 'System'}</p>
        <p><strong>Venue:</strong> ${event.venue || 'TBA'}</p>
        <hr style="margin: 1rem 0; opacity: 0.2;">
        <div class="registration-status ${isFull ? 'status-full' : 'status-available'}">
            Attendance: ${event.registeredCount} / ${event.capacityLimit}
        </div>
        <h3 style="margin-top: 1.5rem;">Event Description</h3>
        <p style="white-space: pre-wrap; line-height: 1.6; color: #4A5568;">${event.description || 'No description provided.'}</p>
        <hr style="margin: 1rem 0; opacity: 0.2;">
        <p><strong>Date:</strong> ${formatDate(event.eventDate)}</p>
        <p><strong>Venue:</strong> ${event.venue || 'TBA'}</p>
        <p><strong>Type:</strong> ${event.eventType} (${priceDisplay})</p>
    `;
    document.getElementById('detail-modal').classList.remove('hidden');
}

function closeDetailModal() {
    document.getElementById('detail-modal').classList.add('hidden');
}

function openAttendeeModal(event) {
    document.getElementById('attendee-modal-title').innerText = `${event.title} — ${event.venue || 'Venue TBA'}`;
    document.getElementById('attendee-search').value = '';
    document.getElementById('attendee-modal-body').innerHTML = '<tr><td colspan="5" style="text-align:center; padding: 20px;">Loading attendees…</td></tr>';
    document.getElementById('attendee-modal').classList.remove('hidden');
    loadEventAttendees(event.id);
}

function closeAttendeeModal() {
    document.getElementById('attendee-modal').classList.add('hidden');
}

function filterAttendeeList() {
    const query = document.getElementById('attendee-search').value.toLowerCase();
    document.querySelectorAll('#attendee-modal-body tr').forEach(row => {
        const text = row.innerText.toLowerCase();
        row.style.display = text.includes(query) ? '' : 'none';
    });
}

function openConfirmModal(message, actionCallback) {
    document.getElementById('confirm-message').innerText = message;
    confirmActionCallback = actionCallback;
    document.getElementById('confirm-modal').classList.remove('hidden');
}

function closeConfirmModal() {
    document.getElementById('confirm-modal').classList.add('hidden');
    confirmActionCallback = null;
}

async function loadEventAttendees(eventId) {
    const body = document.getElementById('attendee-modal-body');
    if (!body) return;
    try {
        const response = await apiGetEventAttendees(eventId);
        if (!response.ok) {
            body.innerHTML = '<tr><td colspan="5" style="text-align:center; padding: 20px; color: red;">Could not load attendees.</td></tr>';
            return;
        }

        const attendees = await response.json();
        if (attendees.length === 0) {
            body.innerHTML = '<tr><td colspan="5" style="text-align:center; padding: 20px; color: #666;">No attendees registered yet.</td></tr>';
            return;
        }

        body.innerHTML = attendees.map(ticket => {
            const attendance = ticket.checkedIn ? 'Present' : 'Not Checked In';
            const checkedAt = ticket.checkInTime ? formatDate(ticket.checkInTime) : '-';
            return `
                <tr>
                    <td>${ticket.user.fullName}</td>
                    <td>${ticket.user.email}</td>
                    <td><code style="background: #f1f5f9; padding: 4px 8px; border-radius: 4px;">${ticket.ticketCode}</code></td>
                    <td>${attendance}</td>
                    <td>${checkedAt}</td>
                </tr>
            `;
        }).join('');
    } catch (err) {
        console.error('Load attendees failed', err);
        body.innerHTML = '<tr><td colspan="5" style="text-align:center; padding: 20px; color: red;">Unable to fetch attendees.</td></tr>';
    }
}

function showFeedback(type, title, message) {
    const modal = document.getElementById('feedback-modal');
    const icon = document.getElementById('feedback-icon');
    const titleEl = document.getElementById('feedback-title');
    titleEl.innerText = title;
    document.getElementById('feedback-message').innerText = message;
    icon.innerText = type === 'success' ? 'OK' : 'X';
    titleEl.style.color = type === 'success' ? 'var(--accent-purple)' : 'var(--accent-red)';
    modal.classList.remove('hidden');
}

function closeFeedbackModal() {
    document.getElementById('feedback-modal').classList.add('hidden');
}

function openHelpModal() {
    const modal = document.getElementById('help-modal');
    if (modal) modal.classList.remove('hidden');
}

function closeHelpModal() {
    const modal = document.getElementById('help-modal');
    if (modal) modal.classList.add('hidden');
}

const confirmBtn = document.getElementById('confirm-action-btn');
if (confirmBtn) {
    confirmBtn.onclick = async function() {
        if (!confirmActionCallback) return;
        const callback = confirmActionCallback;
        closeConfirmModal();
        await callback();
    };
}

function formatDate(dateString) {
    if (!dateString) return 'TBA';
    const options = { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' };
    return new Date(dateString).toLocaleDateString('en-US', options);
}

async function loadEvents() {
    const grid = document.getElementById('events-grid');
    if (!grid) return;
    const currentUser = JSON.parse(localStorage.getItem('currentUser'));

    try {
        const response = await apiGetEvents();
        if (!response.ok) return;
        const events = await response.json();
        const activeEvents = events.filter(e => e.status !== 'CANCELLED');
        const totalEventsEl = document.getElementById('total-events');
        if (totalEventsEl) totalEventsEl.innerText = activeEvents.length;

        grid.innerHTML = '';
        activeEvents.forEach(event => {
                    const card = document.createElement('div');
                    card.className = 'event-card';
                    card.onclick = () => openDetailModal(event);
                    const priceDisplay = event.eventType === 'Paid' ? ` - PHP ${(event.price || 0).toFixed(2)}` : '';
                    card.innerHTML = `
                <span class="event-badge">${event.eventType}${priceDisplay}</span>
                <h3>${event.title}</h3>
                <p style="font-size: 0.85rem; color: var(--accent-purple);">${event.organizer?.fullName || 'Organizer'}</p>
                <p style="font-size: 0.85rem; color: #4A5568; margin-top: 0.35rem;">${event.venue || 'Venue TBA'}</p>
                <div class="registration-status" style="font-size: 0.8rem; margin: 10px 0;">
                    ${event.registeredCount} / ${event.capacityLimit} Registered
                </div>
                <p style="font-size: 0.85rem; color: #8D99AE;">${formatDate(event.eventDate)}</p>
                ${currentUser?.role === 'ATTENDEE'
                    ? `<button class="btn-primary w-100" style="margin-top:1rem" onclick="event.stopPropagation(); registerForEvent(${currentUser.id}, ${event.id})">Register</button>`
                    : ''}
            `;
            grid.appendChild(card);
        });
    } catch (err) {
        console.error('Fetch error', err);
    }
}

async function loadManageEvents() {
    const activeGrid = document.getElementById('manage-grid');
    const archiveGrid = document.getElementById('archive-grid');
    const currentUser = JSON.parse(localStorage.getItem('currentUser'));
    if (!activeGrid || !archiveGrid || !currentUser) return;

    const response = await apiGetEventsByOrganizer(currentUser.id);
    if (!response.ok) return;
    const myEvents = await response.json();

    activeGrid.innerHTML = '';
    archiveGrid.innerHTML = '';

    myEvents.forEach(event => {
        const card = document.createElement('div');
        card.className = 'event-card';
        card.onclick = () => openDetailModal(event);
        const priceDisplay = event.eventType === 'Paid' ? ` - PHP ${(event.price || 0).toFixed(2)}` : '';

        if (event.status === 'CANCELLED') {
            card.style.opacity = '0.7';
            card.innerHTML = `
                <span class="event-badge" style="background:#8D99AE">ARCHIVED</span>
                <h3 style="text-decoration:line-through">${event.title}</h3>
                <p>${formatDate(event.eventDate)}</p>
                <p style="color:var(--accent-red); font-weight:bold;">Cancelled</p>
            `;
            archiveGrid.appendChild(card);
        } else {
            const eventJson = JSON.stringify(event).replace(/"/g, '&quot;');
            card.innerHTML = `
                <div class="manage-btns">
                    <button class="btn-icon" onclick="openEditModal(${eventJson}, event)">Edit</button>
                    <button class="btn-icon" onclick="event.stopPropagation(); cancelEvent(${event.id})">Cancel</button>
                </div>
                <span class="event-badge" style="font-size: 0.7rem;">${event.eventType}${priceDisplay}</span>
                <h3 style="margin-top: 5px;">${event.title}</h3>
                <p style="font-size: 0.85rem; color: #4A5568;">${event.venue || 'Venue TBA'}</p>
                <p>${event.registeredCount} / ${event.capacityLimit} Registered</p>
                <p style="font-size: 0.8rem; color: #8D99AE;">${formatDate(event.eventDate)}</p>
                <button class="btn-outline w-100" style="margin-top: 10px;" onclick="event.stopPropagation(); openAttendeeModal(${eventJson})">View Attendees</button>
            `;
            activeGrid.appendChild(card);
        }
    });
}

async function loadAttendeeList() {
    const currentUser = JSON.parse(localStorage.getItem('currentUser'));
    const tableBody = document.getElementById('registrations-table-body');
    if (!tableBody || !currentUser) return;

    tableBody.innerHTML = '<tr><td colspan="8" style="text-align:center; padding: 20px;">Loading attendees...</td></tr>';
    try {
        const response = await apiGetMyAttendees(currentUser.id);
        if (!response.ok) {
            tableBody.innerHTML = '<tr><td colspan="8" style="text-align:center; padding: 20px; color: red;">Backend failed to load data.</td></tr>';
            return;
        }

        const tickets = await response.json();
        if (tickets.length === 0) {
            tableBody.innerHTML = '<tr><td colspan="8" style="text-align:center; padding: 20px; color: #666;">No attendees registered yet.</td></tr>';
            return;
        }

        tableBody.innerHTML = tickets.map(t => {
            const attendanceClass = t.checkedIn ? 'status-confirmed' : 'status-pending';
            const attendanceText = t.checkedIn ? `Present (${t.checkInMethod || 'CHECK_IN'})` : 'Awaiting Check-in';
            const checkInTime = t.checkInTime ? formatDate(t.checkInTime) : '-';
            const lateText = t.checkedIn ? (t.lateArrival ? 'Late' : 'On Time') : '-';
            const actionButton = t.checkedIn
                ? '<button class="btn-status" disabled>✓ Present</button>'
                : `<button class="btn-outline" onclick="manualMarkAttendance(${t.id})">Mark Present</button>`;

            return `
                <tr style="box-shadow: 0 2px 5px rgba(0,0,0,0.02);">
                    <td><strong style="color: #2D3748;">${t.event.title}</strong></td>
                    <td style="color: #4A5568;">${t.user.fullName}</td>
                    <td><a href="mailto:${t.user.email}" class="attendee-email">${t.user.email}</a></td>
                    <td><code style="background: #f1f5f9; padding: 4px 8px; border-radius: 4px;">${t.ticketCode}</code></td>
                    <td><span class="status-pill ${attendanceClass}">${attendanceText}</span></td>
                    <td>${checkInTime}</td>
                    <td>${lateText}</td>
                    <td>${actionButton}</td>
                </tr>
            `;
        }).join('');
    } catch (err) {
        console.error('Network error:', err);
        tableBody.innerHTML = '<tr><td colspan="8" style="text-align:center; padding: 20px; color: red;">Network error. Cannot reach server.</td></tr>';
    }
}

async function loadAttendanceSummary() {
    const currentUser = JSON.parse(localStorage.getItem('currentUser'));
    if (!currentUser || currentUser.role !== 'ORGANIZER') return;
    try {
        const response = await apiGetAttendanceSummary(currentUser.id);
        if (!response.ok) return;
        const summary = await response.json();
        document.getElementById('summary-total').innerText = summary.totalRegistered || 0;
        document.getElementById('summary-checked').innerText = summary.checkedIn || 0;
        document.getElementById('summary-late').innerText = summary.lateArrivals || 0;
        document.getElementById('summary-absent').innerText = summary.absent || 0;
    } catch (err) {
        console.error('Summary error', err);
    }
}

async function manualMarkAttendance(ticketId) {
    const currentUser = JSON.parse(localStorage.getItem('currentUser'));
    try {
        const response = await apiMarkAttendanceManual(currentUser.id, ticketId);
        if (!response.ok) {
            showFeedback('error', 'Manual Check-in Failed', await response.text());
            return;
        }
        await loadAttendeeList();
        await loadAttendanceSummary();
        showFeedback('success', 'Attendance Updated', 'Attendee marked as present.');
    } catch (err) {
        console.error('Manual attendance error', err);
        showFeedback('error', 'Manual Check-in Failed', 'Unable to mark attendance.');
    }
}

async function processScannedTicket(ticketCode) {
    const currentUser = JSON.parse(localStorage.getItem('currentUser'));
    const resultEl = document.getElementById('scanner-result');
    if (!ticketCode || !currentUser) return;
    if (ticketCode === lastScannedTicketCode) return;
    lastScannedTicketCode = ticketCode;

    try {
        const response = await apiMarkAttendanceByScan(currentUser.id, ticketCode);
        if (response.ok) {
            const ticket = await response.json();
            resultEl.innerText = `Checked in: ${ticket.user.fullName} (${ticket.ticketCode})`;
            await loadAttendeeList();
            await loadAttendanceSummary();
        } else {
            resultEl.innerText = await response.text();
        }
    } catch (err) {
        console.error('Scan error', err);
        resultEl.innerText = 'Scanner request failed.';
    } finally {
        setTimeout(() => { lastScannedTicketCode = null; }, 2000);
    }
}

async function toggleQrScanner() {
    const container = document.getElementById('scanner-container');
    if (container.classList.contains('hidden')) {
        container.classList.remove('hidden');
        await startQrScanner();
    } else {
        stopQrScanner();
    }
}

async function startQrScanner() {
    const resultEl = document.getElementById('scanner-result');
    if (typeof Html5Qrcode === 'undefined') {
        resultEl.innerText = 'Scanner library not loaded.';
        return;
    }
    try {
        qrScannerInstance = new Html5Qrcode('qr-reader');
        await qrScannerInstance.start(
            { facingMode: 'environment' },
            { fps: 10, qrbox: 220 },
            (decodedText) => processScannedTicket(decodedText),
            () => {}
        );
        resultEl.innerText = 'Scanner active. Point camera at a ticket QR code.';
    } catch (err) {
        console.error('Could not start QR scanner', err);
        resultEl.innerText = 'Unable to access camera scanner.';
    }
}

function stopQrScanner() {
    const container = document.getElementById('scanner-container');
    const reader = document.getElementById('qr-reader');
    const result = document.getElementById('scanner-result');

    if (container) container.classList.add('hidden');
    if (result) result.innerText = '';

    if (!qrScannerInstance) {
        if (reader) reader.innerHTML = '';
        return;
    }

    qrScannerInstance.stop()
        .then(() => qrScannerInstance.clear())
        .catch(() => {})
        .finally(() => { qrScannerInstance = null; });
}

async function exportAttendanceExcel() {
    const currentUser = JSON.parse(localStorage.getItem('currentUser'));
    if (!currentUser) return;
    try {
        const response = await apiExportAttendanceExcel(currentUser.id);
        if (!response.ok) {
            showFeedback('error', 'Export Failed', await response.text());
            return;
        }
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `attendance-report-${Date.now()}.xlsx`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.URL.revokeObjectURL(url);
        showFeedback('success', 'Export Complete', 'Attendance report downloaded.');
    } catch (err) {
        console.error('Export error', err);
        showFeedback('error', 'Export Failed', 'Could not export attendance report.');
    }
}

async function loadMyTickets() {
    const currentUser = JSON.parse(localStorage.getItem('currentUser'));
    const activeGrid = document.getElementById('tickets-grid');
    const archiveGrid = document.getElementById('archive-tickets-grid');
    if (!activeGrid || !archiveGrid || !currentUser || currentUser.role !== 'ATTENDEE') return;

    try {
        const response = await apiGetMyTickets(currentUser.id);
        if (!response.ok) return;
        const tickets = await response.json();
        activeGrid.innerHTML = '';
        archiveGrid.innerHTML = '';

        tickets.forEach(t => {
            const isCancelled = t.event.status === 'CANCELLED';
            if (isCancelled) {
                archiveGrid.innerHTML += `
                    <div class="event-card" style="opacity: 0.7; border-left: 5px solid var(--text-secondary);">
                        <span class="event-badge" style="background: #8D99AE;">CANCELLED</span>
                        <h3 style="text-decoration: line-through;">${t.event.title}</h3>
                        <p style="font-size: 0.8rem;">Code: ${t.ticketCode}</p>
                        <p style="font-size: 0.85rem; margin-top:1rem; color: var(--accent-red); font-weight: bold;">Event Cancelled</p>
                    </div>
                `;
                return;
            }

            const qrId = `qrcode-${t.ticketCode}`;
            setTimeout(() => {
                const el = document.getElementById(qrId);
                if (el) new QRCode(el, { text: t.ticketCode, width: 128, height: 128 });
            }, 100);

            activeGrid.innerHTML += `
                <div class="event-card" style="border-left: 5px solid var(--accent-red);">
                    <h3>${t.event.title}</h3>
                    <p style="font-size: 0.8rem;">Code: ${t.ticketCode}</p>
                    <div id="${qrId}" class="qr-container" style="margin-top: 10px;"></div>
                    <p style="font-size: 0.85rem; margin-top:1rem">${formatDate(t.event.eventDate)}</p>
                    <button class="btn-outline w-100" style="margin-top: 10px;" onclick="downloadTicketPdf(${t.id})">Download PDF Ticket</button>
                </div>
            `;
        });
    } catch (err) {
        console.error('Error loading tickets', err);
    }
}

async function downloadTicketPdf(ticketId) {
    const currentUser = JSON.parse(localStorage.getItem('currentUser'));
    if (!currentUser) return;
    try {
        const response = await apiDownloadTicketPdf(ticketId, currentUser.id);
        if (!response.ok) {
            showFeedback('error', 'Download Failed', await response.text());
            return;
        }
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `ticket-${ticketId}.pdf`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.URL.revokeObjectURL(url);
        showFeedback('success', 'PDF Downloaded', 'Your ticket PDF is ready.');
    } catch (err) {
        console.error('Ticket PDF download failed', err);
        showFeedback('error', 'Download Failed', 'Could not download the ticket PDF.');
    }
}

const createEventForm = document.getElementById('create-event-form');
if (createEventForm) {
    createEventForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const currentUser = JSON.parse(localStorage.getItem('currentUser'));
        const eventData = {
            title: document.getElementById('event-title').value,
            description: document.getElementById('event-desc').value,
            venue: document.getElementById('event-venue').value,
            eventType: document.getElementById('event-type').value,
            capacityLimit: parseInt(document.getElementById('event-capacity').value, 10),
            eventDate: document.getElementById('event-date').value,
            price: parseFloat(document.getElementById('event-price').value) || 0,
            organizerId: currentUser.id
        };
        const response = await apiCreateEvent(eventData);
        if (response.ok) {
            closeModal();
            loadEvents();
        }
    });
}

const editEventForm = document.getElementById('edit-event-form');
if (editEventForm) {
    editEventForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const eventId = document.getElementById('edit-event-id').value;
        const currentUser = JSON.parse(localStorage.getItem('currentUser'));
        const updatedData = {
            title: document.getElementById('edit-event-title').value,
            description: document.getElementById('edit-event-desc').value,
            venue: document.getElementById('edit-event-venue').value,
            eventType: document.getElementById('edit-event-type').value,
            capacityLimit: parseInt(document.getElementById('edit-event-capacity').value, 10),
            eventDate: document.getElementById('edit-event-date').value,
            price: parseFloat(document.getElementById('edit-event-price').value) || 0
        };

        try {
            const response = await apiUpdateEvent(eventId, updatedData, currentUser.id);
            if (response.ok) {
                closeEditModal();
                await loadManageEvents();
                await loadEvents();
                showFeedback('success', 'Changes Saved', 'Event details were updated.');
            } else {
                showFeedback('error', 'Update Failed', await response.text());
            }
        } catch (err) {
            console.error('Update error:', err);
            showFeedback('error', 'Server Error', 'Could not connect to server.');
        }
    });
}

const createTypeSelect = document.getElementById('event-type');
if (createTypeSelect) {
    createTypeSelect.addEventListener('change', function() {
        const priceGroup = document.getElementById('create-price-group');
        if (this.value === 'Paid') {
            priceGroup.style.display = 'block';
        } else {
            priceGroup.style.display = 'none';
            document.getElementById('event-price').value = 0;
        }
    });
}

const editTypeSelect = document.getElementById('edit-event-type');
if (editTypeSelect) {
    editTypeSelect.addEventListener('change', function() {
        const priceGroup = document.getElementById('edit-price-group');
        if (this.value === 'Paid') {
            priceGroup.style.display = 'block';
        } else {
            priceGroup.style.display = 'none';
            document.getElementById('edit-event-price').value = 0;
        }
    });
}

async function cancelEvent(id) {
    openConfirmModal(
        'Are you sure you want to cancel this event? It will be moved to the archive.',
        async () => {
            const currentUser = JSON.parse(localStorage.getItem('currentUser'));
            try {
                const response = await apiCancelEvent(id, currentUser.id);
                if (response.ok) {
                    await loadManageEvents();
                    await loadEvents();
                    showFeedback('success', 'Event Cancelled', 'Event moved to archive.');
                } else {
                    showFeedback('error', 'Cancellation Failed', await response.text());
                }
            } catch (err) {
                console.error('Cancel error:', err);
                showFeedback('error', 'Server Error', 'Could not communicate with server.');
            }
        }
    );
}

async function registerForEvent(userId, eventId) {
    try {
        const response = await apiRegisterForEvent(userId, eventId);
        if (response.ok) {
            showFeedback('success', 'Registration Successful', 'Check My Tickets for your QR and PDF.');
            loadEvents();
        } else {
            showFeedback('error', 'Registration Failed', await response.text());
        }
    } catch (err) {
        showFeedback('error', 'Server Error', 'Could not register at this time.');
    }
}

window.onclick = function(event) {
    const dModal = document.getElementById('detail-modal');
    const eModal = document.getElementById('event-modal');
    const edModal = document.getElementById('edit-modal');
    const cModal = document.getElementById('confirm-modal');
    const fModal = document.getElementById('feedback-modal');
    const hModal = document.getElementById('help-modal');

    if (event.target === dModal) closeDetailModal();
    if (event.target === eModal) closeModal();
    if (event.target === edModal) closeEditModal();
    if (event.target === cModal) closeConfirmModal();
    if (event.target === fModal) closeFeedbackModal();
    if (event.target === hModal) closeHelpModal();
};

window.onkeydown = function(event) {
    if (event.key === 'Escape') {
        closeDetailModal();
        closeModal();
        closeEditModal();
        closeConfirmModal();
        closeFeedbackModal();
        closeHelpModal();
    }
};

window.onload = () => {
    enforceRoleAccess();
    const currentUser = JSON.parse(localStorage.getItem('currentUser'));
    if (!currentUser) return;
    loadEvents();
    if (currentUser.role === 'ATTENDEE') loadMyTickets();
};