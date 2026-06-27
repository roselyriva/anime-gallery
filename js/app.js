import { isSupabaseConfigured, supabase } from "./supabaseClient.js";

const STORAGE_KEY = "anime-gallery-static-state";

window.animeGallerySupabase = supabase;

if (isSupabaseConfigured) {
  console.info("[Supabase] Client configured.");
} else {
  console.warn("[Supabase] Missing VITE_SUPABASE_URL or VITE_SUPABASE_PUBLISHABLE_KEY.");
}

const authView = document.querySelector("#auth-view");
const mainView = document.querySelector("#main-view");
const userPanel = document.querySelector("#user-panel");
const authForm = document.querySelector("#auth-form");
const authTitle = document.querySelector("#auth-title");
const authSubmit = document.querySelector("#auth-submit");
const authToggle = document.querySelector("#auth-toggle");
const githubLoginButton = document.querySelector("#github-login-btn");
const authEmail = document.querySelector("#auth-email");
const authPassword = document.querySelector("#auth-password");
const authMessage = document.querySelector("#auth-message");
const currentUserText = document.querySelector("#current-user");
const currentUserAvatar = document.querySelector("#current-user-avatar");
const logoutButton = document.querySelector("#logout-btn");
const profileSetup = document.querySelector("#profile-setup");
const profileForm = document.querySelector("#profile-form");
const profileUsername = document.querySelector("#profile-username");
const profileMessage = document.querySelector("#profile-message");
const capturePanel = document.querySelector("#capture-panel");

const form = document.querySelector("#capture-form");
const nameInput = document.querySelector("#anime-name");
const imageInput = document.querySelector("#image-file");
const uploadArea = document.querySelector("#upload-area");
const uploadHint = document.querySelector("#upload-hint");
const imagePreview = document.querySelector("#image-preview");
const descriptionInput = document.querySelector("#description");
const tagsInput = document.querySelector("#tags");
const siteCommentForm = document.querySelector("#site-comment-form");
const siteCommentInput = document.querySelector("#site-comment-input");
const siteCommentSubmit = document.querySelector("#site-comment-submit");
const siteCommentMessage = document.querySelector("#site-comment-message");
const siteCommentList = document.querySelector("#site-comment-list");
const commentCount = document.querySelector("#comment-count");
const searchInput = document.querySelector("#search-input");
const tagFilters = document.querySelector("#tag-filters");
const galleryList = document.querySelector("#gallery-list");
const emptyState = document.querySelector("#empty-state");
const recordCount = document.querySelector("#record-count");

let state = loadState();
let isRegisterMode = false;
let currentUser = null;
let currentProfile = null;
let siteComments = [];
let selectedImageBase64 = "";
let dragDepth = 0;
let searchQuery = "";
let activeTag = "all";

function loadState() {
  const fallback = {
    posts: [],
    likes: []
  };

  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return { ...fallback, ...saved };
  } catch {
    return fallback;
  }
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function createId(prefix) {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 9)}`;
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function setAuthMode(registerMode) {
  isRegisterMode = registerMode;
  authTitle.textContent = registerMode ? "注册账号" : "登录账号";
  authSubmit.textContent = registerMode ? "注册" : "登录";
  authToggle.textContent = registerMode ? "已有账号？去登录" : "没有账号？去注册";
  authMessage.textContent = "";
}

function showAuthMessage(message) {
  authMessage.textContent = message;
}

function showProfileMessage(message) {
  profileMessage.textContent = message;
}

function getAuthErrorMessage(error) {
  if (!error) {
    return "操作失败，请稍后再试。";
  }

  const message = error.message || String(error);

  if (message.includes("Invalid login credentials")) {
    return "邮箱或密码不正确。";
  }

  if (message.includes("Email not confirmed")) {
    return "请先打开邮箱中的确认链接，再回来登录。";
  }

  if (message.includes("User already registered")) {
    return "这个邮箱已经注册，请直接登录。";
  }

  return message;
}

function requireSupabase() {
  if (!supabase) {
    throw new Error("Supabase 尚未配置，请检查环境变量。");
  }
}

function parseTags(value) {
  return value
    .split(/[,，、/|\s]+/)
    .map((tag) => tag.trim())
    .filter(Boolean);
}

function getAllTags() {
  const tags = state.posts.flatMap((post) => Array.isArray(post.tags) ? post.tags : []);
  return [...new Set(tags)];
}

function getFilteredPosts() {
  const queryText = searchQuery.trim().toLowerCase();

  return state.posts.filter((post) => {
    const matchesSearch =
      !queryText ||
      post.name.toLowerCase().includes(queryText) ||
      post.description.toLowerCase().includes(queryText);
    const matchesTag = activeTag === "all" || post.tags.includes(activeTag);

    return matchesSearch && matchesTag;
  });
}

function formatTime(value) {
  if (!value) {
    return "刚刚";
  }

  return new Date(value).toLocaleString("zh-CN");
}

function readImageFile(file) {
  return new Promise((resolve, reject) => {
    if (!file || !file.type.startsWith("image/")) {
      reject(new Error("请选择图片文件"));
      return;
    }

    const reader = new FileReader();
    reader.addEventListener("load", () => resolve(reader.result));
    reader.addEventListener("error", () => reject(new Error("图片读取失败")));
    reader.readAsDataURL(file);
  });
}

async function handleImageFile(file) {
  try {
    selectedImageBase64 = await readImageFile(file);
    imagePreview.src = selectedImageBase64;
    uploadArea.classList.add("has-image");
    uploadHint.textContent = file.name;
  } catch (error) {
    selectedImageBase64 = "";
    imagePreview.removeAttribute("src");
    uploadArea.classList.remove("has-image");
    uploadHint.textContent = error.message;
  }
}

function getFirstImageFile(fileList) {
  if (!fileList || fileList.length === 0) {
    return null;
  }

  return Array.from(fileList).find((file) => file.type.startsWith("image/")) || null;
}

function resetImagePicker() {
  selectedImageBase64 = "";
  imageInput.value = "";
  imagePreview.removeAttribute("src");
  uploadArea.classList.remove("has-image");
  uploadHint.textContent = "支持常见图片格式，将保存到浏览器本地";
}

function getPostLikes(postId) {
  return state.likes.filter((like) => like.postId === postId);
}

function hasLiked(postId) {
  return Boolean(currentUser && state.likes.some((like) => like.postId === postId && like.userId === currentUser.id));
}

function getDisplayName() {
  return currentProfile?.username || currentProfile?.display_name || currentUser?.email || "用户";
}

function getCommentAuthorName(comment) {
  return comment.profile?.username || comment.profile?.display_name || "用户";
}

function getAvatarUrl(user) {
  const avatarUrl = currentProfile?.avatar_url || user?.user_metadata?.avatar_url || user?.user_metadata?.picture;

  if (avatarUrl) {
    return avatarUrl;
  }

  const initial = (user?.email || getDisplayName()).trim().charAt(0).toUpperCase() || "U";
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
      <rect width="64" height="64" rx="32" fill="#91b7ff"/>
      <text x="50%" y="54%" dominant-baseline="middle" text-anchor="middle"
        font-family="Arial, sans-serif" font-size="28" font-weight="700" fill="#10131a">${initial}</text>
    </svg>
  `;

  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}

function renderTagFilters() {
  const tags = getAllTags();

  if (activeTag !== "all" && !tags.includes(activeTag)) {
    activeTag = "all";
  }

  tagFilters.innerHTML = "";
  tagFilters.append(createTagFilterButton("全部", "all"));

  tags.forEach((tag) => {
    tagFilters.append(createTagFilterButton(tag, tag));
  });
}

function createTagFilterButton(label, value) {
  const button = document.createElement("button");
  button.className = "tag-filter-btn";
  button.type = "button";
  button.textContent = label;
  button.classList.toggle("active", activeTag === value);
  button.addEventListener("click", () => {
    activeTag = value;
    renderPosts();
  });

  return button;
}

function renderPosts() {
  const filteredPosts = getFilteredPosts();

  galleryList.innerHTML = "";
  renderTagFilters();

  recordCount.textContent =
    filteredPosts.length === state.posts.length
      ? `${state.posts.length} 条记录`
      : `${filteredPosts.length} / ${state.posts.length} 条记录`;
  emptyState.textContent = state.posts.length === 0 ? "还没有记录，添加第一张喜欢的截图吧。" : "没有找到匹配的截图。";
  emptyState.classList.toggle("show", filteredPosts.length === 0);

  filteredPosts.forEach((post) => {
    galleryList.append(createPostCard(post));
  });
}

function createPostCard(post) {
  const card = document.createElement("article");
  card.className = "card";

  const image = document.createElement("img");
  image.src = post.imageBase64;
  image.alt = post.name;
  image.loading = "lazy";

  const body = document.createElement("div");
  body.className = "card-body";

  const title = document.createElement("h3");
  title.className = "card-title";
  title.textContent = post.name;

  const author = document.createElement("p");
  author.className = "card-author";
  author.textContent = `发布者：${post.authorName}`;

  const desc = document.createElement("p");
  desc.className = "card-desc";
  desc.textContent = post.description;

  const tagList = document.createElement("div");
  tagList.className = "card-tags";
  post.tags.forEach((tag) => {
    const tagItem = document.createElement("span");
    tagItem.className = "card-tag";
    tagItem.textContent = tag;
    tagList.append(tagItem);
  });

  const actions = document.createElement("div");
  actions.className = "post-actions";

  const likeButton = document.createElement("button");
  likeButton.className = "like-btn";
  likeButton.type = "button";
  likeButton.textContent = `${hasLiked(post.id) ? "已点赞" : "点赞"} ${getPostLikes(post.id).length}`;
  likeButton.disabled = !currentUser;
  likeButton.addEventListener("click", () => toggleLike(post.id));

  actions.append(likeButton);

  if (currentUser && post.authorId === currentUser.id) {
    const deleteButton = document.createElement("button");
    deleteButton.className = "delete-btn";
    deleteButton.type = "button";
    deleteButton.textContent = "删除";
    deleteButton.addEventListener("click", () => deletePost(post.id));
    actions.append(deleteButton);
  }

  const footer = document.createElement("div");
  footer.className = "card-footer";

  const date = document.createElement("span");
  date.className = "card-date";
  date.textContent = formatTime(post.createdAt);

  footer.append(date);
  body.append(title, author, desc);

  if (post.tags.length > 0) {
    body.append(tagList);
  }

  body.append(actions, footer);
  card.append(image, body);

  return card;
}

function toggleLike(postId) {
  if (!currentUser) {
    return;
  }

  const existingIndex = state.likes.findIndex((like) => like.postId === postId && like.userId === currentUser.id);

  if (existingIndex >= 0) {
    state.likes.splice(existingIndex, 1);
  } else {
    state.likes.push({
      id: createId("like"),
      postId,
      userId: currentUser.id,
      userName: getDisplayName(),
      createdAt: new Date().toISOString()
    });
  }

  saveState();
  renderPosts();
}

function deletePost(postId) {
  if (!currentUser) {
    return;
  }

  const post = state.posts.find((item) => item.id === postId);

  if (!post || post.authorId !== currentUser.id) {
    return;
  }

  state.posts = state.posts.filter((item) => item.id !== postId);
  state.likes = state.likes.filter((like) => like.postId !== postId);
  saveState();
  renderPosts();
}

function updateSiteCommentFormState() {
  const canComment = Boolean(currentUser);

  siteCommentInput.disabled = !canComment;
  siteCommentSubmit.disabled = !canComment;
  siteCommentInput.placeholder = canComment ? "写下评论" : "登录后才能评论";
}

function renderSiteComments() {
  siteCommentList.innerHTML = "";
  commentCount.textContent = `${siteComments.length} 条评论`;

  if (siteComments.length === 0) {
    const empty = document.createElement("div");
    empty.className = "empty-state show";
    empty.textContent = "还没有评论。";
    siteCommentList.append(empty);
    return;
  }

  siteComments.forEach((comment) => {
    const item = document.createElement("article");
    item.className = "site-comment-item";

    const meta = document.createElement("div");
    meta.className = "site-comment-meta";

    const author = document.createElement("span");
    author.className = "site-comment-author";
    author.textContent = getCommentAuthorName(comment);

    const date = document.createElement("span");
    date.textContent = formatTime(comment.created_at);

    const body = document.createElement("p");
    body.className = "site-comment-body";
    body.textContent = comment.body;

    meta.append(author, date);
    item.append(meta, body);
    siteCommentList.append(item);
  });
}

async function loadSiteComments() {
  if (!supabase) {
    siteComments = [];
    renderSiteComments();
    return;
  }

  try {
    const { data: comments, error } = await supabase
      .from("comments")
      .select("id, user_id, body, created_at")
      .order("created_at", { ascending: false });

    if (error) {
      throw error;
    }

    const userIds = [...new Set((comments || []).map((comment) => comment.user_id).filter(Boolean))];
    let profilesById = {};

    if (userIds.length > 0) {
      const { data: profiles, error: profilesError } = await supabase
        .from("profiles")
        .select("id, username, display_name, avatar_url")
        .in("id", userIds);

      if (profilesError) {
        throw profilesError;
      }

      profilesById = Object.fromEntries((profiles || []).map((profile) => [profile.id, profile]));
    }

    siteComments = (comments || []).map((comment) => ({
      ...comment,
      profile: profilesById[comment.user_id] || null
    }));
    renderSiteComments();
  } catch (error) {
    siteCommentMessage.textContent = getAuthErrorMessage(error);
  }
}

async function fetchCurrentProfile(userId) {
  requireSupabase();

  for (let attempt = 0; attempt < 4; attempt += 1) {
    const { data, error } = await supabase
      .from("profiles")
      .select("id, username, display_name, avatar_url, bio, created_at, updated_at")
      .eq("id", userId)
      .maybeSingle();

    if (error) {
      throw error;
    }

    if (data) {
      return data;
    }

    await wait(350);
  }

  return null;
}

function updateProfileGate() {
  const needsUsername = Boolean(currentUser && !currentProfile?.username);

  profileSetup.hidden = !needsUsername;
  capturePanel.hidden = !currentUser || needsUsername;
  profileUsername.value = currentProfile?.username || "";
  showProfileMessage(needsUsername ? "请先设置用户名，然后继续发布截图。" : "");
}

async function showMainView(user) {
  currentUser = {
    id: user.id,
    email: user.email,
    user_metadata: user.user_metadata || {}
  };

  try {
    currentProfile = await fetchCurrentProfile(user.id);
  } catch (error) {
    currentProfile = null;
    showProfileMessage(getAuthErrorMessage(error));
  }

  authView.hidden = true;
  userPanel.hidden = false;
  mainView.hidden = false;
  currentUserText.textContent = currentUser.email || getDisplayName();
  currentUserText.title = getDisplayName();
  currentUserAvatar.src = getAvatarUrl(currentUser);
  currentUserAvatar.hidden = false;
  logoutButton.hidden = false;
  updateProfileGate();
  updateSiteCommentFormState();
  renderPosts();
}

function showAuthView() {
  currentUser = null;
  currentProfile = null;
  currentUserText.textContent = "";
  currentUserText.removeAttribute("title");
  currentUserAvatar.removeAttribute("src");
  currentUserAvatar.hidden = true;
  userPanel.hidden = true;
  logoutButton.hidden = false;
  mainView.hidden = false;
  authView.hidden = false;
  updateProfileGate();
  updateSiteCommentFormState();
  renderPosts();
}

authToggle.addEventListener("click", () => {
  setAuthMode(!isRegisterMode);
});

githubLoginButton.addEventListener("click", async () => {
  authMessage.textContent = "";
  githubLoginButton.disabled = true;

  try {
    requireSupabase();

    const { error } = await supabase.auth.signInWithOAuth({
      provider: "github",
      options: {
        redirectTo: window.location.href
      }
    });

    if (error) {
      throw error;
    }
  } catch (error) {
    githubLoginButton.disabled = false;
    showAuthMessage(getAuthErrorMessage(error));
  }
});

authForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  authMessage.textContent = "";
  authSubmit.disabled = true;

  const email = authEmail.value.trim();
  const password = authPassword.value;

  if (!email || password.length < 6) {
    showAuthMessage("请输入邮箱，并使用至少 6 位密码。");
    authSubmit.disabled = false;
    return;
  }

  try {
    requireSupabase();

    if (isRegisterMode) {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            display_name: email.split("@")[0]
          }
        }
      });

      if (error) {
        throw error;
      }

      if (data.session && data.user) {
        await showMainView(data.user);
      } else {
        showAuthMessage("注册成功，请打开邮箱确认链接后再登录。");
        setAuthMode(false);
        authEmail.value = email;
      }

      return;
    }

    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password
    });

    if (error) {
      throw error;
    }

    if (data.user) {
      await showMainView(data.user);
    }
  } catch (error) {
    showAuthMessage(getAuthErrorMessage(error));
  } finally {
    authSubmit.disabled = false;
  }
});

profileForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  showProfileMessage("");

  const username = profileUsername.value.trim();

  if (!/^[a-zA-Z0-9_]{3,32}$/.test(username)) {
    showProfileMessage("用户名只能包含 3-32 位字母、数字或下划线。");
    return;
  }

  try {
    requireSupabase();

    const { data, error } = await supabase
      .from("profiles")
      .update({
        username,
        display_name: username
      })
      .eq("id", currentUser.id)
      .select("id, username, display_name, avatar_url, bio, created_at, updated_at")
      .single();

    if (error) {
      throw error;
    }

    currentProfile = data;
    currentUserText.textContent = currentUser.email || getDisplayName();
    currentUserText.title = getDisplayName();
    currentUserAvatar.src = getAvatarUrl(currentUser);
    updateProfileGate();
    updateSiteCommentFormState();
    renderPosts();
  } catch (error) {
    showProfileMessage(getAuthErrorMessage(error));
  }
});

logoutButton.addEventListener("click", async () => {
  try {
    requireSupabase();
    await supabase.auth.signOut();
  } catch (error) {
    showProfileMessage(getAuthErrorMessage(error));
  } finally {
    showAuthView();
  }
});

siteCommentForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  siteCommentMessage.textContent = "";

  const body = siteCommentInput.value.trim();

  if (!currentUser) {
    siteCommentMessage.textContent = "请先登录后再评论。";
    return;
  }

  if (!body) {
    return;
  }

  try {
    requireSupabase();
    siteCommentSubmit.disabled = true;

    const { error } = await supabase
      .from("comments")
      .insert({
        user_id: currentUser.id,
        body
      });

    if (error) {
      throw error;
    }

    siteCommentInput.value = "";
    await loadSiteComments();
  } catch (error) {
    siteCommentMessage.textContent = getAuthErrorMessage(error);
  } finally {
    updateSiteCommentFormState();
  }
});

imageInput.addEventListener("change", () => {
  const file = getFirstImageFile(imageInput.files);

  if (file) {
    handleImageFile(file);
  }
});

searchInput.addEventListener("input", () => {
  searchQuery = searchInput.value;
  renderPosts();
});

uploadArea.addEventListener("dragenter", (event) => {
  event.preventDefault();
  dragDepth += 1;
  uploadArea.classList.add("drag-over");
});

uploadArea.addEventListener("dragover", (event) => {
  event.preventDefault();

  if (event.dataTransfer) {
    event.dataTransfer.dropEffect = "copy";
  }

  uploadArea.classList.add("drag-over");
});

uploadArea.addEventListener("dragleave", (event) => {
  event.preventDefault();
  dragDepth = Math.max(0, dragDepth - 1);

  if (dragDepth === 0) {
    uploadArea.classList.remove("drag-over");
  }
});

uploadArea.addEventListener("drop", (event) => {
  event.preventDefault();
  dragDepth = 0;
  uploadArea.classList.remove("drag-over");

  const files = event.dataTransfer ? event.dataTransfer.files : null;
  const file = getFirstImageFile(files);

  if (file) {
    handleImageFile(file);
  }
});

form.addEventListener("submit", (event) => {
  event.preventDefault();

  if (!currentUser || !currentProfile?.username) {
    updateProfileGate();
    return;
  }

  const name = nameInput.value.trim();
  const description = descriptionInput.value.trim();
  const tags = parseTags(tagsInput.value);

  if (!name || !selectedImageBase64 || !description) {
    return;
  }

  state.posts.unshift({
    id: createId("post"),
    name,
    description,
    tags,
    imageBase64: selectedImageBase64,
    authorId: currentUser.id,
    authorName: getDisplayName(),
    createdAt: new Date().toISOString()
  });

  saveState();
  form.reset();
  resetImagePicker();
  nameInput.focus();
  renderPosts();
});

async function initAuth() {
  setAuthMode(false);

  if (!supabase) {
    showAuthView();
    showAuthMessage("Supabase 尚未配置，请检查环境变量。");
    renderSiteComments();
    return;
  }

  await loadSiteComments();

  const { data, error } = await supabase.auth.getSession();

  if (error || !data.session?.user) {
    showAuthView();
    if (error) {
      showAuthMessage(getAuthErrorMessage(error));
    }
  } else {
    await showMainView(data.session.user);
  }

  supabase.auth.onAuthStateChange(async (event, session) => {
    if (event === "SIGNED_OUT" || !session?.user) {
      showAuthView();
      return;
    }

    await showMainView(session.user);
  });
}

initAuth();
