
const loginForm = document.getElementById("loginForm");
const message = document.getElementById("message");

loginForm.addEventListener("submit", async function (event) {
  event.preventDefault();

  const email = document.getElementById("email").value.trim();
  const password = document.getElementById("password").value;

  message.textContent = "Tekshirilmoqda...";

  const { data, error } = await window.supabaseClient.auth.signInWithPassword({
    email: email,
    password: password
  });

  if (error) {
    message.textContent = "Email yoki parol noto‘g‘ri!";
    return;
  }

  const { data: profile, error: profileError } =
    await window.supabaseClient
      .from("profiles")
      .select("role")
      .eq("user_id", data.user.id)
      .single();

  if (profileError || profile.role !== "admin") {
    await window.supabaseClient.auth.signOut();
    message.textContent = "Sizda admin huquqi mavjud emas!";
    return;
  }

  window.location.href = "dashboard.html";
});
