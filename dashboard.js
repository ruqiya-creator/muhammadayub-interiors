const supabaseClient = window.supabaseClient;

const form = document.getElementById("projectForm");
const statusText = document.getElementById("status");
const projectsList = document.getElementById("projectsList");
const logoutBtn = document.getElementById("logoutBtn");

const imagesInput = document.getElementById("images");
const imagePreview = document.getElementById("imagePreview");
const saveBtn = document.getElementById("saveBtn");

const bucket = "portfolio-files";
const MAX_UPLOAD = 50 * 1024 * 1024; // Supabase bepul tarif: 1 fayl uchun 50 MB
const MIN_IMAGES = 5;
const MAX_IMAGES = 15;

if (!supabaseClient) {
  throw new Error("Supabase ulanmagan. config.js faylini tekshiring.");
}

// ---------- ADMIN HUQUQINI TEKSHIRISH ----------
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

// ---------- RASMNI SIQISH (brauzerning o'zida) ----------
// 8 MB rasm -> taxminan 150-400 KB WebP. Sayt tez ochiladi, xotira tejaladi.
async function compressImage(file, maxSide, quality = 0.82) {
  const bitmap = await createImageBitmap(file, {
    imageOrientation: "from-image"
  });

  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const w = Math.round(bitmap.width * scale);
  const h = Math.round(bitmap.height * scale);

  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  canvas.getContext("2d").drawImage(bitmap, 0, 0, w, h);
  bitmap.close();

  let blob = await new Promise(res =>
    canvas.toBlob(res, "image/webp", quality)
  );
  let ext = "webp";

  // Eski brauzerlar WebP bermasa, JPEG ishlatamiz
  if (!blob || blob.type !== "image/webp") {
    blob = await new Promise(res =>
      canvas.toBlob(res, "image/jpeg", quality)
    );
    ext = "jpg";
  }

  const baseName = file.name.replace(/\.[^.]+$/, "");
  return new File([blob], `${baseName}.${ext}`, { type: blob.type });
}

// ---------- STORAGE'GA FAYL YUKLASH ----------
async function uploadFile(file) {
  if (!file) return null;

  if (file.size > MAX_UPLOAD) {
    throw new Error(
      `"${file.name}" hajmi 50 MB dan katta. Uni Google Drive yoki Mega'ga yuklab, havolasini kiriting.`
    );
  }

  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
  const path = `${Date.now()}-${Math.random().toString(36).slice(2)}-${safeName}`;

  const { error } = await supabaseClient.storage
    .from(bucket)
    .upload(path, file, {
      cacheControl: "31536000", // brauzer 1 yil eslab qoladi -> qayta yuklanmaydi
      contentType: file.type || undefined
    });

  if (error) throw error;

  const { data } = supabaseClient.storage.from(bucket).getPublicUrl(path);
  return data.publicUrl;
}

// Google Drive "ulashish" havolasini to'g'ridan-to'g'ri yuklash havolasiga aylantirish
function normalizeLink(raw) {
  const link = (raw || "").trim();
  if (!link) return null;

  if (!/^https?:\/\//i.test(link)) {
    throw new Error("Havola https:// bilan boshlanishi kerak.");
  }

  const m = link.match(/drive\.google\.com\/file\/d\/([^/]+)/);
  if (m) return `https://drive.google.com/uc?export=download&id=${m[1]}`;

  return link;
}

// ---------- RASMLARNI OLDINDAN KO'RSATISH ----------
imagesInput.addEventListener("change", () => {
  imagePreview.innerHTML = "";

  const files = Array.from(imagesInput.files);

  if (files.length < MIN_IMAGES || files.length > MAX_IMAGES) {
    imagePreview.textContent =
      `Iltimos, ${MIN_IMAGES} tadan ${MAX_IMAGES} tagacha rasm tanlang. Hozir: ${files.length} ta.`;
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

// ---------- STORAGE URL'DAN FAYL YO'LINI OLISH ----------
function getStoragePath(url) {
  if (!url) return null;

  const marker = "/object/public/portfolio-files/";
  const index = url.indexOf(marker);
  if (index === -1) return null; // tashqi havola (Drive/Mega) - o'chirilmaydi

  return decodeURIComponent(url.slice(index + marker.length));
}

// ---------- LOYIHALARNI YUKLASH ----------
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

    const coverSrc = project.cover_thumb || project.cover_image;
    if (coverSrc) {
      const img = document.createElement("img");
      img.src = coverSrc;
      img.alt = project.title;
      img.loading = "lazy";
      img.decoding = "async";
      img.style.maxWidth = "250px";
      img.style.display = "block";
      card.appendChild(img);
    }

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
        img.loading = "lazy";
        img.decoding = "async";
        img.style.width = "110px";
        img.style.height = "90px";
        img.style.objectFit = "cover";
        img.style.borderRadius = "8px";
        galleryBox.appendChild(img);
      });

      card.appendChild(galleryBox);
    }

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

    const deleteBtn = document.createElement("button");
    deleteBtn.type = "button";
    deleteBtn.textContent = "O‘chirish";
    deleteBtn.addEventListener("click", () => deleteProject(project));

    card.appendChild(deleteBtn);
    projectsList.appendChild(card);
  });
}

// ---------- LOYIHANI VA UNING FAYLLARINI O'CHIRISH ----------
async function deleteProject(project) {
  if (!confirm(`"${project.title}" loyihasini o‘chirmoqchimisiz?`)) return;

  const paths = [
    project.cover_image,
    project.cover_thumb,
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

// ---------- YANGI LOYIHA SAQLASH ----------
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

  if (imageFiles.length < MIN_IMAGES || imageFiles.length > MAX_IMAGES) {
    statusText.textContent =
      `Kamida ${MIN_IMAGES} ta, ko‘pi bilan ${MAX_IMAGES} ta rasm tanlang.`;
    return;
  }

  const uploadedUrls = [];

  try {
    saveBtn.disabled = true;

    // Havolalarni oldindan tekshiramiz (yuklashdan oldin xato bersa, vaqt ketmaydi)
    const pdfLink = normalizeLink(document.getElementById("pdfLink").value);
    const maxLink = normalizeLink(document.getElementById("maxLink").value);

    const imageUrls = [];
    let coverThumbUrl = null;

    for (let i = 0; i < imageFiles.length; i++) {
      statusText.textContent =
        `Rasm siqilmoqda va yuklanmoqda: ${i + 1}/${imageFiles.length}`;

      const full = await compressImage(imageFiles[i], 1800, 0.82);
      const url = await uploadFile(full);
      imageUrls.push(url);
      uploadedUrls.push(url);

      // Birinchi rasm uchun kichik nusxa (bosh sahifa grid'i uchun)
      if (i === 0) {
        const thumb = await compressImage(imageFiles[i], 800, 0.78);
        coverThumbUrl = await uploadFile(thumb);
        uploadedUrls.push(coverThumbUrl);
      }
    }

    let pdfUrl = pdfLink;
    if (pdfFile) {
      statusText.textContent = "PDF fayl yuklanmoqda...";
      pdfUrl = await uploadFile(pdfFile);
      uploadedUrls.push(pdfUrl);
    }

    let maxUrl = maxLink;
    if (maxFile) {
      statusText.textContent = "3ds Max fayli yuklanmoqda...";
      maxUrl = await uploadFile(maxFile);
      uploadedUrls.push(maxUrl);
    }

    statusText.textContent = "Loyiha ma'lumotlari saqlanmoqda...";

    const { error } = await supabaseClient.from("projects").insert([{
      title,
      category,
      description,
      cover_image: imageUrls[0],
      cover_thumb: coverThumbUrl,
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

    if (uploadedUrls.length) {
      const paths = uploadedUrls.map(getStoragePath).filter(Boolean);
      if (paths.length) {
        await supabaseClient.storage.from(bucket).remove(paths);
      }
    }

    statusText.textContent = "Xatolik: " + error.message;

  } finally {
    saveBtn.disabled = false;
  }
});

// ---------- CHIQISH ----------
logoutBtn.addEventListener("click", async () => {
  const { error } = await supabaseClient.auth.signOut();

  if (error) {
    alert("Chiqishda xatolik: " + error.message);
    return;
  }

  window.location.href = "admin.html";
});

// ---------- ISHGA TUSHIRISH ----------
(async function init() {
  try {
    const isAdmin = await checkAdmin();
    if (isAdmin) await loadProjects();
  } catch (error) {
    console.error("Dashboard xatosi:", error);
    statusText.textContent = "Xatolik yuz berdi: " + error.message;
  }
})();

