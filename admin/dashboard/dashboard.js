function showDate(value) {
    if (!value) return "-";
    const date = new Date(value);
    return Number.isNaN(date.getTime())
        ? "-"
        : date.toLocaleDateString("en-IN");
}

async function loadDashboard() {
    const admin = await requireAdmin();
    if (!admin) return;

    loadAdminLayout("dashboard");

    const [summaryResult, enquiriesResult, dealsResult] = await Promise.all([
        supabaseClient.rpc("admin_dashboard_summary"),
        supabaseClient.from("contact_messages")
            .select("id,name,email,subject,status,created_at")
            .order("created_at", { ascending: false })
            .limit(7),
        supabaseClient.from("deals")
            .select("id,client_name,deal_title,deal_value,status,updated_at")
            .order("updated_at", { ascending: false })
            .limit(7)
    ]);

    const errors = [];
    if (summaryResult.error) {
        console.error("Dashboard summary failed:", summaryResult.error);
        errors.push("Unable to load dashboard statistics: " + summaryResult.error.message);
    } else {
        const summary = summaryResult.data || {};
        document.getElementById("totalEnquiries").textContent =
            summary.totalEnquiries ?? 0;
        document.getElementById("newEnquiries").textContent =
            summary.newEnquiries ?? 0;
        document.getElementById("confirmedDeals").textContent =
            summary.confirmedDeals ?? 0;
        document.getElementById("inProgressDeals").textContent =
            summary.inProgressDeals ?? 0;
        document.getElementById("cancelledDeals").textContent =
            summary.cancelledDeals ?? 0;
        document.getElementById("totalRevenue").textContent =
            money(summary.confirmedRevenue);
    }

    if (enquiriesResult.error) {
        console.error("Dashboard enquiries failed:", enquiriesResult.error);
        errors.push("Unable to load recent enquiries: " + enquiriesResult.error.message);
    }
    if (dealsResult.error) {
        console.error("Dashboard deals failed:", dealsResult.error);
        errors.push("Unable to load recent deals: " + dealsResult.error.message);
    }
    document.getElementById("errorMessage").textContent = errors.join(" ");

    const enquiries = enquiriesResult.data || [];
    document.getElementById("recentEnquiries").innerHTML =
        enquiries.map(item => `
            <tr>
                <td>${escapeHTML(item.name)}</td>
                <td>${escapeHTML(item.email)}</td>
                <td>${escapeHTML(item.subject)}</td>
                <td>${escapeHTML(item.status || "New")}</td>
                <td>${showDate(item.created_at)}</td>
            </tr>
        `).join("") || `<tr><td colspan="5">No enquiries found.</td></tr>`;

    const deals = dealsResult.data || [];
    document.getElementById("recentDeals").innerHTML =
        deals.map(deal => `
            <tr>
                <td>${escapeHTML(deal.client_name)}</td>
                <td>${escapeHTML(deal.deal_title)}</td>
                <td>${money(deal.deal_value)}</td>
                <td>${escapeHTML(deal.status)}</td>
                <td>${showDate(deal.updated_at)}</td>
            </tr>
        `).join("") || `<tr><td colspan="5">No deals found.</td></tr>`;
}

loadDashboard();
