const dealForm = document.getElementById("dealForm");
const dealRows = document.getElementById("dealRows");
const dealMessage = document.getElementById("dealMessage");
const addDealButton = document.getElementById("addDealButton");

function showDealMessage(text, type) {
    dealMessage.textContent = text;
    dealMessage.dataset.type = type || "";
}

async function loadDeals() {
    const admin = await requireAdmin();
    if (!admin) return;

    loadAdminLayout("deals");
    const { data, error } = await supabaseClient
        .from("deals")
        .select("id,client_name,deal_title,deal_value,status,cancellation_reason,created_at,updated_at")
        .order("created_at", { ascending: false });

    if (error) {
        console.error("Unable to load deals:", error);
        showDealMessage("Unable to load deals: " + error.message, "error");
        return;
    }

    showDealMessage("", "");
    dealRows.innerHTML = (data || []).map(deal => `
        <tr>
            <td>${escapeHTML(deal.client_name)}</td>
            <td>${escapeHTML(deal.deal_title)}</td>
            <td>${money(deal.deal_value)}</td>
            <td>
                <select class="form-control" data-field="status"
                        aria-label="Status for ${escapeHTML(deal.deal_title)}">
                    ${["In Progress", "Confirmed", "Cancelled"].map(status =>
                        `<option value="${status}" ${deal.status === status ? "selected" : ""}>${status}</option>`
                    ).join("")}
                </select>
            </td>
            <td>
                <input class="form-control" data-field="reason"
                       value="${escapeHTML(deal.cancellation_reason || "")}"
                       maxlength="1000" placeholder="Required if cancelled"
                       aria-label="Cancellation reason for ${escapeHTML(deal.deal_title)}">
            </td>
            <td>
                <button class="action-btn" type="button" data-action="save"
                        data-id="${escapeHTML(deal.id)}">Save</button>
            </td>
        </tr>
    `).join("") || `<tr><td colspan="6">No deals yet.</td></tr>`;
}

dealForm.addEventListener("submit", async event => {
    event.preventDefault();
    if (!window.currentAdmin) return;

    const value = document.getElementById("dealValue").valueAsNumber;
    if (!Number.isFinite(value) || value < 0) {
        showDealMessage("Enter a valid non-negative deal value.", "error");
        return;
    }

    const deal = {
        client_name: document.getElementById("clientName").value.trim(),
        deal_title: document.getElementById("dealTitle").value.trim(),
        deal_value: value,
        notes: document.getElementById("dealNotes").value.trim()
    };
    if (!deal.client_name || !deal.deal_title) {
        showDealMessage("Client name and deal title are required.", "error");
        return;
    }

    addDealButton.disabled = true;
    showDealMessage("Adding deal...", "");
    try {
        const { error } = await supabaseClient.from("deals").insert(deal);
        if (error) throw error;

        dealForm.reset();
        await loadDeals();
        showDealMessage("Deal added successfully.", "success");
    } catch (error) {
        console.error("Unable to add deal:", error);
        showDealMessage("Unable to add deal: " + error.message, "error");
    } finally {
        addDealButton.disabled = false;
    }
});

dealRows.addEventListener("click", async event => {
    const button = event.target.closest('[data-action="save"]');
    if (!button) return;

    const row = button.closest("tr");
    const id = button.dataset.id;
    const status = row.querySelector('[data-field="status"]').value;
    const reason = row.querySelector('[data-field="reason"]').value.trim();
    if (status === "Cancelled" && !reason) {
        showDealMessage("Enter a cancellation reason before cancelling a deal.", "error");
        row.querySelector('[data-field="reason"]').focus();
        return;
    }

    button.disabled = true;
    try {
        const { error } = await supabaseClient
            .from("deals")
            .update({
                status,
                cancellation_reason: status === "Cancelled" ? reason : null
            })
            .eq("id", id);
        if (error) throw error;

        await loadDeals();
        showDealMessage("Deal updated successfully.", "success");
    } catch (error) {
        console.error("Unable to update deal:", error);
        showDealMessage("Unable to update deal: " + error.message, "error");
    } finally {
        button.disabled = false;
    }
});

loadDeals();
