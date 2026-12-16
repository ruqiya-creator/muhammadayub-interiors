
const supabaseClient = window.supabaseClient;

const form = document.getElementById("projectForm");
const statusText = document.getElementById("status");
const projectsList = document.getElementById("projectsList");
const logoutBtn = document.getElementById("logoutBtn");

const imagesInput = document.getElementById("images");
const imagePreview = document.getElementById("imagePreview");
const saveBtn = document.getElementById("saveBtn");

const bucket = "portfolio-files";

if (!supabaseClient) {
  throw new Error("Supabase ulanmagan. config.js faylini tekshiring.");
}

// ADMIN HUQUQINI TEKSHIRISH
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

// STORAGE'GA FAYL YUKLASH
async function uploadFile(file) {
  if (!file) return null;

  if (file.size > 50 * 1024 * 1024) {
    throw new Error("Har bir fayl hajmi 50 MB dan oshmasligi kerak.");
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

// RASMLARNI OLDINDAN KO'RSATISH
imagesInput.addEventListener("change", () => {
  imagePreview.innerHTML = "";

  const files = Array.from(imagesInput.files);

  if (files.length < 5 || files.length > 6) {
    imagePreview.textContent = "Iltimos, 5 yoki 6 ta rasm tanlang.";
  }

  files.forEach(file => {
    const img = document.createElement("img");
    img.src = URL.createObjectURL(file);
    img.alt = file.name;
    img.style.width = "110px";
    img.style.height = "90px";
    img.style.objectFit = "cover";
    img.style.margin = "5px";
    img.style.borderRadius = "8px";

    imagePreview.appendChild(img);
  });
});

// STORAGE URL'DAN FAYL YO'LINI OLISH
function getStoragePath(url) {
  if (!url) return null;

  const marker = "/object/public/portfolio-files/";
  const index = url.indexOf(marker);

  if (index === -1) return null;

  return decodeURIComponent(url.slice(index + marker.length));
}

// LOYIHALARNI YUKLASH
async function loadProjects() {
  projectsList.textContent = "Loyihalar yuklanmoqda...";

  const { data, error } = await supabaseClient
    .from("projects")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    projectsList.textContent = "Xatolik: " + error.message;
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

    // MUQOVA RASMI
    if (project.cover_image) {
      const img = document.createElement("img");
      img.src = project.cover_image;
      img.alt = project.title;
      img.style.maxWidth = "250px";
      img.style.display = "block";
      card.appendChild(img);
    }

    // GALEREYA RASMLARI
    if (Array.isArray(project.gallery)) {
      const galleryBox = document.createElement("div");
      galleryBox.style.display = "flex";
      galleryBox.style.flexWrap = "wrap";
      galleryBox.style.gap = "8px";
      galleryBox.style.marginTop = "10px";

      project.gallery.forEach(url => {
        const img = document.createElement("img");
        img.src = url;
        img.alt = project.title;
        img.style.width = "110px";
        img.style.height = "90px";
        img.style.objectFit = "cover";
        img.style.borderRadius = "8px";

        galleryBox.appendChild(img);
      });

      card.appendChild(galleryBox);
    }

    // PDF, MAX VA ESKI DWG FAYLLARI
    [
      ["PDF faylni ochish", project.pdf_url],
      ["3ds Max faylini yuklab olish", project.max_file_url],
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

      card.appendChild(link);
    });

    // O'CHIRISH TUGMASI
    const deleteBtn = document.createElement("button");
    deleteBtn.type = "button";
    deleteBtn.textContent = "O‘chirish";

    deleteBtn.addEventListener("click", () => {
      deleteProject(project);
    });

    card.appendChild(deleteBtn);
    projectsList.appendChild(card);
  });
}

// LOYIHANI VA UNING FAYLLARINI O'CHIRISH
async function deleteProject(project) {
  if (!confirm(`"${project.title}" loyihasini o‘chirmoqchimisiz?`)) {
    return;
  }

  const paths = [
    project.cover_image,
    ...(Array.isArray(project.gallery) ? project.gallery : []),
    project.pdf_url,
    project.max_file_url,
    project.dwg_url
  ].map(getStoragePath).filter(Boolean);

  const { error } = await supabaseClient
    .from("projects")
    .delete()
    .eq("id", project.id);

  if (error) {
    alert("Loyihani o‘chirishda xatolik: " + error.message);
    return;
  }

  if (paths.length) {
    const { error: storageError } = await supabaseClient.storage
      .from(bucket)
      .remove([...new Set(paths)]);

    if (storageError) {
      console.error("Storage fayllarini o‘chirishda xatolik:", storageError);
      alert("Loyiha o‘chirildi, lekin ayrim fayllar Storage'da qolgan bo‘lishi mumkin.");
    } else {
      alert("Loyiha va uning fayllari o‘chirildi!");
    }
  } else {
    alert("Loyiha o‘chirildi!");
  }

  await loadProjects();
}

// YANGI LOYIHA SAQLASH
form.addEventListener("submit", async event => {
  event.preventDefault();

  const title = document.getElementById("title").value.trim();
  const category = document.getElementById("category").value.trim();
  const description = document.getElementById("description").value.trim();

  const imageFiles = Array.from(imagesInput.files);
  const pdfFile = document.getElementById("pdf").files[0];
  const maxFile = document.getElementById("maxFile").files[0];

  if (!title) {
    statusText.textContent = "Loyiha nomini kiriting.";
    return;
  }

  if (imageFiles.length < 5 || imageFiles.length > 6) {
    statusText.textContent = "Kamida 5 ta, ko‘pi bilan 6 ta rasm tanlang.";
    return;
  }

  const uploadedUrls = [];

  try {
    saveBtn.disabled = true;
    statusText.textContent = "Rasmlar yuklanmoqda...";

    const imageUrls = [];

    for (let i = 0; i < imageFiles.length; i++) {
      statusText.textContent =
        `Rasm yuklanmoqda: ${i + 1}/${imageFiles.length}`;

      const url = await uploadFile(imageFiles[i]);
      imageUrls.push(url);
      uploadedUrls.push(url);
    }

    statusText.textContent = "PDF fayl yuklanmoqda...";
    const pdfUrl = await uploadFile(pdfFile);
    if (pdfUrl) uploadedUrls.push(pdfUrl);

    statusText.textContent = "3ds Max fayli yuklanmoqda...";
    const maxUrl = await uploadFile(maxFile);
    if (maxUrl) uploadedUrls.push(maxUrl);

    statusText.textContent = "Loyiha ma'lumotlari saqlanmoqda...";

    const { error } = await supabaseClient
      .from("projects")
      .insert([{
        title,
        category,
        description,
        cover_image: imageUrls[0],
        gallery: imageUrls.slice(1),
        pdf_url: pdfUrl,
        max_file_url: maxUrl
      }]);

    if (error) throw error;

    form.reset();
    imagePreview.innerHTML = "";

    statusText.textContent = "Loyiha muvaffaqiyatli saqlandi!";

    await loadProjects();

  } catch (error) {
    console.error(error);

    // Saqlash xato bo'lsa, yuklangan fayllarni tozalash
    if (uploadedUrls.length) {
      const paths = uploadedUrls.map(getStoragePath).filter(Boolean);

      await supabaseClient.storage
        .from(bucket)
        .remove(paths);
    }

    statusText.textContent = "Xatolik: " + error.message;

  } finally {
    saveBtn.disabled = false;
  }
});

// ADMIN PANELDAN CHIQISH
logoutBtn.addEventListener("click", async () => {
  const { error } = await supabaseClient.auth.signOut();

  if (error) {
    alert("Chiqishda xatolik: " + error.message);
    return;
  }

  window.location.href = "admin.html";
});

// DASHBOARD ISHGA TUSHISHI
(async function init() {
  try {
    const isAdmin = await checkAdmin();

    if (isAdmin) {
      await loadProjects();
    }
  } catch (error) {
    console.error("Dashboard xatosi:", error);
    statusText.textContent = "Xatolik yuz berdi: " + error.message;
  }
})();

