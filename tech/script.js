const mobileMenu = document.getElementById("mobile-menu");
const navLinks = document.querySelector(".nav-links");
const menuIcon = mobileMenu?.querySelector("i");

function setMenuOpen(isOpen) {
    navLinks?.classList.toggle("active", isOpen);
    mobileMenu?.setAttribute("aria-expanded", String(isOpen));
    if (menuIcon) {
        menuIcon.classList.toggle("fa-xmark", isOpen);
        menuIcon.classList.toggle("fa-bars", !isOpen);
    }
}

if (mobileMenu && navLinks) {
    mobileMenu.addEventListener("click", () => {
        setMenuOpen(!navLinks.classList.contains("active"));
    });

    navLinks.querySelectorAll("a").forEach(link => {
        link.addEventListener("click", () => setMenuOpen(false));
    });

    document.addEventListener("keydown", event => {
        if (event.key === "Escape" && navLinks.classList.contains("active")) {
            setMenuOpen(false);
            mobileMenu.focus();
        }
    });
}

window.addEventListener("scroll", () => {
    const navbar = document.querySelector(".navbar");
    if (navbar) navbar.classList.toggle("scrolled", window.scrollY > 50);
});

const contactForm = document.getElementById("contactForm");
if (contactForm) {
    contactForm.addEventListener("submit", async event => {
        event.preventDefault();
        const submitButton = contactForm.querySelector(".btn-submit");
        const status = document.getElementById("contactStatus");
        const setStatus = (text, type) => {
            if (!status) return;
            status.textContent = text;
            status.dataset.type = type || "";
        };

        if (!window.supabase || typeof supabaseClient === "undefined") {
            setStatus("The enquiry service is unavailable. Please email us.", "error");
            return;
        }

        const name = document.getElementById("name").value.trim();
        const email = document.getElementById("email").value.trim();
        const subject = document.getElementById("subject").value.trim();
        const message = document.getElementById("message").value.trim();
        if (!name || !email || !subject || !message) {
            setStatus("Complete all required fields.", "error");
            return;
        }

        const originalLabel = submitButton?.textContent || "Send Message";
        if (submitButton) {
            submitButton.disabled = true;
            submitButton.textContent = "Sending...";
        }

        try {
            const { error } = await supabaseClient
                .from("contact_messages")
                .insert({ name, email, subject, service: subject, message });
            if (error) throw error;

            contactForm.reset();
            setStatus("Your enquiry was received. We will contact you soon.", "success");
        } catch (error) {
            console.error("Unable to submit enquiry:", error);
            setStatus("Unable to send your enquiry. Please try again later.", "error");
        } finally {
            if (submitButton) {
                submitButton.disabled = false;
                submitButton.textContent = originalLabel;
            }
        }
    });
}
