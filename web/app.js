class ChatViewer {
  constructor() {
    this.selectedFile = null;
    this.selectedCase = null;
    this.fileList = [];
    this.favorites = [];
    this.currentCaseList = [];
    this.initialize();
  }

  async initialize() {
    await this.loadFavorites();
    await this.loadFileList();
    this.setupEventListeners();
  }

  async loadFileList() {
    const response = await fetch("/api/files");
    this.fileList = await response.json();
    this.displayFileList();
  }

  displayFileList() {
    const container = document.getElementById("experiments-list");
    container.innerHTML = "";

    this.fileList.forEach((file) => {
      const item = document.createElement("div");
      item.className = "experiment-item";
      item.textContent = file.name;
      item.dataset.path = file.path;

      // Keep selection state if this is the currently selected file
      if (this.selectedFile && this.selectedFile.path === file.path) {
        item.classList.add("selected");
      }

      item.addEventListener("click", (event) =>
        this.selectFile(file, event.currentTarget)
      );
      container.appendChild(item);
    });
  }

  async selectFile(file, element) {
    this.clearSelection("experiment");
    if (element) {
      element.classList.add("selected");
    }

    this.selectedFile = file;
    this.selectedCase = null;
    this.setLayoutState(1);
    this.updateBreadcrumb(file.name);

    const response = await fetch(`/api/file/${encodeURIComponent(file.path)}`);
    const data = await response.json();
    this.currentCaseList = data.cases;
    this.displayCaseList(data.cases, file.name);
    this.clearChatHistory();
  }

  clearSelection(type = "all") {
    if (type === "experiment" || type === "all") {
      document.querySelectorAll(".experiment-item").forEach((item) => {
        item.classList.remove("selected");
      });
    }
    if (type === "data" || type === "all") {
      document.querySelectorAll(".data-item").forEach((item) => {
        item.classList.remove("selected");
      });
    }
  }

  displayCaseList(cases, experimentName = null) {
    const container = document.getElementById("data-list");
    container.innerHTML = "";

    if (!experimentName && this.selectedFile) {
      experimentName = this.selectedFile.name;
    }

    cases.forEach((caseData, index) => {
      const item = document.createElement("div");
      item.className = "data-item";
      item.dataset.index = index;

      const caseId = caseData.id || `Case ${index + 1}`;
      const caseIdentifier = `${experimentName}/${caseId}`;

      // Create star button for favorites
      const starButton = document.createElement("button");
      starButton.className = "star-button";
      starButton.innerHTML = this.isFavorite(caseIdentifier) ? "★" : "☆";
      starButton.title = this.isFavorite(caseIdentifier)
        ? "Remove from favorites"
        : "Add to favorites";
      if (this.isFavorite(caseIdentifier))
        starButton.classList.add("favorited");

      starButton.addEventListener("click", async (event) => {
        event.stopPropagation();
        await this.toggleFavorite(caseIdentifier);
        this.displayCaseList(this.currentCaseList, experimentName);
      });

      // Create text span
      const textSpan = document.createElement("span");
      textSpan.className = "data-text";
      textSpan.textContent = caseId;

      item.appendChild(starButton);
      item.appendChild(textSpan);

      // Keep selection state if this is the currently selected case
      if (this.selectedCase && this.selectedCase.id === caseData.id) {
        item.classList.add("selected");
      }

      item.addEventListener("click", (event) =>
        this.selectCase(caseData, index, event.currentTarget)
      );
      container.appendChild(item);
    });
  }

  selectCase(caseData, index, element) {
    this.clearSelection("data");
    if (element) {
      element.classList.add("selected");
    }

    this.selectedCase = caseData;
    this.updateBreadcrumb(this.selectedFile.name, caseData.id);
    this.setLayoutState(2);
    this.displayChatHistory(caseData);
  }

  displayChatHistory(caseData) {
    const container = document.getElementById("chat-history");
    container.innerHTML = "";

    this.addMessage("user", this.formatUserInput(caseData));

    if (caseData.think && caseData.think.trim()) {
      this.addMessage("thinking", caseData.think, "Thinking");
    }

    if (caseData.answer) {
      this.addMessage("assistant", caseData.answer, "Assistant");
    }

    if (caseData.label) {
      this.addMessage("ground-truth", caseData.label, "Ground Truth");
    }
  }

  addMessage(type, content, label = "") {
    const container = document.getElementById("chat-history");
    const messageDiv = document.createElement("div");
    messageDiv.className = "chat-message";

    if (label) {
      const labelDiv = document.createElement("div");
      labelDiv.className = "message-label";
      labelDiv.textContent = label;
      messageDiv.appendChild(labelDiv);
    }

    const bubbleDiv = document.createElement("div");
    bubbleDiv.className = `message-bubble ${type}`;

    if (type === "user" && content.includes("<image>")) {
      bubbleDiv.innerHTML = this.formatPromptWithImages(
        content,
        this.selectedCase?.images || []
      );
    } else {
      bubbleDiv.innerHTML = this.formatTextWithParagraphs(content);
    }

    messageDiv.appendChild(bubbleDiv);
    container.appendChild(messageDiv);
    container.scrollTop = container.scrollHeight;
  }

  formatUserInput(caseData) {
    return caseData.prompt || "";
  }

  formatPromptWithImages(prompt, images = []) {
    let formatted = prompt;
    let imageIndex = 0;

    // Replace <image> tags with actual image elements
    formatted = formatted.replace(/<image>/g, (match) => {
      if (imageIndex < images.length) {
        const imagePath = images[imageIndex];
        imageIndex++;

        // Extract actual filename, supporting multiple path formats
        const fileName = imagePath.split("/").pop().split("\\").pop();
        const displayName = fileName;

        return `<div class="image-block-container">
          <img src="/images/${fileName}" alt="${displayName}" class="image-block" data-image-path="${fileName}" />
          <div class="image-caption">${displayName}</div>
        </div>`;
      }
      return "[Image]";
    });

    return formatted;
  }

  updateBreadcrumb(fileName, caseId = null) {
    const breadcrumb = document.getElementById("breadcrumb");
    if (!breadcrumb) return;

    let path = "/";
    if (fileName) {
      path = `/${fileName}`;
      if (caseId) path += `/${caseId}`;
    }
    breadcrumb.textContent = path;
  }

  clearChatHistory() {
    document.getElementById("chat-history").innerHTML = "";
  }

  formatTextWithParagraphs(text) {
    if (!text) return "";

    const lines = text.split("\n");
    const paragraphs = lines
      .map((line) => line.trim())
      .filter((line) => line.length > 0)
      .map((line) => `<p>${this.escapeHtml(line)}</p>`)
      .join("");

    return paragraphs || "<p></p>";
  }

  escapeHtml(text) {
    const div = document.createElement("div");
    div.textContent = text;
    return div.innerHTML;
  }

  setLayoutState(state) {
    const mainContent = document.querySelector(".main-content");

    if (state === 1) {
      // State 1: experiments and data split space equally, chat hidden
      mainContent.className = "main-content layout-state-1";
    } else if (state === 2) {
      // State 2: chat takes half, experiments and data each take 1/4
      mainContent.className = "main-content layout-state-2";
    }
  }

  setupImageEvents() {
    // Use event delegation for dynamically generated images
    document.addEventListener("click", (event) => {
      if (event.target.classList.contains("image-block")) {
        event.preventDefault();
        this.showImageModal(event.target);
      }
    });

    // Close modal
    const modal = document.getElementById("imageModal");
    const closeButton = document.querySelector(".close");

    if (closeButton) {
      closeButton.onclick = () => this.closeImageModal();
    }

    if (modal) {
      modal.onclick = (event) => {
        if (event.target === modal) {
          this.closeImageModal();
        }
      };
    }

    // ESC key to close
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        this.closeImageModal();
      }
    });
  }

  showImageModal(imageElement) {
    const modal = document.getElementById("imageModal");
    const modalImage = document.getElementById("modalImage");
    const captionText = document.getElementById("modalCaption");

    if (modal && modalImage && captionText) {
      modal.classList.add("show");
      modalImage.src = imageElement.src;
      captionText.innerHTML =
        imageElement.alt || imageElement.dataset.imagePath;

      // Prevent background scrolling
      document.body.style.overflow = "hidden";
    }
  }

  closeImageModal() {
    const modal = document.getElementById("imageModal");
    if (modal) {
      modal.classList.remove("show");
      document.body.style.overflow = "auto";
    }
  }

  setupEventListeners() {
    // Bind image click events
    this.setupImageEvents();
  }

  async loadFavorites() {
    const response = await fetch("/api/favorites");
    this.favorites = await response.json();
  }

  async saveFavorites() {
    await fetch("/api/favorites", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(this.favorites),
    });
  }

  isFavorite(caseIdentifier) {
    if (!this.favorites) return false;

    if (this.favorites.includes(caseIdentifier)) return true;

    // Backward compatibility: check old format
    const parts = caseIdentifier.split("/");
    if (parts.length === 2) {
      return this.favorites.includes(parts[1]);
    }

    return false;
  }

  async toggleFavorite(caseIdentifier) {
    if (!this.favorites) await this.loadFavorites();
    if (!this.favorites) this.favorites = [];

    const isCurrentlyFavorite = this.isFavorite(caseIdentifier);

    if (isCurrentlyFavorite) {
      const parts = caseIdentifier.split("/");
      const caseId = parts.length === 2 ? parts[1] : caseIdentifier;
      this.favorites = this.favorites.filter(
        (fav) => fav !== caseIdentifier && fav !== caseId
      );
    } else {
      this.favorites.push(caseIdentifier);
    }

    await this.saveFavorites();
  }
}

document.addEventListener("DOMContentLoaded", () => {
  new ChatViewer();
});
