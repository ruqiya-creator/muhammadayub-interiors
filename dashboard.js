
const supabaseClient = window.supabaseClient;

const form = document.getElementById("projectForm");
const statusText = document.getElementById("status");
const projectsList = document.getElementById("projectsList");
const logoutBtn = document.getElementById("logoutBtn");

const bucket = "portfolio-files";

// Admin huquqini tekshirish
async function checkAdmin() {
  const { data: authData, error: authError } =
    await supabase.auth.getUser();

  if (authError || !authData.user) {
    window.location.href = "admin.html";
    return false;
  }

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("role")
    .eq("user_id", authData.user.id)
    .single();

  if (error || profile.role !== "admin") {
    await supabase.auth.signOut();
    window.location.href = "admin.html";
    return false;
  }

  return true;
}

// Faylni Supabase Storage'ga yuklash
async function uploadFile(file) {
  if (!file) return null;

  if (file.size > 50 * 1024 * 1024) {
    throw new Error("Fayl hajmi 50 MB dan oshmasligi kerak.");
  }

  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
  const path = `${Date.now()}-${Math.random().toString(36).slice(2)}-${safeName}`;

  const { error } = await supabase.storage
    .from(bucket)
    .upload(path, file);

  if (error) throw error;

  const { data } = supabase.storage
    .from(bucket)
    .getPublicUrl(path);

  return data.publicUrl;
}

// Loyihalarni yuklash
async function loadProjects() {
  projectsList.textContent = "Loyihalar yuklanmoqda...";

  const { data, error } = await supabase
    .from("projects")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    projectsList.textContent = "Loyihalarni yuklashda xatolik yuz berdi.";
    return;
  }

  projectsList.innerHTML = "";

  if (!data.length) {
    projectsList.textContent = "Hozircha loyihalar mavjud emas.";
    return;
  }

  data.forEach(project => {
    const card = document.createElement("div");
    card.className = "project-card";

    const title = document.createElement("h4");
    title.textContent = project.title;

    const category = document.createElement("p");
    category.textContent = project.category || "";

    const description = document.createElement("p");
    description.textContent = project.description || "";

    card.append(title, category, description);

    if (project.cover_image) {
      const img = document.createElement("img");
      img.src = project.cover_image;
      img.alt = project.title;
      card.prepend(img);
    }

    [
      ["PDF faylni ochish", project.pdf_url],
      ["DWG faylni yuklab olish", project.dwg_url]
    ].forEach(([label, url]) => {
      if (!url) return;

      const link = document.createElement("a");
      link.href = url;
      link.textContent = label;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.style.display = "block";
      link.style.marginTop = "10px";
      card.append(link);
    });

    const deleteBtn = document.createElement("button");
    deleteBtn.type = "button";
    deleteBtn.textContent = "O‘chirish";
    deleteBtn.addEventListener("click", () => deleteProject(project));

    card.append(deleteBtn);
    projectsList.append(card);
  });
}

// Loyihani va unga tegishli fayllarni o'chirish
async function deleteProject(project) {
  if (!confirm(`"${project.title}" loyihasini o‘chirmoqchimisiz?`)) {
    return;
  }

  const paths = [
    project.cover_image,
    project.pdf_url,
    project.dwg_url
  ]
    .filter(Boolean)
    .map(url => {
      const marker = "/object/public/portfolio-files/";
      const index = url.indexOf(marker);

      return index >= 0
        ? decodeURIComponent(url.slice(index + marker.length))
        : null;
    })
    .filter(Boolean);

  const { error } = await supabase
    .from("projects")
    .delete()
    .eq("id", project.id);

  if (error) {
    alert("Loyihani o‘chirishda xatolik: " + error.message);
    return;
  }

  if (paths.length) {
    const { error: storageError } = await supabase.storage
      .from(bucket)
      .remove(paths);

    if (storageError) {
      console.error("Fayllarni o‘chirishda xatolik:", storageError);
    }
  }

  await loadProjects();
}

// Yangi loyiha saqlash
form.addEventListener("submit", async event => {
  event.preventDefault();

  const title = document.getElementById("title").value.trim();
  const category = document.getElementById("category").value.trim();
  const description = document.getElementById("description").value.trim();

  const coverFile = document.getElementById("cover").files[0];
  const pdfFile = document.getElementById("pdf").files[0];
  const dwgFile = document.getElementById("dwg").files[0];

  if (!coverFile) {
    statusText.textContent = "Muqova rasmini tanlang.";
    return;
  }

  try {
    statusText.textContent = "Fayllar yuklanmoqda...";

    const coverUrl = await uploadFile(coverFile);
    const pdfUrl = await uploadFile(pdfFile);
    const dwgUrl = await uploadFile(dwgFile);

    statusText.textContent = "Loyiha saqlanmoqda...";

    const { error } = await supabase
      .from("projects")
      .insert([{
        title,
        category,
        description,
        cover_image: coverUrl,
        pdf_url: pdfUrl,
        dwg_url: dwgUrl
      }]);

    if (error) throw error;

    form.reset();
    statusText.textContent = "Loyiha muvaffaqiyatli saqlandi!";

    await loadProjects();

  } catch (error) {
    statusText.textContent = "Xatolik: " + error.message;
  }
});

// Admin paneldan chiqish
logoutBtn.addEventListener("click", async () => {
  await supabase.auth.signOut();
  window.location.href = "admin.html";
});

// Sahifani ishga tushirish
(async function init() {
  const isAdmin = await checkAdmin();

  if (isAdmin) {
    await loadProjects();
  }
})();
