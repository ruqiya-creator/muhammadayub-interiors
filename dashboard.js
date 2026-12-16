
const supabaseClient = window.supabaseClient;

const form = document.getElementById("projectForm");
const statusText = document.getElementById("status");
const projectsList = document.getElementById("projectsList");
const logoutBtn = document.getElementById("logoutBtn");

const bucket = "portfolio-files";

// Supabase ulanishini tekshirish
if (!supabaseClient) {
  throw new Error("Supabase ulanmagan. config.js faylini tekshiring.");
}

// Admin huquqini tekshirish
async function checkAdmin() {
  const { data: authData, error: authError } =
    await supabaseClient.auth.getUser();

  if (authError || !authData.user) {
    window.location.href = "admin.html";
    return false;
  }

  const { data: profile, error } = await supabaseClient
    .from("profiles")
    .select("role")
    .eq("user_id", authData.user.id)
    .single();

  if (error || !profile || profile.role !== "admin") {
    await supabaseClient.auth.signOut();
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

  const path = `${Date.now()}-${Math.random()
    .toString(36)
    .slice(2)}-${safeName}`;

  const { error } = await supabaseClient.storage
    .from(bucket)
    .upload(path, file);

  if (error) throw error;

  const { data } = supabaseClient.storage
    .from(bucket)
    .getPublicUrl(path);

  return data.publicUrl;
}

// Loyihalarni yuklash
async function loadProjects() {
  projectsList.textContent = "Loyihalar yuklanmoqda...";

  const { data, error } = await supabaseClient
    .from("projects")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    projectsList.textContent =
      "Xatolik: " + error.message;
    return;
  }

  projectsList.innerHTML = "";

  if (!data || data.length === 0) {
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
      img.style.maxWidth = "250px";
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

    deleteBtn.addEventListener("click", () => {
      deleteProject(project);
    });

    card.append(deleteBtn);
    projectsList.append(card);
  });
}

// Loyihaga tegishli fayl yo'lini olish
function getStoragePath(url) {
  if (!url) return null;

  const marker = "/object/public/portfolio-files/";
  const index = url.indexOf(marker);

  if (index === -1) return null;

  return decodeURIComponent(
    url.slice(index + marker.length)
  );
}

// Loyihani o'chirish
async function deleteProject(project) {
  if (!confirm(`"${project.title}" loyihasini o‘chirmoqchimisiz?`)) {
    return;
  }

  const { error } = await supabaseClient
    .from("projects")
    .delete()
    .eq("id", project.id);

  if (error) {
    alert("Loyihani o‘chirishda xatolik: " + error.message);
    return;
  }

  const paths = [
    getStoragePath(project.cover_image),
    getStoragePath(project.pdf_url),
    getStoragePath(project.dwg_url)
  ].filter(Boolean);

  if (paths.length) {
    const { error: storageError } = await supabaseClient.storage
      .from(bucket)
      .remove(paths);

    if (storageError) {
      console.error("Fayllarni o‘chirishda xatolik:", storageError);
    }
  }

  alert("Loyiha o‘chirildi!");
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

  if (!title) {
    statusText.textContent = "Loyiha nomini kiriting.";
    return;
  }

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

    const { error } = await supabaseClient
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

    statusText.textContent =
      "Loyiha muvaffaqiyatli saqlandi!";

    await loadProjects();

  } catch (error) {
    console.error(error);
    statusText.textContent =
      "Xatolik: " + error.message;
  }
});

// Admin paneldan chiqish
logoutBtn.addEventListener("click", async () => {
  const { error } = await supabaseClient.auth.signOut();

  if (error) {
    alert("Chiqishda xatolik: " + error.message);
    return;
  }

  window.location.href = "admin.html";
});

// Dashboard ishga tushirish
(async function init() {
  try {
    const isAdmin = await checkAdmin();

    if (isAdmin) {
      await loadProjects();
    }
  } catch (error) {
    console.error("Dashboard xatosi:", error);
    statusText.textContent =
      "Xatolik yuz berdi: " + error.message;
  }
})();
