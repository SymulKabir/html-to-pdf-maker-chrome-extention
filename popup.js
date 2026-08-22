const selectorInput = document.getElementById("selector");
const resolutionInput = document.getElementById("resolution");
const qualityInfo = document.getElementById("qualityInfo");
const status = document.getElementById("status");
const downloadButton = document.getElementById("btn");

// Local storage keys
const SELECTOR_STORAGE_KEY = "pdf_selector";
const RESOLUTION_STORAGE_KEY = "pdf_resolution";

// Default values
const DEFAULT_SELECTOR = "";
const DEFAULT_RESOLUTION = "5";

// -------------------------------------
// Load saved settings
// -------------------------------------

function loadSettings() {
  const savedSelector = localStorage.getItem(SELECTOR_STORAGE_KEY);
  const savedResolution = localStorage.getItem(RESOLUTION_STORAGE_KEY);

  selectorInput.value =
    savedSelector !== null
      ? savedSelector
      : DEFAULT_SELECTOR;

  resolutionInput.value =
    savedResolution !== null
      ? savedResolution
      : DEFAULT_RESOLUTION;

  updateQualityInfo();
}

// -------------------------------------
// Save selector
// -------------------------------------

function saveSelector() {
  localStorage.setItem(
    SELECTOR_STORAGE_KEY,
    selectorInput.value
  );
}

// -------------------------------------
// Save resolution
// -------------------------------------

function saveResolution() {
  localStorage.setItem(
    RESOLUTION_STORAGE_KEY,
    resolutionInput.value
  );
}

// -------------------------------------
// Show resolution information
// -------------------------------------

function updateQualityInfo() {
  const resolution = Number(resolutionInput.value);

  const qualityMap = {
    1: "Low Quality • Fast",
    2: "Good Quality",
    3: "High Quality",
    4: "Very High Quality",
    5: "Ultra Quality",
    6: "Maximum Quality • More Memory",
  };

  qualityInfo.textContent =
    qualityMap[resolution] || "High Quality";
}

// -------------------------------------
// Show saved status
// -------------------------------------

let statusTimer;

function showSavedStatus() {
  clearTimeout(statusTimer);

  status.style.display = "block";

  statusTimer = setTimeout(() => {
    status.style.display = "none";
  }, 1000);
}

// -------------------------------------
// Save selector when typing
// -------------------------------------

selectorInput.addEventListener("input", () => {
  saveSelector();
});

// -------------------------------------
// Save resolution when changed
// -------------------------------------

resolutionInput.addEventListener("change", () => {
  saveResolution();
  updateQualityInfo();
  showSavedStatus();
});

// -------------------------------------
// Download PDF
// -------------------------------------

downloadButton.addEventListener("click", async () => {
  try {
    let selectorValue = selectorInput.value.trim();

    if (!selectorValue) {
      selectorValue = "body";
    }

    // Save the actual selector input
    saveSelector();

    // Get selected resolution
    const resolution = Number(resolutionInput.value);

    // Save resolution
    saveResolution();

    const selectors = selectorValue
      .split(",")
      .map((s) => s.trim())
      .filter((s) => s);

    const [tab] = await chrome.tabs.query({
      active: true,
      currentWindow: true,
    });

    if (!tab || !tab.id) {
      throw new Error("No active tab found");
    }

    // -------------------------------------
    // Inject html2canvas
    // -------------------------------------

    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      files: ["libs/html2canvas.min.js"],
    });

    // -------------------------------------
    // Inject jsPDF
    // -------------------------------------

    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      files: ["libs/jspdf.umd.min.js"],
    });

    // -------------------------------------
    // Attach jsPDF to window
    // -------------------------------------

    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: () => {
        window.jspdf = window.jspdf || jspdf;
      },
    });

    // -------------------------------------
    // Generate PDF
    // -------------------------------------

    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: createMultiPagePDF,
      args: [selectors, resolution],
    });

  } catch (error) {
    console.error("PDF generation failed:", error);
    alert(`Error creating PDF: ${error.message}`);
  }
});

// -------------------------------------
// PDF Generator
// -------------------------------------

async function createMultiPagePDF(selectors, resolution) {
  try {
    if (!window.jspdf) {
      throw new Error("jsPDF not loaded");
    }

    const pdf = new window.jspdf.jsPDF(
      "p",
      "mm",
      "a4"
    );

    const pageWidth = pdf.internal.pageSize.getWidth();

    let pageAdded = false;

    for (const selector of selectors) {
      const el = document.querySelector(selector);

      if (!el) {
        console.warn(
          `No element found for selector: ${selector}`
        );

        continue;
      }

      // -------------------------------------
      // Capture HTML at selected resolution
      // -------------------------------------

      const canvas = await html2canvas(el, {
        scale: resolution,

        useCORS: true,
        allowTaint: true,

        logging: false,

        // Improve rendering quality
        backgroundColor: "#ffffff",

        imageTimeout: 15000,

        // Prevent unnecessary resizing
        windowWidth: document.documentElement.scrollWidth,
        windowHeight: document.documentElement.scrollHeight,
      });

      // -------------------------------------
      // Convert canvas to image
      // -------------------------------------

      const imgData = canvas.toDataURL(
        "image/png",
        1.0
      );

      // -------------------------------------
      // Calculate PDF dimensions
      // -------------------------------------

      const ratio =
        canvas.height / canvas.width;

      const pdfHeight =
        pageWidth * ratio;

      // -------------------------------------
      // Add new page
      // -------------------------------------

      if (pageAdded) {
        pdf.addPage();
      }

      // -------------------------------------
      // Add image
      // -------------------------------------

      pdf.addImage(
        imgData,
        "PNG",
        0,
        0,
        pageWidth,
        pdfHeight,
        undefined,
        "FAST"
      );

      pageAdded = true;
    }

    // -------------------------------------
    // Make sure at least one page exists
    // -------------------------------------

    if (!pageAdded) {
      throw new Error(
        "No matching elements were found."
      );
    }

    // -------------------------------------
    // Save PDF
    // -------------------------------------

    pdf.save("multi-page.pdf");

  } catch (error) {
    console.error(
      "Error creating PDF:",
      error
    );
  }
}

// -------------------------------------
// Initialize
// -------------------------------------

loadSettings();