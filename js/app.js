const STORAGE_KEY = "anime-gallery-static-state";

const authView = document.querySelector("#auth-view");
const mainView = document.querySelector("#main-view");
const authForm = document.querySelector("#auth-form");
const authTitle = document.querySelector("#auth-title");
const authSubmit = document.querySelector("#auth-submit");
const authToggle = document.querySelector("#auth-toggle");
const authEmail = document.querySelector("#auth-email");
const authPassword = document.querySelector("#auth-password");
const authMessage = document.querySelector("#auth-message");
const currentUserText = document.querySelector("#current-user");
const logoutButton = document.querySelector("#logout-btn");

const form = document.querySelector("#capture-form");
const nameInput = document.querySelector("#anime-name");
const imageInput = document.querySelector("#image-file");
const uploadArea = document.querySelector("#upload-area");
const uploadHint = document.querySelector("#upload-hint");
const imagePreview = document.querySelector("#image-preview");
const descriptionInput = document.querySelector("#description");
const tagsInput = document.querySelector("#tags");
const searchInput = document.querySelector("#search-input");
const tagFilters = document.querySelector("#tag-filters");
const galleryList = document.querySelector("#gallery-list");
const emptyState = document.querySelector("#empty-state");
const recordCount = document.querySelector("#record-count");

let state = loadState();
let isRegisterMode = false;
let currentUser = null;
let selectedImageBase64 = "";
let dragDepth = 0;
let searchQuery = "";
let activeTag = "all";

function loadState() {
  const fallback = {
    users: [],
    posts: [],
    likes: [],
    comments: [],
    sessionUserId: null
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

function normalizeUserName(value) {
  return value.trim().toLowerCase();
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

function getPostComments(postId) {
  return state.comments.filter((comment) => comment.postId === postId);
}

function hasLiked(postId) {
  return Boolean(currentUser && state.likes.some((like) => like.postId === postId && like.userId === currentUser.id));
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

  const commentsBlock = createCommentsBlock(post);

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

  body.append(actions, commentsBlock, footer);
  card.append(image, body);

  return card;
}

function createCommentsBlock(post) {
  const commentsBlock = document.createElement("div");
  commentsBlock.className = "comments-block";

  const commentsTitle = document.createElement("div");
  commentsTitle.className = "comments-title";
  commentsTitle.textContent = `评论 ${getPostComments(post.id).length}`;

  const commentList = document.createElement("div");
  commentList.className = "comment-list";

  getPostComments(post.id).forEach((comment) => {
    const item = document.createElement("p");
    item.className = "comment-item";
    item.textContent = `${comment.userName}：${comment.text}`;
    commentList.append(item);
  });

  const commentForm = document.createElement("form");
  commentForm.className = "comment-form";

  const input = document.createElement("input");
  input.type = "text";
  input.placeholder = currentUser ? "写下评论" : "登录后评论";
  input.disabled = !currentUser;

  const button = document.createElement("button");
  button.type = "submit";
  button.textContent = "发送";
  button.disabled = !currentUser;

  commentForm.append(input, button);
  commentForm.addEventListener("submit", (event) => {
    event.preventDefault();

    const text = input.value.trim();

    if (!currentUser || !text) {
      return;
    }

    state.comments.push({
      id: createId("comment"),
      postId: post.id,
      userId: currentUser.id,
      userName: currentUser.name,
      text,
      createdAt: new Date().toISOString()
    });
    saveState();
    input.value = "";
    renderPosts();
  });

  commentsBlock.append(commentsTitle, commentList, commentForm);
  return commentsBlock;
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
      userName: currentUser.name,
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
  state.comments = state.comments.filter((comment) => comment.postId !== postId);
  saveState();
  renderPosts();
}

function showMainView(user) {
  currentUser = user;
  state.sessionUserId = user.id;
  saveState();
  authView.hidden = true;
  mainView.hidden = false;
  currentUserText.textContent = user.name;
  renderPosts();
}

function showAuthView() {
  currentUser = null;
  state.sessionUserId = null;
  saveState();
  currentUserText.textContent = "";
  mainView.hidden = true;
  authView.hidden = false;
  renderPosts();
}

authToggle.addEventListener("click", () => {
  setAuthMode(!isRegisterMode);
});

authForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const name = authEmail.value.trim();
  const password = authPassword.value;
  const normalizedName = normalizeUserName(name);

  if (!name || password.length < 6) {
    showAuthMessage("请输入昵称或邮箱，并使用至少 6 位密码。");
    return;
  }

  const existingUser = state.users.find((user) => normalizeUserName(user.name) === normalizedName);

  if (isRegisterMode) {
    if (existingUser) {
      showAuthMessage("这个账号已经存在，请直接登录。");
      return;
    }

    const user = {
      id: createId("user"),
      name,
      password,
      createdAt: new Date().toISOString()
    };
    state.users.push(user);
    showMainView(user);
    return;
  }

  if (!existingUser || existingUser.password !== password) {
    showAuthMessage("账号或密码不正确。");
    return;
  }

  showMainView(existingUser);
});

logoutButton.addEventListener("click", () => {
  showAuthView();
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

  if (!currentUser) {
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
    authorName: currentUser.name,
    createdAt: new Date().toISOString()
  });

  saveState();
  form.reset();
  resetImagePicker();
  nameInput.focus();
  renderPosts();
});

setAuthMode(false);

const sessionUser = state.users.find((user) => user.id === state.sessionUserId);
if (sessionUser) {
  showMainView(sessionUser);
} else {
  showAuthView();
}
