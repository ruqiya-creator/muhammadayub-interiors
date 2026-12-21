document.addEventListener("DOMContentLoaded", async () => {
  const supabaseClient = window.supabaseClient;
  const projectGrid = document.getElementById("projectGrid");

  if (!supabaseClient || !projectGrid) {
    console.error("Supabase yoki projectGrid topilmadi!");
    return;
  }

  projectGrid.innerHTML = "<p>Loyihalar yuklanmoqda...</p>";

  // Faqat kerakli ustunlar olinadi (tezroq)
  const { data: projects, error } = await supabaseClient
    .from("projects")
    .select(
      "id,title,category,description,cover_image,cover_thumb,gallery,pdf_url,max_file_url,created_at"
    )
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Loyihalarni yuklashda xato:", error);
    projectGrid.innerHTML = "<p>Loyihalarni yuklashda xatolik yuz berdi.</p>";
    return;
  }

  if (!projects || projects.length === 0) {
    projectGrid.innerHTML = "<p>Hozircha loyihalar mavjud emas.</p>";
    return;
  }

  projectGrid.innerHTML = "";

  function openModal(project) {
    const urls = [
      project.cover_image,
      ...(Array.isArray(project.gallery) ? project.gallery : [])
    ].filter(Boolean);

    const modal = document.createElement("div");
    modal.className = "project-modal";

    const content = document.createElement("div");
    content.className = "project-modal-content";

    const closeModal = () => {
      modal.remove();
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
    const onKey = e => {
      if (e.key === "Escape") closeModal();
    };

    const close = document.createElement("button");
    close.textContent = "×";
    close.className = "modal-close";
    close.onclick = closeModal;

    const heading = document.createElement("h2");
    heading.textContent = project.title || "";

    const description = document.createElement("p");
    description.textContent = project.description || "";

    content.append(close, heading, description);

    // Birinchi rasm darhol, qolganlari ekranga yaqinlashganda yuklanadi
    urls.forEach((url, i) => {
      const img = document.createElement("img");
      img.src = url;
      img.alt = project.title || "Loyiha";
      img.decoding = "async";
      if (i > 0) img.loading = "lazy";
      img.style.width = "100%";
      img.style.marginBottom = "12px";
      content.append(img);
    });

    [
      ["PDF faylni ko‘rish", project.pdf_url],
      ["3ds Max faylini yuklab olish", project.max_file_url]
    ].forEach(([label, url]) => {
      if (!url) return;
      const link = document.createElement("a");
      link.href = url;
      link.textContent = label;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.style.display = "block";
      link.style.marginTop = "10px";
      content.append(link);
    });

    modal.addEventListener("click", e => {
      if (e.target === modal) closeModal();
    });

    modal.append(content);
    document.body.append(modal);
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", onKey);
  }

  projects.forEach((project, index) => {
    const card = document.createElement("div");
    card.className = "project-card";

    const image = document.createElement("img");
    image.className = "project-image";
    // Kichik nusxa bo'lsa o'shani, bo'lmasa (eski loyihalar) asl rasmni ishlatamiz
    image.src = project.cover_thumb || project.cover_image;
    image.alt = project.title || "Loyiha rasmi";
    image.decoding = "async";
    // Birinchi 2 ta rasm darhol, qolganlari scroll qilinganda
    if (index > 1) image.loading = "lazy";

    const info = document.createElement("div");
    info.className = "project-info";

    const category = document.createElement("p");
    category.textContent = project.category || "Interior Design";

    const title = document.createElement("h3");
    title.textContent = project.title || "Nomsiz loyiha";

    info.append(category, title);
    card.append(image, info);

    card.addEventListener("click", () => openModal(project));

    projectGrid.append(card);
  });
});
