
/* =====================================
   VIGHNAHARTA TECH - MAIN JAVASCRIPT
===================================== */

const db = typeof supabaseClient !== "undefined" ? supabaseClient : null;

/* =====================================
   HIDDEN ADMIN LOGIN SHORTCUT
===================================== */

const homeLogo = document.getElementById("homeLogo");
let logoClickCount = 0;
let logoClickTimer;

function resetLogoClicks() {
  logoClickCount = 0;
  window.clearTimeout(logoClickTimer);
}

if (homeLogo) {
  homeLogo.addEventListener("click", event => {
    if (!event.isTrusted || event.detail === 0) return;

    logoClickCount += 1;
    window.clearTimeout(logoClickTimer);
    logoClickTimer = window.setTimeout(resetLogoClicks, 1800);

    if (logoClickCount === 5) {
      event.preventDefault();
      resetLogoClicks();
      window.location.href = new URL("admin/login/login.html", document.baseURI).href;
    }
  });

  document.addEventListener("click", event => {
    const link = event.target.closest("a");
    if (link && link !== homeLogo) resetLogoClicks();
  });

  document.addEventListener("pointerdown", event => {
    if (!homeLogo.contains(event.target)) resetLogoClicks();
  }, { passive: true });

  window.addEventListener("wheel", resetLogoClicks, { passive: true });
  window.addEventListener("touchmove", resetLogoClicks, { passive: true });
  window.addEventListener("keydown", event => {
    if (["ArrowDown", "ArrowUp", "PageDown", "PageUp", "Home", "End", " "].includes(event.key)) {
      resetLogoClicks();
    }
  });
}

/* =====================================
   MOBILE NAVIGATION
===================================== */

const menuToggle = document.getElementById("menuToggle");
const navLinks = document.getElementById("navLinks");

if (menuToggle && navLinks) {
  menuToggle.addEventListener("click", () => {
    const isOpen = navLinks.classList.toggle("active");

    menuToggle.setAttribute("aria-expanded", String(isOpen));

    menuToggle.innerHTML = isOpen
      ? '<i class="fa-solid fa-xmark"></i>'
      : '<i class="fa-solid fa-bars"></i>';
  });

  navLinks.querySelectorAll("a").forEach(link => {
    link.addEventListener("click", () => {
      navLinks.classList.remove("active");
      menuToggle.setAttribute("aria-expanded", "false");
      menuToggle.innerHTML = '<i class="fa-solid fa-bars"></i>';
    });
  });

  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && navLinks.classList.contains("active")) {
      navLinks.classList.remove("active");
      menuToggle.setAttribute("aria-expanded", "false");
      menuToggle.innerHTML = '<i class="fa-solid fa-bars"></i>';
      menuToggle.focus();
    }
  });
}

/* =====================================
   NAVBAR SCROLL EFFECT
===================================== */

const header = document.querySelector(".header");

window.addEventListener("scroll", () => {
  if (header) {
    header.classList.toggle("scrolled", window.scrollY > 30);
  }
});

/* =====================================
   FOOTER YEAR
===================================== */

const yearElement = document.getElementById("year");

if (yearElement) {
  yearElement.textContent = new Date().getFullYear();
}

/* =====================================
   CONTACT FORM - SUPABASE
===================================== */

const contactForm = document.getElementById("contactForm");
const formStatus = document.getElementById("formStatus");

if (contactForm) {

  contactForm.addEventListener("submit", async (event) => {

    event.preventDefault();

    const submitBtn = contactForm.querySelector(".submit-btn");

    const name = document.getElementById("name").value.trim();
    const email = document.getElementById("email").value.trim();
    const phone = document.getElementById("phone").value.trim();
    const budgetInput = document.getElementById("budget").value;
    const subject = document.getElementById("subject").value.trim();
    const message = document.getElementById("message").value.trim();

    if (!db) {
      showStatus(
        "Connection is not configured. Please contact us by email.",
        "error"
      );
      return;
    }

    if (!name || !email || !subject || !message) {
      showStatus("Please complete all required fields.", "error");
      return;
    }

    const budget = budgetInput === "" ? null : Number(budgetInput);
    if (budget !== null && (!Number.isFinite(budget) || budget < 0)) {
      showStatus("Enter a valid non-negative budget.", "error");
      return;
    }

    submitBtn.disabled = true;
    submitBtn.innerHTML = 'Sending... <i class="fa-solid fa-spinner fa-spin"></i>';

    showStatus("", "");

    try {

      const { error } = await db
        .from("contact_messages")
        .insert([{
          name: name,
          email: email,
          phone: phone || null,
          service: subject,
          budget,
          subject: subject,
          message: message
        }]);

      if (error) throw error;

      showStatus(
        "Thank you! Your enquiry has been received. Our team will contact you soon.",
        "success"
      );

      contactForm.reset();

    } catch (error) {

      console.error("Supabase Error:", error);

      showStatus(
        "Unable to submit your enquiry right now. Please try again later.",
        "error"
      );

    } finally {

      submitBtn.disabled = false;
      submitBtn.innerHTML =
        'Send Enquiry <i class="fa-solid fa-arrow-right"></i>';

    }

  });

}

/* =====================================
   FORM STATUS
===================================== */

function showStatus(message, type) {

  if (!formStatus) return;

  formStatus.textContent = message;
  formStatus.className = "form-status";

  if (type) {
    formStatus.classList.add(type);
  }
}

/* =====================================
   PUBLIC DEMO CATALOGUE
===================================== */

const demoGrid = document.getElementById("demoGrid");
const demoStatus = document.getElementById("demoStatus");
const refreshDemoButton = document.getElementById("refreshDemoProjects");
const demoImageUrls = new Set();
const websitePreviewDialog = document.getElementById("websitePreviewDialog");
const websitePreviewTitle = document.getElementById("websitePreviewTitle");
const websitePreviewFrame = document.getElementById("websitePreviewFrame");
const openWebsiteInNewTab = document.getElementById("openWebsiteInNewTab");
const closeWebsitePreview = document.getElementById("closeWebsitePreview");
const closeWebsitePreviewFooter = document.getElementById("closeWebsitePreviewFooter");

function safeDemoUrl(value) {
  try {
    const url = new URL(value);
    return ["https:", "http:"].includes(url.protocol) &&
      !url.username && !url.password
      ? url.href
      : null;
  } catch {
    return null;
  }
}

function clearDemoCatalogue() {
  demoImageUrls.forEach(url => URL.revokeObjectURL(url));
  demoImageUrls.clear();
  demoGrid.replaceChildren();
}

async function loadDemoImage(image) {
  const imagePath = image.dataset.storagePath;
  const imageFrame = image.parentElement;

  try {
    const { data, error } = await db.storage
      .from("project-images")
      .download(imagePath);
    if (error) throw error;

    const imageUrl = URL.createObjectURL(data);
    demoImageUrls.add(imageUrl);
    imageFrame.replaceChildren(image);
    image.hidden = false;
    image.src = imageUrl;
  } catch (error) {
    console.error("Unable to load a published project image:", error);
    imageFrame.replaceChildren();
    imageFrame.classList.add("demo-image-unavailable");
    imageFrame.textContent = "Preview image unavailable";
  }
}

const demoImageObserver = typeof window.IntersectionObserver === "function"
  ? new window.IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      demoImageObserver.unobserve(entry.target);
      loadDemoImage(entry.target);
    });
  }, { rootMargin: "150px" })
  : null;

function createDemoCard(project) {
  const card = document.createElement("article");
  card.className = "demo-card";

  const imageFrame = document.createElement("div");
  imageFrame.className = "demo-image-frame";

  const image = document.createElement("img");
  image.alt = `${project.title || "Project"} website preview`;
  image.loading = "lazy";
  if (project.image_path) {
    image.hidden = true;
    image.dataset.storagePath = project.image_path;
    imageFrame.textContent = "Loading preview...";
    imageFrame.append(image);
    if (demoImageObserver) {
      demoImageObserver.observe(image);
    } else {
      loadDemoImage(image);
    }
  } else {
    const imageUrl = safeDemoUrl(project.image_url);
    if (imageUrl) {
      image.src = imageUrl;
      imageFrame.append(image);
    } else {
      imageFrame.classList.add("demo-image-unavailable");
      imageFrame.textContent = "Preview image unavailable";
    }
  }

  const content = document.createElement("div");
  content.className = "demo-content";

  const category = document.createElement("p");
  category.className = "demo-category";
  category.textContent = project.category || "Uncategorized";

  const title = document.createElement("h3");
  title.textContent = project.title || "Untitled project";

  const description = document.createElement("p");
  description.className = "demo-description";
  description.textContent = project.description || "Explore this project preview.";

  content.append(category, title);

  const createdAt = new Date(project.created_at);
  if (project.created_at && Number.isFinite(createdAt.getTime())) {
    const date = document.createElement("time");
    date.className = "demo-date";
    date.dateTime = createdAt.toISOString();
    date.textContent = new Intl.DateTimeFormat(undefined, {
      year: "numeric",
      month: "short",
      day: "numeric"
    }).format(createdAt);
    content.append(date);
  }

  content.append(description);

  const demoUrl = safeDemoUrl(project.demo_url);
  if (demoUrl) {
    const actions = document.createElement("div");
    actions.className = "demo-actions";

    const viewButton = document.createElement("button");
    viewButton.className = "demo-link demo-view-website";
    viewButton.type = "button";
    viewButton.dataset.websiteUrl = demoUrl;
    viewButton.dataset.projectTitle = project.title || "Website preview";
    viewButton.textContent = "View Website";
    actions.append(viewButton);

    const link = document.createElement("a");
    link.className = "demo-link demo-live-link";
    link.href = demoUrl;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = "Live Demo";

    const icon = document.createElement("i");
    icon.className = "fa-solid fa-arrow-up-right-from-square";
    icon.setAttribute("aria-hidden", "true");
    link.append(" ", icon);
    actions.append(link);
    content.append(actions);
  }

  card.append(imageFrame, content);
  return card;
}

if (demoGrid && websitePreviewDialog) {
  demoGrid.addEventListener("click", event => {
    if (!(event.target instanceof Element)) return;
    const button = event.target.closest("button[data-website-url]");
    if (!button) return;

    const websiteUrl = safeDemoUrl(button.dataset.websiteUrl);
    if (!websiteUrl) return;

    websitePreviewTitle.textContent = button.dataset.projectTitle || "Website preview";
    openWebsiteInNewTab.href = websiteUrl;
    websitePreviewFrame.src = websiteUrl;
    websitePreviewDialog.showModal();
  });

  const closePreview = () => websitePreviewDialog.close();
  closeWebsitePreview.addEventListener("click", closePreview);
  closeWebsitePreviewFooter.addEventListener("click", closePreview);
  websitePreviewDialog.addEventListener("close", () => {
    websitePreviewFrame.src = "about:blank";
    openWebsiteInNewTab.removeAttribute("href");
  });
  websitePreviewDialog.addEventListener("click", event => {
    if (event.target === websitePreviewDialog) closePreview();
  });
}

async function loadDemoCatalogue() {
  if (!demoGrid || !demoStatus) return;

  const isRefreshing = demoGrid.childElementCount > 0;
  demoStatus.textContent = isRefreshing
    ? "Refreshing published projects..."
    : "Loading published projects...";
  if (refreshDemoButton) refreshDemoButton.disabled = true;

  try {
    if (!db) throw new Error("Supabase client is not available.");

    const { data, error } = await db
      .from("projects")
      .select("id,title,category,description,image_url,demo_url,is_published,created_at")
      .eq("is_published", true)
      .order("created_at", { ascending: false })
      .limit(24);
    if (error) throw error;

    const projects = (data || []).filter(project => project.is_published === true);
    const projectsWithoutImageUrls = projects
      .filter(project => !safeDemoUrl(project.image_url))
      .map(project => project.id);

    if (projectsWithoutImageUrls.length > 0) {
      const { data: imagePaths, error: imagePathError } = await db
        .from("projects")
        .select("id,image_path")
        .in("id", projectsWithoutImageUrls);

      if (imagePathError && imagePathError.code !== "42703") {
        throw imagePathError;
      }

      if (!imagePathError) {
        const imagePathsById = new Map(
          (imagePaths || []).map(project => [project.id, project.image_path])
        );
        projects.forEach(project => {
          project.image_path = imagePathsById.get(project.id) || null;
        });
      }
    }

    clearDemoCatalogue();
    if (projects.length === 0) {
      demoStatus.textContent = "No published demos are available yet.";
      return;
    }

    const cards = projects.map(createDemoCard);
    demoGrid.append(...cards);
    demoStatus.textContent = "";
  } catch (error) {
    console.error("Unable to load published projects:", error);
    demoStatus.textContent =
      "The demo catalogue is temporarily unavailable. Please try again later.";
  } finally {
    if (refreshDemoButton) refreshDemoButton.disabled = false;
  }
}

if (refreshDemoButton) {
  refreshDemoButton.addEventListener("click", loadDemoCatalogue);
}

loadDemoCatalogue();
