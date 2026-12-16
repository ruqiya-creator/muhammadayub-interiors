
document.addEventListener("DOMContentLoaded", async () => {
  const supabaseClient = window.supabaseClient;
  const projectGrid = document.getElementById("projectGrid");

  if (!supabaseClient || !projectGrid) {
    console.error("Supabase yoki projectGrid topilmadi!");
    return;
  }

  projectGrid.innerHTML = "<p>Loyihalar yuklanmoqda...</p>";

  const { data: projects, error } = await supabaseClient
    .from("projects")
    .select("*")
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

  projects.forEach((project) => {
    const card = document.createElement("div");
    card.className = "project-card";

    const image = document.createElement("img");
    image.className = "project-image";
    image.src = project.cover_image;
    image.alt = project.title || "Loyiha rasmi";

    const info = document.createElement("div");
    info.className = "project-info";

    const category = document.createElement("p");
    category.textContent = project.category || "Interior Design";

    const title = document.createElement("h3");
    title.textContent = project.title || "Nomsiz loyiha";

    info.append(category, title);
    card.append(image, info);

    card.addEventListener("click", () => {
      const urls = [
        project.cover_image,
        ...(Array.isArray(project.gallery) ? project.gallery : [])
      ].filter(Boolean);

      const modal = document.createElement("div");
      modal.className = "project-modal";

      const content = document.createElement("div");
      content.className = "project-modal-content";

      const close = document.createElement("button");
      close.textContent = "×";
      close.className = "modal-close";
      close.onclick = () => modal.remove();

      content.append(close);

      const heading = document.createElement("h2");
      heading.textContent = project.title || "";

      const description = document.createElement("p");
      description.textContent = project.description || "";

      content.append(heading, description);

      urls.forEach((url) => {
        const img = document.createElement("img");
        img.src = url;
        img.alt = project.title || "Loyiha";
        img.style.width = "100%";
        img.style.marginBottom = "12px";
        content.append(img);
      });

      if (project.pdf_url) {
        const link = document.createElement("a");
        link.href = project.pdf_url;
        link.textContent = "PDF faylni ko‘rish";
        link.target = "_blank";
        content.append(link);
      }

      modal.append(content);
      document.body.append(modal);
    });

    projectGrid.append(card);
  });
});
