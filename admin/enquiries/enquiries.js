let allEnquiries = [];
let activeAdmins = [];

const enquiryStatuses = [
    "New",
    "Contacted",
    "Follow-up",
    "Meeting Scheduled",
    "Proposal Sent",
    "Converted",
    "Rejected"
];
const meetingStatuses = [
    "Not Scheduled",
    "Scheduled",
    "Completed",
    "Cancelled"
];

const enquiryRows = document.getElementById("enquiryRows");
const enquiryMessage = document.getElementById("enquiryMessage");
const searchInput = document.getElementById("searchInput");
const statusFilter = document.getElementById("statusFilter");

function showEnquiryMessage(text, type) {
    enquiryMessage.textContent = text;
    enquiryMessage.dataset.type = type || "";
}

function displayDate(value) {
    if (!value) return "-";
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? "-" : date.toLocaleString("en-IN");
}

function datetimeLocalValue(value) {
    if (!value) return "";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "";
    const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
    return localDate.toISOString().slice(0, 16);
}

async function loadEnquiries() {
    const admin = await requireAdmin();
    if (!admin) return;
    loadAdminLayout("enquiries");

    const [enquiriesResult, adminsResult] = await Promise.all([
        supabaseClient.from("contact_messages")
            .select("id,name,email,phone,subject,service,budget,message,status,assigned_to,follow_up_at,meeting_status,created_at")
            .order("created_at", { ascending: false }),
        supabaseClient.from("admin_users")
            .select("user_id,email")
            .eq("is_active", true)
            .order("email")
    ]);

    if (enquiriesResult.error) {
        console.error("Unable to load enquiries:", enquiriesResult.error);
        showEnquiryMessage(
            "Unable to load enquiries: " + enquiriesResult.error.message,
            "error"
        );
        return;
    }

    allEnquiries = enquiriesResult.data || [];
    if (adminsResult.error) {
        console.error("Unable to load active admins for assignment:", adminsResult.error);
        activeAdmins = [];
        showEnquiryMessage(
            "Enquiries loaded, but team assignments are unavailable: " +
                adminsResult.error.message,
            "error"
        );
    } else {
        activeAdmins = adminsResult.data || [];
        showEnquiryMessage("", "");
    }
    renderEnquiries();
}

function renderEnquiries() {
    const query = searchInput.value.trim().toLowerCase();
    const selectedStatus = statusFilter.value;
    const items = allEnquiries.filter(item => {
        const searchable = [
            item.name, item.email, item.phone, item.subject, item.service, item.message
        ].some(value => String(value || "").toLowerCase().includes(query));
        return searchable && (!selectedStatus || item.status === selectedStatus);
    });

    enquiryRows.innerHTML = items.map(item => `
        <tr>
            <td>
                <strong>${escapeHTML(item.name)}</strong><br>
                <small>${escapeHTML(item.phone || "-")}</small>
            </td>
            <td>${escapeHTML(item.email)}</td>
            <td>${escapeHTML(item.service || item.subject || "-")}</td>
            <td>${item.budget == null ? "-" : money(item.budget)}</td>
            <td>
                <button class="small-btn" type="button" data-action="view"
                        data-id="${escapeHTML(item.id)}">View</button>
            </td>
            <td>
                <select class="form-control" data-field="status"
                        aria-label="Status for ${escapeHTML(item.name)}">
                    ${enquiryStatuses.map(status =>
                        `<option value="${status}" ${item.status === status ? "selected" : ""}>${status}</option>`
                    ).join("")}
                </select>
            </td>
            <td>
                <select class="form-control" data-field="assigned"
                        aria-label="Assigned team member for ${escapeHTML(item.name)}">
                    <option value="">Unassigned</option>
                    ${activeAdmins.map(member => `
                        <option value="${escapeHTML(member.user_id)}"
                            ${item.assigned_to === member.user_id ? "selected" : ""}>
                            ${escapeHTML(member.email)}
                        </option>
                    `).join("")}
                </select>
            </td>
            <td>
                <input class="form-control" type="datetime-local"
                       data-field="follow-up" value="${datetimeLocalValue(item.follow_up_at)}"
                       aria-label="Follow-up for ${escapeHTML(item.name)}">
            </td>
            <td>
                <select class="form-control" data-field="meeting"
                        aria-label="Meeting status for ${escapeHTML(item.name)}">
                    ${meetingStatuses.map(status =>
                        `<option value="${status}" ${item.meeting_status === status ? "selected" : ""}>${status}</option>`
                    ).join("")}
                </select>
            </td>
            <td>${displayDate(item.created_at)}</td>
            <td>
                <button class="small-btn" type="button" data-action="save"
                        data-id="${escapeHTML(item.id)}">Save</button>
            </td>
        </tr>
    `).join("") || `<tr><td colspan="11">No enquiries found.</td></tr>`;
}

async function updateEnquiry(id, row, button) {
    const status = row.querySelector('[data-field="status"]').value;
    const meeting = row.querySelector('[data-field="meeting"]').value;
    const followValue = row.querySelector('[data-field="follow-up"]').value;
    const assignedValue = row.querySelector('[data-field="assigned"]').value;
    const followUpAt = followValue ? new Date(followValue).toISOString() : null;
    const item = allEnquiries.find(enquiry => String(enquiry.id) === String(id));
    if (!item) return;

    const changes = {
        status,
        meeting_status: meeting,
        follow_up_at: followUpAt,
        assigned_to: assignedValue || null
    };
    button.disabled = true;
    try {
        const { error } = await supabaseClient
            .from("contact_messages")
            .update(changes)
            .eq("id", id);
        if (error) throw error;

        await loadEnquiries();
        showEnquiryMessage("Enquiry updated successfully.", "success");
    } catch (error) {
        console.error("Unable to update enquiry:", error);
        showEnquiryMessage("Unable to update enquiry: " + error.message, "error");
    } finally {
        button.disabled = false;
    }
}

enquiryRows.addEventListener("click", event => {
    const button = event.target.closest("[data-action]");
    if (!button) return;

    const item = allEnquiries.find(
        enquiry => String(enquiry.id) === button.dataset.id
    );
    if (!item) return;

    if (button.dataset.action === "view") {
        window.alert([
            "Client: " + (item.name || "-"),
            "Email: " + (item.email || "-"),
            "Phone: " + (item.phone || "-"),
            "Service: " + (item.service || item.subject || "-"),
            "Budget: " + (item.budget == null ? "-" : money(item.budget)),
            "Created: " + displayDate(item.created_at),
            "",
            "Message:",
            item.message || "-"
        ].join("\n"));
        return;
    }

    if (button.dataset.action === "save") {
        updateEnquiry(button.dataset.id, button.closest("tr"), button);
    }
});

searchInput.addEventListener("input", renderEnquiries);
statusFilter.addEventListener("change", renderEnquiries);

loadEnquiries();
