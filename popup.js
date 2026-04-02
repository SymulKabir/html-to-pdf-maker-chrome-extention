document.getElementById("btn").addEventListener("click", async () => {
  let selectorInput = document.getElementById("selector").value;
  if (!selectorInput) {
    selectorInput = "body";
  }

  const selectors = selectorInput
    .split(",")
    .map((s) => s.trim())
    .filter((s) => s);

  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

  // Inject html2canvas first
  await chrome.scripting.executeScript({
    target: { tabId: tab.id },
    files: ["libs/html2canvas.min.js"],
  });

  // Inject jsPDF and attach to window.jspdf
  await chrome.scripting.executeScript({
    target: { tabId: tab.id },
    files: ["libs/jspdf.umd.min.js"],
  });

  await chrome.scripting.executeScript({
    target: { tabId: tab.id },
    func: () => {
      window.jspdf = window.jspdf || jspdf;
    },
  });

  // Finally call PDF generation
  await chrome.scripting.executeScript({
    target: { tabId: tab.id },
    func: createMultiPagePDF,
    args: [selectors],
  });
});

async function createMultiPagePDF(selectors) {
  try {
    if (!window.jspdf) throw new Error("jspdf not loaded");

    const pdf = new window.jspdf.jsPDF("p", "mm", "a4");
    const pageWidth = pdf.internal.pageSize.getWidth();
    let pageAdded = false;

    for (const selector of selectors) {
      const el = document.querySelector(selector); 
      if (!el) {
        console.warn(`No element found for selector: ${selector}`);
        continue;
      }

      const canvas = await html2canvas(el, {
        scale: 5,
        useCORS: true,
        allowTaint: true,
        logging: false,
      });

      const imgData = canvas.toDataURL("image/png");
      const ratio = canvas.height / canvas.width;
      const pdfHeight = pageWidth * ratio;

      if (pageAdded) pdf.addPage();
      pdf.addImage(imgData, "PNG", 0, 0, pageWidth, pdfHeight);
      pageAdded = true;
    }

    pdf.save("multi-page.pdf");
  } catch (error) {
    console.error("Error creating PDF:", error);
  }
}
