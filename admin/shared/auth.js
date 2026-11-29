(function () {
    let validationInProgress = false;
    let currentAdmin = null;

    function showAuthError(text) {
        let errorElement = document.getElementById("errorMessage");
        if (!errorElement) {
            errorElement = document.createElement("p");
            errorElement.id = "authError";
            errorElement.setAttribute("role", "alert");
            const main = document.querySelector(".main-content") || document.body;
            main.prepend(errorElement);
        }
        errorElement.textContent = text;
    }

    async function getActiveAdmin() {
        const { data: { session }, error: sessionError } =
            await supabaseClient.auth.getSession();
        if (sessionError) throw sessionError;
        if (!session) return null;

        const { data: admin, error } = await supabaseClient
            .from("admin_users")
            .select("user_id,email,role,is_active")
            .eq("user_id", session.user.id)
            .eq("is_active", true)
            .maybeSingle();
        if (error) throw error;
        if (!admin) return null;

        return {
            ...admin,
            email: session.user.email || admin.email
        };
    }

    function redirectToLogin() {
        window.location.replace("../login/login.html");
    }

    window.requireAdmin = async function () {
        try {
            currentAdmin = await getActiveAdmin();
            if (!currentAdmin) {
                await supabaseClient.auth.signOut();
                redirectToLogin();
                return null;
            }

            window.currentAdmin = currentAdmin;
            const emailElement = document.getElementById("adminEmail");
            if (emailElement) emailElement.textContent = currentAdmin.email;
            const roleElement = document.getElementById("adminRole");
            if (roleElement) roleElement.textContent = currentAdmin.role;
            document.querySelectorAll("[data-owner-only]").forEach(element => {
                element.hidden = currentAdmin.role !== "owner";
            });
            return currentAdmin;
        } catch (error) {
            console.error("Admin access verification failed:", error);
            showAuthError(
                "Unable to verify admin access. Protected data was not loaded. Try refreshing."
            );
            return null;
        }
    };

    window.logoutAdmin = async function () {
        try {
            const { error } = await supabaseClient.auth.signOut();
            if (error) throw error;
            window.location.replace("../login/login.html");
        } catch (error) {
            console.error("Admin logout failed:", error);
            showAuthError("Logout failed. Retry, then close this page.");
        }
    };

    async function revalidateVisibleSession() {
        if (!currentAdmin || validationInProgress ||
            document.visibilityState === "hidden") return;
        validationInProgress = true;
        try {
            const admin = await getActiveAdmin();
            if (!admin) {
                currentAdmin = null;
                window.currentAdmin = null;
                await supabaseClient.auth.signOut();
                redirectToLogin();
                return;
            }
            currentAdmin = admin;
            window.currentAdmin = admin;
            const emailElement = document.getElementById("adminEmail");
            if (emailElement) emailElement.textContent = admin.email;
            const roleElement = document.getElementById("adminRole");
            if (roleElement) roleElement.textContent = admin.role;
            document.querySelectorAll("[data-owner-only]").forEach(element => {
                element.hidden = admin.role !== "owner";
            });
        } catch (error) {
            console.error("Admin session revalidation failed:", error);
            showAuthError(
                "Session verification failed. Refresh before continuing."
            );
        } finally {
            validationInProgress = false;
        }
    }

    window.addEventListener("focus", revalidateVisibleSession);
    document.addEventListener("visibilitychange", revalidateVisibleSession);
})();
