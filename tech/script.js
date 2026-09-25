// =========================================
// 1. Mobile Menu Toggle Function
// =========================================
const mobileMenu = document.getElementById('mobile-menu');
const navLinks = document.querySelector('.nav-links');
const menuIcon = mobileMenu ? mobileMenu.querySelector('i') : null;

if (mobileMenu && navLinks && menuIcon) {
    mobileMenu.addEventListener('click', () => {
        navLinks.classList.toggle('active');

        if (navLinks.classList.contains('active')) {
            menuIcon.classList.remove('fa-bars');
            menuIcon.classList.add('fa-xmark');
        } else {
            menuIcon.classList.remove('fa-xmark');
            menuIcon.classList.add('fa-bars');
        }
    });

    const navItems = document.querySelectorAll('.nav-links li a');
    navItems.forEach((item) => {
        item.addEventListener('click', () => {
            navLinks.classList.remove('active');
            menuIcon.classList.remove('fa-xmark');
            menuIcon.classList.add('fa-bars');
        });
    });
}

// =========================================
// 2. Navbar background color change on scroll
// =========================================
window.addEventListener('scroll', function () {
    const navbar = document.querySelector('.navbar');
    if (!navbar) return;

    if (window.scrollY > 50) {
        navbar.style.boxShadow = '0 2px 15px rgba(0,0,0,0.2)';
    } else {
        navbar.style.boxShadow = '0 2px 10px rgba(0,0,0,0.1)';
    }
});

// =========================================
// 3. Admin SMS record panel
// =========================================
const ADMIN_RECORDS_KEY = 'vighnaharta_sms_records';

function getAdminRecords() {
    try {
        const stored = localStorage.getItem(ADMIN_RECORDS_KEY);
        return stored ? JSON.parse(stored) : null;
    } catch (error) {
        console.error('Could not read admin records:', error);
        return null;
    }
}

function saveAdminRecords(records) {
    try {
        localStorage.setItem(ADMIN_RECORDS_KEY, JSON.stringify(records));
    } catch (error) {
        console.error('Could not save admin records:', error);
    }
}

function seedSampleSmsRecords() {
    const existing = getAdminRecords();
    if (existing && existing.length) return existing;

    const sampleMessages = [
        'Welcome to Vighnaharta Tech. Your project consultation has been scheduled.',
        'Your website design draft is ready for review. Please confirm by tomorrow.',
        'We have received your inquiry and our team will contact you within 24 hours.',
        'Your custom app requirements have been noted. We will share the proposal today.',
        'We are excited to begin your digital transformation journey with Vighnaharta Tech.',
        'Your cybersecurity review request has been accepted. Our team is preparing a plan.',
        'Thank you for choosing us. A project manager will connect with you shortly.',
        'Your UI/UX concept is ready. Please review the latest mockup for approval.',
        'We have successfully received your business details. The onboarding process has started.',
        'Your website maintenance request has been queued for the next support cycle.'
    ];

    const records = sampleMessages.map((message, index) => ({
        id: `sms-${index + 1}`,
        recipient: `+91 98${String(1000000 + index * 123).slice(0, 7)}`,
        content: message,
        status: 'Sent',
        sentAt: new Date(Date.now() - index * 3600000).toISOString(),
        type: 'SMS'
    }));

    saveAdminRecords(records);
    return records;
}

function renderSmsRecords() {
    const container = document.getElementById('sms-records');
    if (!container) return;

    const records = getAdminRecords() || seedSampleSmsRecords();

    if (!records.length) {
        container.innerHTML = '<p class="empty-state">No SMS records available.</p>';
        return;
    }

    container.innerHTML = records.map((record) => `
        <div class="sms-record">
            <div class="sms-row">
                <span class="sms-label">To</span>
                <span class="sms-value">${record.recipient}</span>
            </div>
            <div class="sms-row">
                <span class="sms-label">Status</span>
                <span class="sms-status">${record.status}</span>
            </div>
            <div class="sms-message">${record.content}</div>
            <div class="sms-row sms-meta">
                <span>${record.type || 'SMS'}</span>
                <span>${new Date(record.sentAt).toLocaleString()}</span>
            </div>
        </div>
    `).join('');
}

function addSmsRecord(record) {
    const current = getAdminRecords() || [];
    const updated = [record, ...current].slice(0, 10);
    saveAdminRecords(updated);
    renderSmsRecords();
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', renderSmsRecords);
} else {
    renderSmsRecords();
}

// =========================================
// 4. Contact Form Submission Handle
// =========================================
const contactForm = document.getElementById('contactForm');

if (contactForm) {
    contactForm.addEventListener('submit', async function (e) {
        e.preventDefault();

        const submitBtn = document.querySelector('.btn-submit');
        const originalText = submitBtn ? submitBtn.innerHTML : 'Send Message';

        if (submitBtn) {
            submitBtn.innerHTML = 'Sending...';
            submitBtn.disabled = true;
        }

        const name = document.getElementById('name').value.trim();
        const email = document.getElementById('email').value.trim();
        const subject = document.getElementById('subject').value.trim();
        const message = document.getElementById('message').value.trim();

        const supabaseUrl = 'https://bykqqyjyvnlxxacqnbnp.supabase.co';
        const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJ5a3FxeWp5dm5seHhhY3FuYm5wIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTAzMjgxOTcsImV4cCI6MjEwNTkwNDE5N30.zYif_jrbxdlNrsf5GrFvdctGonGOTiSLaUl-oks2yGU';
        const hasSupabaseConfig =
            window.supabase &&
            supabaseUrl !== 'TUZI_SUPABASE_URL_YETHE_TAK' &&
            supabaseKey !== 'TUZI_SUPABASE_ANON_KEY_YETHE_TAK';

        try {
            if (hasSupabaseConfig) {
                const supabase = window.supabase.createClient(supabaseUrl, supabaseKey);
                const { error } = await supabase
                    .from('contact_messages')
                    .insert([{ name, email, subject, message }]);

                if (error) throw error;
            }

            addSmsRecord({
                id: `sms-${Date.now()}`,
                recipient: email || '+91 0000000000',
                content: message || `Hello ${name || 'customer'}, we have received your message regarding ${subject || 'our services'}.`,
                status: 'Sent',
                sentAt: new Date().toISOString(),
                type: 'Contact'
            });

            alert(`Thank you, ${name || 'friend'}! Your message has been sent to Vighnaharta Tech successfully. We will contact you soon.`);
            this.reset();
        } catch (error) {
            console.error('Error saving message:', error);
            alert('Server error! Message could not be sent. Please try again later.');
        } finally {
            if (submitBtn) {
                submitBtn.innerHTML = originalText;
                submitBtn.disabled = false;
            }
        }
    });
}