// Vighnaharta Tech - Shared Admin Functions

window.currentAdmin = null;

window.loadAdminLayout = function (activePage) {
    const sidebar = document.getElementById("sidebar");

    if (!sidebar) return;

    const links = [
        ["dashboard", "Dashboard", "../dashboard/dashboard.html", "fa-chart-pie"],
        ["enquiries", "Enquiries", "../enquiries/enquiries.html", "fa-envelope"],
        ["deals", "Deals", "../deals/deals.html", "fa-handshake"],
        ["projects", "Projects", "../projects/projects.html", "fa-folder-open"],
        ["team", "Team", "../team/team.html", "fa-users"],
        ["website", "Main Website", "../../index.html", "fa-globe"]
    ];

    sidebar.innerHTML = `
        <a class="brand" href="../dashboard/dashboard.html"
           aria-label="Vighnaharta Tech admin dashboard">
            <img src="../../logo.jpg" alt="Vighnaharta Tech">
        </a>
        <nav class="sidebar-nav" aria-label="Admin navigation">
            ${links.map(([id, name, url, icon]) => `
                <a class="nav-link ${activePage === id ? "active" : ""}"
                   href="${url}"
                   aria-label="${name}"
                   data-tooltip="${name}"
                   ${activePage === id ? 'aria-current="page"' : ""}>
                    <i class="fa-solid ${icon}" aria-hidden="true"></i>
                    <span class="visually-hidden">${name}</span>
                </a>
            `).join("")}
        </nav>
        <div class="sidebar-bottom">
            <button type="button" class="nav-link" id="adminLogout"
                    aria-label="Logout" data-tooltip="Logout">
                <i class="fa-solid fa-right-from-bracket" aria-hidden="true"></i>
                <span class="visually-hidden">Logout</span>
            </button>
        </div>
    `;

    sidebar.querySelector("#adminLogout")
        .addEventListener("click", window.logoutAdmin);
};

window.money = function (amount) {
    return new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: "INR",
        maximumFractionDigits: 0
    }).format(Number(amount || 0));
};

window.escapeHTML = function (value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);
};