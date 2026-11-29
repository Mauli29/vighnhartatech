const PROJECT_BUCKET = "project-images";
const ALLOWED_IMAGE_TYPES = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp"
};
let projects = [];
let editingProjectId = null;
let existingImagePath = null;

const projectForm = document.getElementById("projectForm");
const projectImageInput = document.getElementById("projectImage");
const projectSubmit = document.getElementById("projectSubmit");
const projectMessage = document.getElementById("projectMessage");
const projectList = document.getElementById("projectList");
const cancelProjectEdit = document.getElementById("cancelProjectEdit");

function showProjectMessage(text, type) {
    projectMessage.textContent = text;
    projectMessage.dataset.type = type || "";
}

function safeHttpUrl(value) {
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

function createActionButton(label, action, projectId, extra = {}) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = label;
    button.dataset.action = action;
    button.dataset.id = projectId;
    Object.entries(extra).forEach(([key, value]) => {
        button.dataset[key] = value;
    });
    if (action === "delete") button.className = "delete";
    return button;
}

async function renderProjects() {
    projectList.replaceChildren();
    let imageErrors = 0;
    if (!projects.length) {
        const empty = document.createElement("p");
        empty.textContent = "No projects uploaded yet.";
        projectList.append(empty);
        return true;
    }

    await Promise.all(projects.map(async project => {
        const card = document.createElement("article");
        card.className = "project-item";

        try {
            let imageUrl = safeHttpUrl(project.image_url);
            if (project.image_path) {
                const { data, error } = await supabaseClient.storage
                    .from(PROJECT_BUCKET)
                    .createSignedUrl(project.image_path, 3600);
                if (error) throw error;
                imageUrl = data.signedUrl;
            }
            if (!imageUrl) throw new Error("No valid project preview image.");
            const image = document.createElement("img");
            image.src = imageUrl;
            image.alt = project.title;
            image.loading = "lazy";
            card.append(image);
        } catch (error) {
            console.error("Unable to load project image:", error);
            imageErrors += 1;
        }

        const info = document.createElement("div");
        info.className = "project-info";
        const title = document.createElement("h4");
        title.textContent = project.title;
        const category = document.createElement("p");
        category.textContent = project.category;
        const description = document.createElement("p");
        description.textContent = project.description || "";
        const visibility = document.createElement("p");
        visibility.textContent = project.is_published ? "Published" : "Unpublished";

        const actions = document.createElement("div");
        actions.className = "project-actions";
        const demoUrl = safeHttpUrl(project.demo_url);
        if (demoUrl) {
            const demo = document.createElement("a");
            demo.href = demoUrl;
            demo.target = "_blank";
            demo.rel = "noopener noreferrer";
            demo.textContent = "Live Demo";
            actions.append(demo);
        }
        actions.append(
            createActionButton("Edit", "edit", project.id),
            createActionButton(
                project.is_published ? "Unpublish" : "Publish",
                "publish",
                project.id,
                { published: String(!project.is_published) }
            ),
            createActionButton("Delete", "delete", project.id)
        );

        info.append(title, category, description, visibility, actions);
        card.append(info);
        projectList.append(card);
    }));
    if (imageErrors) {
        showProjectMessage(
            `${imageErrors} project image(s) could not be loaded.`,
            "error"
        );
    }
    return imageErrors === 0;
}

async function loadProjects(preserveMessage = false) {
    const admin = await requireAdmin();
    if (!admin) return;
    loadAdminLayout("projects");
    if (!preserveMessage) showProjectMessage("", "");

    const { data, error } = await supabaseClient
        .from("projects")
        .select("id,title,category,description,image_path,image_url,demo_url,is_published,created_at")
        .order("created_at", { ascending: false });

    if (error) {
        console.error("Unable to load projects:", error);
        showProjectMessage("Unable to load projects: " + error.message, "error");
        return;
    }
    projects = data || [];
    return await renderProjects();
}

async function readImageHeader(file) {
    const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
    if (file.type === "image/png") {
        return bytes.length >= 8 &&
            bytes[0] === 0x89 && bytes[1] === 0x50 &&
            bytes[2] === 0x4e && bytes[3] === 0x47;
    }
    if (file.type === "image/jpeg") {
        return bytes.length >= 3 &&
            bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
    }
    if (file.type === "image/webp") {
        return bytes.length >= 12 &&
            String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" &&
            String.fromCharCode(...bytes.slice(8, 12)) === "WEBP";
    }
    return false;
}

function resetProjectForm() {
    projectForm.reset();
    editingProjectId = null;
    existingImagePath = null;
    projectImageInput.required = true;
    projectSubmit.textContent = "Save Project";
    cancelProjectEdit.hidden = true;
}

projectForm.addEventListener("submit", async event => {
    event.preventDefault();
    if (!window.currentAdmin) return;

    const file = projectImageInput.files[0];
    if (file) {
        if (!Object.prototype.hasOwnProperty.call(ALLOWED_IMAGE_TYPES, file.type) ||
            file.size > 5 * 1024 * 1024 ||
            !(await readImageHeader(file))) {
            showProjectMessage(
                "Choose a valid JPEG, PNG or WebP image smaller than 5 MB.",
                "error"
            );
            return;
        }
    } else if (!editingProjectId) {
        showProjectMessage("Please upload a project image.", "error");
        return;
    }

    const title = document.getElementById("projectTitle").value.trim();
    const category = document.getElementById("projectCategory").value;
    const description = document.getElementById("projectDescription").value.trim();
    const demoUrl = safeHttpUrl(document.getElementById("demoURL").value.trim());
    if (!title || !category || !demoUrl) {
        showProjectMessage("Enter a title, category and valid HTTP(S) website URL.", "error");
        return;
    }

    const previousImagePath = existingImagePath;
    let uploadedImagePath = null;
    projectSubmit.disabled = true;
    showProjectMessage("Saving project...", "");

    try {
        let imagePath = existingImagePath;
        if (file) {
            const extension = ALLOWED_IMAGE_TYPES[file.type];
            imagePath = `${window.currentAdmin.user_id}/${crypto.randomUUID()}.${extension}`;
            const { error: uploadError } = await supabaseClient.storage
                .from(PROJECT_BUCKET)
                .upload(imagePath, file, {
                    upsert: false,
                    contentType: file.type
                });
            if (uploadError) throw uploadError;
            uploadedImagePath = imagePath;
        }

        const project = {
            title,
            category,
            description,
            image_path: imagePath,
            demo_url: demoUrl,
            is_published: document.getElementById("publishProject").checked
        };
        const result = editingProjectId
            ? await supabaseClient.from("projects")
                .update(project).eq("id", editingProjectId)
            : await supabaseClient.from("projects").insert(project);
        if (result.error) throw result.error;

        editingProjectId = null;
        existingImagePath = null;
        resetProjectForm();

        let cleanupWarning = "";
        if (uploadedImagePath && previousImagePath) {
            const { error: cleanupError } = await supabaseClient.storage
                .from(PROJECT_BUCKET).remove([previousImagePath]);
            if (cleanupError) {
                console.error("Project saved but old image cleanup failed:", cleanupError);
                cleanupWarning = cleanupError.message;
            }
        }
        const loaded = await loadProjects(true);
        if (loaded) {
            showProjectMessage(
                cleanupWarning
                    ? "Project saved, but old image cleanup failed: " + cleanupWarning
                    : "Project saved successfully.",
                cleanupWarning ? "error" : "success"
            );
        }
    } catch (error) {
        console.error("Unable to save project:", error);
        if (uploadedImagePath) {
            const { error: cleanupError } = await supabaseClient.storage
                .from(PROJECT_BUCKET).remove([uploadedImagePath]);
            if (cleanupError) {
                console.error("Unable to remove unused uploaded image:", cleanupError);
                showProjectMessage(
                    "Unable to save project, and the unused image could not be removed: " +
                        error.message + " " + cleanupError.message,
                    "error"
                );
                return;
            }
        }
        showProjectMessage("Unable to save project: " + error.message, "error");
    } finally {
        projectSubmit.disabled = false;
    }
});

projectList.addEventListener("click", async event => {
    const button = event.target.closest("button[data-action]");
    if (!button) return;
    const project = projects.find(item => String(item.id) === button.dataset.id);
    if (!project) return;

    button.disabled = true;
    try {
        if (button.dataset.action === "edit") {
            editingProjectId = project.id;
            existingImagePath = project.image_path;
            document.getElementById("projectTitle").value = project.title;
            document.getElementById("projectCategory").value = project.category;
            document.getElementById("projectDescription").value =
                project.description || "";
            document.getElementById("demoURL").value = project.demo_url;
            document.getElementById("publishProject").checked =
                project.is_published;
            projectImageInput.required =
                !project.image_path && !safeHttpUrl(project.image_url);
            projectSubmit.textContent = "Update Project";
            cancelProjectEdit.hidden = false;
            showProjectMessage("Editing " + project.title, "");
            window.scrollTo({ top: 0, behavior: "smooth" });
            return;
        }

        if (button.dataset.action === "publish") {
            const { error } = await supabaseClient.from("projects")
                .update({ is_published: button.dataset.published === "true" })
                .eq("id", project.id);
            if (error) throw error;
            const loaded = await loadProjects(true);
            if (loaded) {
                showProjectMessage("Project visibility updated.", "success");
            }
            return;
        } else if (button.dataset.action === "delete") {
            if (!window.confirm(`Delete "${project.title}"? This cannot be undone.`)) {
                return;
            }

            const { error } = await supabaseClient.from("projects")
                .delete().eq("id", project.id);
            if (error) throw error;

            let storageError = null;
            if (project.image_path) {
                const { error } = await supabaseClient.storage
                    .from(PROJECT_BUCKET).remove([project.image_path]);
                storageError = error;
            }
            if (storageError) {
                console.error("Project deleted but image cleanup failed:", storageError);
            }
            const loaded = await loadProjects(true);
            if (loaded) {
                showProjectMessage(
                    storageError
                        ? "Project deleted, but image cleanup failed: " + storageError.message
                        : "Project deleted.",
                    storageError ? "error" : "success"
                );
            }
            return;
        }
    } catch (error) {
        console.error("Unable to update project:", error);
        showProjectMessage("Unable to update project: " + error.message, "error");
    } finally {
        button.disabled = false;
    }
});

loadProjects();

cancelProjectEdit.addEventListener("click", () => {
    resetProjectForm();
    showProjectMessage("", "");
});
