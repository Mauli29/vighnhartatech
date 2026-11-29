const teamRows = document.getElementById("teamRows");
const teamForm = document.getElementById("teamForm");
const teamMessage = document.getElementById("teamMessage");

function showTeamMessage(text, type) {
    teamMessage.textContent = text;
    teamMessage.dataset.type = type || "";
}

async function loadTeam() {
    const admin = await requireAdmin();
    if (!admin) return;
    loadAdminLayout("team");

    const { data, error } = await supabaseClient
        .from("admin_users")
        .select("user_id,email,role,is_active,created_at")
        .order("created_at", { ascending: false });

    if (error) {
        console.error("Unable to load team:", error);
        showTeamMessage("Unable to load team members: " + error.message, "error");
        return;
    }

    teamRows.innerHTML = (data || []).map(member => {
        const isSelf = member.user_id === admin.user_id;
        const ownerActions = admin.role === "owner" && !isSelf
            ? `
                <button class="action-btn" type="button" data-action="toggle"
                        data-user="${escapeHTML(member.user_id)}"
                        data-active="${String(!member.is_active)}">
                    ${member.is_active ? "Deactivate" : "Activate"}
                </button>
                <button class="action-btn" type="button" data-action="role"
                        data-user="${escapeHTML(member.user_id)}"
                        data-role="${member.role === "owner" ? "member" : "owner"}">
                    Make ${member.role === "owner" ? "member" : "owner"}
                </button>
            `
            : "-";

        return `
            <tr>
                <td>${escapeHTML(member.email)}</td>
                <td>${escapeHTML(member.role)}</td>
                <td>${member.is_active ? "Active" : "Inactive"}</td>
                <td>${member.created_at
                    ? new Date(member.created_at).toLocaleDateString("en-IN")
                    : "-"}</td>
                <td>${ownerActions}</td>
            </tr>
        `;
    }).join("") || `<tr><td colspan="5">No members found.</td></tr>`;
    showTeamMessage("", "");
}

teamForm.addEventListener("submit", async event => {
    event.preventDefault();
    if (window.currentAdmin?.role !== "owner") {
        showTeamMessage("Only an owner can add team members.", "error");
        return;
    }

    const userId = document.getElementById("memberUID").value.trim();
    const role = document.getElementById("memberRole").value;
    const button = teamForm.querySelector('button[type="submit"]');
    button.disabled = true;
    try {
        const { error } = await supabaseClient.rpc("admin_add_member", {
            p_user_id: userId,
            p_role: role
        });
        if (error) throw error;

        teamForm.reset();
        await loadTeam();
        showTeamMessage(
            "Existing Supabase Auth user added to the admin team.",
            "success"
        );
    } catch (error) {
        console.error("Unable to add team member:", error);
        showTeamMessage("Unable to add team member: " + error.message, "error");
    } finally {
        button.disabled = false;
    }
});

teamRows.addEventListener("click", async event => {
    const button = event.target.closest("[data-action]");
    if (!button || window.currentAdmin?.role !== "owner") return;

    const userId = button.dataset.user;
    button.disabled = true;
    try {
        let result;
        if (button.dataset.action === "toggle") {
            result = await supabaseClient.rpc("admin_set_member_active", {
                p_user_id: userId,
                p_is_active: button.dataset.active === "true"
            });
        } else if (button.dataset.action === "role") {
            result = await supabaseClient.rpc("admin_set_member_role", {
                p_user_id: userId,
                p_role: button.dataset.role
            });
        } else {
            return;
        }
        if (result.error) throw result.error;
        await loadTeam();
        showTeamMessage("Team permissions updated.", "success");
    } catch (error) {
        console.error("Unable to update team access:", error);
        showTeamMessage("Unable to update team access: " + error.message, "error");
    } finally {
        button.disabled = false;
    }
});

loadTeam();
